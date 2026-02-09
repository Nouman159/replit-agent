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
  needsFaststart: boolean;
  duration: number;
}

function ffprobe(filePath: string): Promise<ProbeResult> {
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
        const hasOpusAudio = streams.some(
          (s: any) => s.codec_type === "audio" && s.codec_name === "opus"
        );
        const hasVideo = streams.some((s: any) => s.codec_type === "video");
        const duration = parseFloat(info.format?.duration || "0");
        resolve({ hasOpusAudio, hasVideo, needsFaststart: false, duration });
      } catch (e) {
        reject(e);
      }
    });
  });
}

function transcodeToAAC(inputPath: string, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", [
      "-i", inputPath,
      "-c:v", "copy",
      "-c:a", "aac",
      "-b:a", "128k",
      "-movflags", "+faststart",
      "-y",
      outputPath,
    ]);

    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d));
    proc.on("close", (code) => {
      if (code !== 0) {
        return reject(new Error(`ffmpeg transcode failed: ${stderr}`));
      }
      resolve();
    });
  });
}

export async function processVideoForCompatibility(objectPath: string): Promise<string> {
  if (!objectPath.startsWith("/objects/")) {
    return objectPath;
  }

  const tmpDir = os.tmpdir();
  const inputFile = path.join(tmpDir, `input_${randomUUID()}.mp4`);
  const outputFile = path.join(tmpDir, `output_${randomUUID()}.mp4`);

  try {
    const file = await objectStorageService.getObjectEntityFile(objectPath);
    const [contents] = await file.download();
    fs.writeFileSync(inputFile, contents);

    const probeResult = await ffprobe(inputFile);

    if (!probeResult.hasOpusAudio) {
      console.log(`[VideoProcessing] Video ${objectPath} already has compatible audio, skipping transcode`);
      return objectPath;
    }

    console.log(`[VideoProcessing] Transcoding ${objectPath} from Opus to AAC...`);
    await transcodeToAAC(inputFile, outputFile);

    const transcodedBuffer = fs.readFileSync(outputFile);
    const newObjectPath = await objectStorageService.uploadBuffer(transcodedBuffer, "video/mp4");

    console.log(`[VideoProcessing] Transcoded successfully: ${objectPath} -> ${newObjectPath}`);
    return newObjectPath;
  } catch (err) {
    console.error(`[VideoProcessing] Error processing video ${objectPath}:`, err);
    return objectPath;
  } finally {
    try { fs.unlinkSync(inputFile); } catch {}
    try { fs.unlinkSync(outputFile); } catch {}
  }
}
