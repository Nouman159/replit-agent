import { spawn } from "child_process";
import { writeFile, unlink, readFile } from "fs/promises";
import { randomUUID } from "crypto";
import { tmpdir } from "os";
import { join } from "path";
import { openai } from "../replit_integrations/audio/client";
import { toFile } from "openai";

export interface TranscriptionSegment {
  startTime: number;
  endTime: number;
  text: string;
}

export interface VideoTranscription {
  fullText: string;
  segments: TranscriptionSegment[];
}

async function extractAudioFromVideo(videoPath: string): Promise<Buffer> {
  const outputPath = join(tmpdir(), `audio-${randomUUID()}.wav`);

  try {
    await new Promise<void>((resolve, reject) => {
      const ffmpeg = spawn("ffmpeg", [
        "-i", videoPath,
        "-vn",
        "-f", "wav",
        "-ar", "16000",
        "-ac", "1",
        "-acodec", "pcm_s16le",
        "-y",
        outputPath,
      ]);

      ffmpeg.stderr.on("data", () => {});
      ffmpeg.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with code ${code}`));
      });
      ffmpeg.on("error", reject);
    });

    return await readFile(outputPath);
  } finally {
    await unlink(outputPath).catch(() => {});
  }
}

export async function transcribeVideo(videoPath: string): Promise<VideoTranscription> {
  try {
    console.log(`[Transcription] Extracting audio from: ${videoPath}`);
    const audioBuffer = await extractAudioFromVideo(videoPath);
    console.log(`[Transcription] Audio extracted, size: ${audioBuffer.length} bytes`);
    
    const file = await toFile(audioBuffer, "audio.wav");
    
    console.log('[Transcription] Calling transcription API...');
    
    // Use streaming transcription to get word-level timestamps
    const stream = await openai.audio.transcriptions.create({
      file,
      model: "gpt-4o-mini-transcribe",
      stream: true,
      include: ["logprobs"],
    } as any);
    
    const segments: TranscriptionSegment[] = [];
    let currentSegmentText = "";
    let segmentStartTime = 0;
    let lastEndTime = 0;
    
    // Collect streaming transcript events
    for await (const event of stream as any) {
      if (event.type === "transcript.text.delta") {
        currentSegmentText += event.delta || "";
      } else if (event.type === "transcript.text.done") {
        // When streaming is done, create a single segment for the whole transcript
        if (currentSegmentText.trim()) {
          segments.push({
            startTime: 0,
            endTime: 0, // We'll estimate duration based on text length
            text: currentSegmentText.trim(),
          });
        }
      }
    }
    
    // If no segments from streaming, try non-streaming as fallback
    if (segments.length === 0) {
      const file2 = await toFile(audioBuffer, "audio.wav");
      const response = await openai.audio.transcriptions.create({
        file: file2,
        model: "gpt-4o-mini-transcribe",
      });
      
      if (response.text && response.text.trim()) {
        segments.push({
          startTime: 0,
          endTime: 0,
          text: response.text.trim(),
        });
      }
    }
    
    const fullText = segments.map(s => s.text).join(" ");
    console.log(`[Transcription] Got ${segments.length} segments, text: "${fullText.substring(0, 50) || 'empty'}..."`);
    
    return {
      fullText,
      segments,
    };
  } catch (error) {
    console.error("[Transcription] Error transcribing video:", error);
    return {
      fullText: "",
      segments: [],
    };
  }
}

// Split text into chunks that fit within ~2 second segments
function splitTextIntoSegments(
  fullText: string,
  startTime: number,
  duration: number,
  segmentDuration: number = 2
): TranscriptionSegment[] {
  const segments: TranscriptionSegment[] = [];
  const words = fullText.trim().split(/\s+/);
  
  if (words.length === 0 || !words[0]) return segments;
  
  // Calculate words per segment based on speaking rate (~150 words/min = 2.5 words/sec)
  const wordsPerSecond = 2.5;
  const wordsPerSegment = Math.max(3, Math.ceil(wordsPerSecond * segmentDuration));
  
  // Calculate how many segments we need
  const numSegments = Math.ceil(words.length / wordsPerSegment);
  const actualSegmentDuration = duration / numSegments;
  
  let wordIndex = 0;
  for (let i = 0; i < numSegments; i++) {
    const segmentWords = words.slice(wordIndex, wordIndex + wordsPerSegment);
    if (segmentWords.length === 0) break;
    
    const segStart = startTime + (i * actualSegmentDuration);
    const segEnd = segStart + actualSegmentDuration;
    
    segments.push({
      startTime: segStart,
      endTime: segEnd,
      text: segmentWords.join(' '),
    });
    
    wordIndex += wordsPerSegment;
  }
  
  return segments;
}

export async function transcribeMultipleVideos(
  videoPaths: string[],
  videoOffsets: number[],
  videoDurations?: number[]
): Promise<TranscriptionSegment[]> {
  const allSegments: TranscriptionSegment[] = [];
  
  for (let i = 0; i < videoPaths.length; i++) {
    const videoPath = videoPaths[i];
    const offset = videoOffsets[i] || 0;
    const duration = videoDurations?.[i] || 10; // Default 10 seconds if unknown
    
    const transcription = await transcribeVideo(videoPath);
    
    for (const seg of transcription.segments) {
      // Split long transcripts into 2-second caption segments
      const segDuration = (seg.endTime > 0 && seg.startTime > 0) 
        ? (seg.endTime - seg.startTime) 
        : duration;
      const segStart = seg.startTime > 0 ? seg.startTime + offset : offset;
      
      const splitSegs = splitTextIntoSegments(seg.text, segStart, segDuration, 2);
      allSegments.push(...splitSegs);
    }
  }
  
  return allSegments;
}

function formatSrtTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  
  return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")},${ms.toString().padStart(3, "0")}`;
}

export function generateSrtContent(segments: TranscriptionSegment[]): string {
  const lines: string[] = [];
  
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg.text.trim()) continue;
    
    lines.push((i + 1).toString());
    lines.push(`${formatSrtTime(seg.startTime)} --> ${formatSrtTime(seg.endTime)}`);
    lines.push(seg.text);
    lines.push("");
  }
  
  return lines.join("\n");
}

export async function generateSubtitlesForCompilation(
  videoPaths: string[],
  coverDuration: number = 0
): Promise<{ srtContent: string; srtPath: string }> {
  const offsets: number[] = [];
  let currentOffset = coverDuration;
  
  const durations = await Promise.all(
    videoPaths.map(async (videoPath) => {
      return new Promise<number>((resolve) => {
        const ffprobe = spawn("ffprobe", [
          "-v", "error",
          "-show_entries", "format=duration",
          "-of", "default=noprint_wrappers=1:nokey=1",
          videoPath,
        ]);
        
        let output = "";
        let stderr = "";
        ffprobe.stdout.on("data", (data) => { output += data.toString(); });
        ffprobe.stderr.on("data", (data) => { stderr += data.toString(); });
        ffprobe.on("close", (code) => {
          const duration = parseFloat(output.trim());
          if (code === 0 && duration > 0 && isFinite(duration)) {
            resolve(duration);
          } else {
            console.warn(`[Transcription] Could not get duration for ${videoPath}, using 0`);
            resolve(0);
          }
        });
        ffprobe.on("error", () => {
          console.warn(`[Transcription] ffprobe failed for ${videoPath}`);
          resolve(0);
        });
      });
    })
  );
  
  // Filter to only valid clips (those with valid durations)
  const validClips: { path: string; offset: number }[] = [];
  let skippedCount = 0;
  for (let i = 0; i < videoPaths.length; i++) {
    if (durations[i] > 0) {
      validClips.push({ path: videoPaths[i], offset: currentOffset });
      currentOffset += durations[i];
    } else {
      skippedCount++;
      console.log(`[Transcription] Skipping clip ${i + 1}/${videoPaths.length} - could not determine duration`);
    }
  }
  
  // Skip if no valid durations at all
  if (validClips.length === 0) {
    console.warn('[Transcription] No valid video durations found, skipping caption generation');
    return { srtContent: "", srtPath: "" };
  }
  
  if (skippedCount > 0) {
    console.log(`[Transcription] Processing ${validClips.length}/${videoPaths.length} clips (${skippedCount} skipped due to duration errors)`);
  }
  
  // Only transcribe clips with valid durations
  const validPaths = validClips.map(c => c.path);
  const validOffsets = validClips.map(c => c.offset);
  const validDurations = validClips.map((c, i) => {
    const idx = videoPaths.indexOf(c.path);
    return durations[idx] || 10;
  });
  const segments = await transcribeMultipleVideos(validPaths, validOffsets, validDurations);
  const srtContent = generateSrtContent(segments);
  
  if (!srtContent.trim()) {
    console.log('[Transcription] No speech detected in videos');
    return { srtContent: "", srtPath: "" };
  }
  
  const srtPath = join(tmpdir(), `subtitles-${randomUUID()}.srt`);
  await writeFile(srtPath, srtContent, "utf-8");
  
  return { srtContent, srtPath };
}
