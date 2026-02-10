import { spawn } from "child_process";
import { randomUUID } from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { ObjectStorageService } from "./replit_integrations/object_storage/objectStorage";

const objectStorageService = new ObjectStorageService();

interface ProbeResult {
  hasOpusAudio: boolean;
  hasVideo: boolean;
  videoCodec: string;
  audioCodec: string;
  needsVideoTranscode: boolean;
  needsAudioTranscode: boolean;
  duration: number;
  width: number;
  height: number;
}

const INCOMPATIBLE_VIDEO_CODECS = ["hevc", "h265", "hev1", "hvc1", "vp9", "av1"];
const INCOMPATIBLE_AUDIO_CODECS = ["opus", "vorbis"];

function ffprobeDetailed(filePath: string): Promise<ProbeResult> {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffprobe", [
      "-v", "quiet",
      "-print_format", "json",
      "-show_streams",
      "-show_format",
      filePath,
    ]);

    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => (stdout += d));
    proc.stderr.on("data", (d) => (stderr += d));
    proc.on("close", (code) => {
      if (code !== 0) {
        return reject(new Error(`ffprobe failed: ${stderr}`));
      }
      try {
        const info = JSON.parse(stdout);
        const streams = info.streams || [];

        const videoStream = streams.find((s: any) => s.codec_type === "video");
        const audioStream = streams.find((s: any) => s.codec_type === "audio");

        const videoCodec = (videoStream?.codec_name || "").toLowerCase();
        const videoCodecTag = (videoStream?.codec_tag_string || "").toLowerCase();
        const audioCodec = (audioStream?.codec_name || "").toLowerCase();
        const hasVideo = !!videoStream;
        const hasOpusAudio = audioCodec === "opus";
        const width = videoStream?.width || 0;
        const height = videoStream?.height || 0;
        const duration = parseFloat(info.format?.duration || "0");

        const needsVideoTranscode = hasVideo && (
          INCOMPATIBLE_VIDEO_CODECS.includes(videoCodec) ||
          INCOMPATIBLE_VIDEO_CODECS.includes(videoCodecTag) ||
          videoCodec === ""
        );
        const needsAudioTranscode = !!audioStream && (
          INCOMPATIBLE_AUDIO_CODECS.includes(audioCodec)
        );

        resolve({
          hasOpusAudio,
          hasVideo,
          videoCodec,
          audioCodec,
          needsVideoTranscode,
          needsAudioTranscode,
          duration,
          width,
          height,
        });
      } catch (e) {
        reject(e);
      }
    });
  });
}

function transcodeVideo(inputPath: string, outputPath: string, opts: {
  transcodeVideo: boolean;
  transcodeAudio: boolean;
  hasAudio: boolean;
  maxWidth?: number;
  maxHeight?: number;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const args: string[] = ["-i", inputPath];

    if (opts.transcodeVideo) {
      const maxW = opts.maxWidth || 1280;
      const maxH = opts.maxHeight || 720;
      args.push(
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "23",
        "-pix_fmt", "yuv420p",
        "-vf", `scale='min(${maxW},iw)':'min(${maxH},ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2`,
      );
    } else {
      args.push("-c:v", "copy");
    }

    if (!opts.hasAudio) {
      args.push("-an");
    } else if (opts.transcodeAudio) {
      args.push("-c:a", "aac", "-b:a", "128k", "-ar", "48000");
    } else {
      args.push("-c:a", "copy");
    }

    args.push(
      "-movflags", "+faststart",
      "-max_muxing_queue_size", "1024",
      "-y",
      outputPath,
    );

    const proc = spawn("ffmpeg", args);

    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d));
    proc.on("close", (code) => {
      if (code !== 0) {
        return reject(new Error(`ffmpeg transcode failed (code ${code}): ${stderr.slice(-500)}`));
      }
      resolve();
    });

    const timeout = setTimeout(() => {
      proc.kill("SIGKILL");
      reject(new Error("FFmpeg transcode timed out after 10 minutes"));
    }, 600000);

    proc.on("close", () => clearTimeout(timeout));
  });
}

export async function processVideoForCompatibility(objectPath: string): Promise<string> {
  const isPrivate = objectPath.startsWith("/objects/");
  const isPublic = objectPath.startsWith("/public-objects/");
  if (!isPrivate && !isPublic) {
    return objectPath;
  }

  const tmpDir = os.tmpdir();
  const inputFile = path.join(tmpDir, `input_${randomUUID()}`);
  const outputFile = path.join(tmpDir, `output_${randomUUID()}.mp4`);

  try {
    const file = isPublic
      ? await objectStorageService.getPublicObjectEntityFile(objectPath)
      : await objectStorageService.getObjectEntityFile(objectPath);
    const [contents] = await file.download();
    fs.writeFileSync(inputFile, contents);

    const probeResult = await ffprobeDetailed(inputFile);

    const needsTranscode = probeResult.needsVideoTranscode || probeResult.needsAudioTranscode;

    if (!needsTranscode) {
      console.log(`[VideoProcessing] Video ${objectPath} already compatible (video: ${probeResult.videoCodec}, audio: ${probeResult.audioCodec}), skipping`);
      return objectPath;
    }

    console.log(`[VideoProcessing] Transcoding ${objectPath} (video: ${probeResult.videoCodec}${probeResult.needsVideoTranscode ? ' -> h264' : ''}, audio: ${probeResult.audioCodec}${probeResult.needsAudioTranscode ? ' -> aac' : ''})...`);

    await transcodeVideo(inputFile, outputFile, {
      transcodeVideo: probeResult.needsVideoTranscode,
      transcodeAudio: probeResult.needsAudioTranscode,
      hasAudio: probeResult.audioCodec !== "",
      maxWidth: 1280,
      maxHeight: 720,
    });

    if (!fs.existsSync(outputFile) || fs.statSync(outputFile).size === 0) {
      throw new Error("Transcoded file is empty or missing");
    }

    const transcodedBuffer = fs.readFileSync(outputFile);
    const newObjectPath = await objectStorageService.uploadBuffer(transcodedBuffer, "video/mp4");

    console.log(`[VideoProcessing] Transcoded successfully: ${objectPath} -> ${newObjectPath} (${(contents.length / 1024 / 1024).toFixed(1)}MB -> ${(transcodedBuffer.length / 1024 / 1024).toFixed(1)}MB)`);
    return newObjectPath;
  } catch (err) {
    console.error(`[VideoProcessing] Error processing video ${objectPath}:`, err);
    return objectPath;
  } finally {
    try { fs.unlinkSync(inputFile); } catch {}
    try { fs.unlinkSync(outputFile); } catch {}
  }
}

export async function transcodeLocalFile(inputPath: string, outputPath: string): Promise<{ success: boolean; error?: string }> {
  try {
    const probeResult = await ffprobeDetailed(inputPath);

    console.log(`[Transcode] Probed: video=${probeResult.videoCodec}, audio=${probeResult.audioCodec}, ${probeResult.width}x${probeResult.height}, duration=${probeResult.duration}s`);

    await transcodeVideo(inputPath, outputPath, {
      transcodeVideo: probeResult.videoCodec !== "h264",
      transcodeAudio: probeResult.audioCodec !== "aac" && probeResult.audioCodec !== "",
      hasAudio: probeResult.audioCodec !== "",
      maxWidth: 1280,
      maxHeight: 720,
    });

    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return { success: false, error: message };
  }
}

export { ffprobeDetailed };
