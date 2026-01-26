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
    const response = await openai.audio.transcriptions.create({
      file,
      model: "gpt-4o-mini-transcribe",
      response_format: "verbose_json",
      timestamp_granularity: ["segment"],
    } as any);
    
    const responseAny = response as any;
    const segments: TranscriptionSegment[] = [];
    
    if (responseAny.segments && Array.isArray(responseAny.segments)) {
      for (const seg of responseAny.segments) {
        segments.push({
          startTime: seg.start || 0,
          endTime: seg.end || 0,
          text: (seg.text || "").trim(),
        });
      }
    }
    
    console.log(`[Transcription] Got ${segments.length} segments, text: "${responseAny.text?.substring(0, 50) || 'empty'}..."`);
    
    return {
      fullText: responseAny.text || "",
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

export async function transcribeMultipleVideos(
  videoPaths: string[],
  videoOffsets: number[]
): Promise<TranscriptionSegment[]> {
  const allSegments: TranscriptionSegment[] = [];
  
  for (let i = 0; i < videoPaths.length; i++) {
    const videoPath = videoPaths[i];
    const offset = videoOffsets[i] || 0;
    
    const transcription = await transcribeVideo(videoPath);
    
    for (const seg of transcription.segments) {
      allSegments.push({
        startTime: seg.startTime + offset,
        endTime: seg.endTime + offset,
        text: seg.text,
      });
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
  const segments = await transcribeMultipleVideos(validPaths, validOffsets);
  const srtContent = generateSrtContent(segments);
  
  if (!srtContent.trim()) {
    console.log('[Transcription] No speech detected in videos');
    return { srtContent: "", srtPath: "" };
  }
  
  const srtPath = join(tmpdir(), `subtitles-${randomUUID()}.srt`);
  await writeFile(srtPath, srtContent, "utf-8");
  
  return { srtContent, srtPath };
}
