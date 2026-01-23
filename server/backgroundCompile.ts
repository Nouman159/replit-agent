import { storage } from "./storage";
import ffmpeg from "fluent-ffmpeg";
import * as fs from "fs";
import * as path from "path";
import { ObjectStorageService } from "./replit_integrations/object_storage/objectStorage";

const objectStorageService = new ObjectStorageService();

const uploadDir = path.join(process.cwd(), "uploads");

async function getLocalVideoPath(videoUrl: string, projectId: string, index: number): Promise<string> {
  const projectUploadDir = path.join(uploadDir, projectId);
  if (!fs.existsSync(projectUploadDir)) {
    fs.mkdirSync(projectUploadDir, { recursive: true });
  }

  if (videoUrl.startsWith('/objects/') || videoUrl.startsWith('/public-objects/')) {
    const tempDir = path.join(projectUploadDir, 'temp_downloads');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    const localPath = path.join(tempDir, `video_${index}.mp4`);
    
    const objectFile = await objectStorageService.getObjectEntityFile(videoUrl);
    const [buffer] = await objectFile.download();
    fs.writeFileSync(localPath, buffer);
    return localPath;
  }
  
  if (videoUrl.startsWith('/uploads/')) {
    return path.join(process.cwd(), videoUrl);
  }
  
  return videoUrl;
}

function cleanupTempDirectories(projectId: string) {
  const tempDir = path.join(uploadDir, projectId, 'temp_downloads');
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

export async function compileProjectInBackground(projectId: string): Promise<void> {
  try {
    console.log(`[BackgroundCompile] Starting compilation for project ${projectId}`);
    
    const project = await storage.getProject(projectId);
    if (!project) {
      console.log(`[BackgroundCompile] Project ${projectId} not found`);
      return;
    }

    const submissions = await storage.getSubmissions(projectId);
    const validSubmissions = submissions.filter(s => s.videoUrl);
    
    if (validSubmissions.length === 0) {
      console.log(`[BackgroundCompile] No valid videos for project ${projectId}`);
      return;
    }

    // Check if already compiled with same submission count
    if (project.compiledSubmissionCount === validSubmissions.length && project.compiledVideoUrl) {
      console.log(`[BackgroundCompile] Project ${projectId} already compiled with ${validSubmissions.length} videos`);
      return;
    }

    const projectUploadDir = path.join(uploadDir, projectId);
    if (!fs.existsSync(projectUploadDir)) {
      fs.mkdirSync(projectUploadDir, { recursive: true });
    }

    const outputFilename = `preview-${Date.now()}.mp4`;
    const outputPath = path.join(projectUploadDir, outputFilename);
    const outputUrl = `/uploads/${projectId}/${outputFilename}`;

    const inputPaths: string[] = [];
    for (let i = 0; i < validSubmissions.length; i++) {
      const sub = validSubmissions[i];
      const localPath = await getLocalVideoPath(sub.videoUrl!, projectId, i);
      inputPaths.push(localPath);
    }
    
    const coverPhoto = await storage.getDefaultCoverPhotoByOccasion(project.occasionType);
    let coverImagePath: string | null = null;
    
    if (coverPhoto && coverPhoto.imageUrl) {
      const tempDir = path.join(projectUploadDir, 'temp_downloads');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      
      if (coverPhoto.imageUrl.startsWith('/objects/') || coverPhoto.imageUrl.startsWith('/public-objects/')) {
        try {
          const objectFile = await objectStorageService.getObjectEntityFile(coverPhoto.imageUrl);
          const [buffer] = await objectFile.download();
          coverImagePath = path.join(tempDir, 'cover_image.jpg');
          fs.writeFileSync(coverImagePath, buffer);
        } catch (e) {
          console.log("[BackgroundCompile] Could not download cover image:", e);
        }
      }
    }
    
    const bgMusicPath = path.join(process.cwd(), 'attached_assets', 'g6a8wy6nki4mnehyeskzhydpgkcw_1769039430344.mp3');
    const outWidth = 1080;
    const outHeight = 1920;
    
    await new Promise<void>((resolve, reject) => {
      let command = ffmpeg();
      
      if (coverImagePath) {
        command = command.input(coverImagePath).inputOptions(['-loop', '1', '-t', '2']);
      }
      
      inputPaths.forEach(inputPath => {
        command = command.input(inputPath);
      });
      
      command = command.input(bgMusicPath);
      
      const musicInputIndex = (coverImagePath ? 1 : 0) + inputPaths.length;
      
      let filterParts: string[] = [];
      let concatInputs: string[] = [];
      
      if (coverImagePath) {
        filterParts.push(`[0:v]scale=${outWidth}:${outHeight}:force_original_aspect_ratio=decrease,pad=${outWidth}:${outHeight}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[cover]`);
        filterParts.push(`anullsrc=channel_layout=stereo:sample_rate=44100,atrim=0:2[cover_audio]`);
        concatInputs.push('[cover][cover_audio]');
      }
      
      const videoStartIndex = coverImagePath ? 1 : 0;
      for (let i = 0; i < inputPaths.length; i++) {
        const idx = videoStartIndex + i;
        filterParts.push(`[${idx}:v]scale=${outWidth}:${outHeight}:force_original_aspect_ratio=decrease,pad=${outWidth}:${outHeight}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[v${i}]`);
        filterParts.push(`[${idx}:a]aformat=sample_rates=44100:channel_layouts=stereo[a${i}]`);
        concatInputs.push(`[v${i}][a${i}]`);
      }
      
      const totalSegments = (coverImagePath ? 1 : 0) + inputPaths.length;
      filterParts.push(`${concatInputs.join('')}concat=n=${totalSegments}:v=1:a=1[outv][concat_audio]`);
      filterParts.push(`[${musicInputIndex}:a]volume=0.06[musicv]`);
      filterParts.push(`[concat_audio][musicv]amix=inputs=2:duration=first[outa]`);
      
      const filterComplex = filterParts.join(';');
      
      command
        .complexFilter(filterComplex)
        .outputOptions([
          "-map", "[outv]",
          "-map", "[outa]",
          "-c:v", "libx264",
          "-c:a", "aac",
          "-preset", "fast",
          "-crf", "23",
          "-s", `${outWidth}x${outHeight}`
        ])
        .output(outputPath)
        .on("end", () => resolve())
        .on("error", (err) => reject(err))
        .run();
    });

    cleanupTempDirectories(projectId);

    await storage.updateProject(projectId, { 
      compiledVideoUrl: outputUrl,
      lastCompiledAt: new Date(),
      compiledSubmissionCount: validSubmissions.length
    });

    console.log(`[BackgroundCompile] Completed compilation for project ${projectId} with ${validSubmissions.length} videos`);
  } catch (err) {
    console.error(`[BackgroundCompile] Error compiling project ${projectId}:`, err);
  }
}

const compilationQueue = new Map<string, boolean>();

export function queueBackgroundCompile(projectId: string): void {
  if (compilationQueue.get(projectId)) {
    console.log(`[BackgroundCompile] Compilation already queued for project ${projectId}`);
    return;
  }
  
  compilationQueue.set(projectId, true);
  
  setTimeout(() => {
    compilationQueue.delete(projectId);
    compileProjectInBackground(projectId).catch(err => {
      console.error(`[BackgroundCompile] Queue error for project ${projectId}:`, err);
    });
  }, 2000);
}
