interface UploadProgressOptions {
  url: string;
  file: File | Blob;
  contentType: string;
  onProgress?: (loaded: number, total: number) => void;
}

export function uploadWithProgress({ url, file, contentType, onProgress }: UploadProgressOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(e.loaded, e.total);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error("Upload network error"));
    xhr.ontimeout = () => reject(new Error("Upload timed out"));

    xhr.send(file);
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

interface CompressVideoOptions {
  file: File;
  maxWidth?: number;
  maxHeight?: number;
  videoBitrate?: number;
  onProgress?: (progress: number, stage: string) => void;
}

interface CompressedResult {
  blob: Blob;
  originalSize: number;
  compressedSize: number;
  duration: number;
  width: number;
  height: number;
}

function isSafari(): boolean {
  const ua = navigator.userAgent;
  return /Safari/.test(ua) && !/Chrome/.test(ua) && !/Chromium/.test(ua);
}

function getVideoMetadata(file: File): Promise<{ width: number; height: number; duration: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    const url = URL.createObjectURL(file);
    video.src = url;

    const cleanup = () => URL.revokeObjectURL(url);

    video.onloadedmetadata = () => {
      resolve({
        width: video.videoWidth,
        height: video.videoHeight,
        duration: video.duration,
      });
      cleanup();
    };

    video.onerror = () => {
      cleanup();
      reject(new Error("Failed to load video metadata"));
    };

    setTimeout(() => {
      cleanup();
      reject(new Error("Timeout loading video metadata"));
    }, 15000);
  });
}

function calculateTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  let width = srcWidth;
  let height = srcHeight;

  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }
  if (height > maxHeight) {
    width = Math.round((width * maxHeight) / height);
    height = maxHeight;
  }

  width = width % 2 === 0 ? width : width - 1;
  height = height % 2 === 0 ? height : height - 1;

  return { width, height };
}

export async function compressVideo(options: CompressVideoOptions): Promise<CompressedResult> {
  const {
    file,
    maxWidth = 1280,
    maxHeight = 720,
    onProgress,
  } = options;

  onProgress?.(0, "Analyzing video...");

  const metadata = await getVideoMetadata(file);
  const { width: targetWidth, height: targetHeight } = calculateTargetDimensions(
    metadata.width,
    metadata.height,
    maxWidth,
    maxHeight
  );

  const needsResize = metadata.width > maxWidth || metadata.height > maxHeight;
  const isAlreadySmall = file.size < 15 * 1024 * 1024;
  const isMP4 = file.type === "video/mp4";

  if (isAlreadySmall && isMP4 && !needsResize) {
    onProgress?.(100, "Video already optimized");
    return {
      blob: file,
      originalSize: file.size,
      compressedSize: file.size,
      duration: metadata.duration,
      width: metadata.width,
      height: metadata.height,
    };
  }

  onProgress?.(5, "Preparing compression...");

  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;

  const videoUrl = URL.createObjectURL(file);
  video.src = videoUrl;

  await new Promise<void>((resolve, reject) => {
    video.oncanplaythrough = () => resolve();
    video.onerror = () => reject(new Error("Failed to load video for compression"));
    video.load();
    setTimeout(() => reject(new Error("Timeout loading video")), 30000);
  });

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d")!;

  const stream = canvas.captureStream(30);

  let audioCtx: AudioContext | null = null;
  try {
    audioCtx = new AudioContext();
    const source = audioCtx.createMediaElementSource(video);
    const dest = audioCtx.createMediaStreamDestination();
    source.connect(dest);

    dest.stream.getAudioTracks().forEach((track) => {
      stream.addTrack(track);
    });
  } catch (e) {
    // no audio track or AudioContext not available
  }

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : "video/webm";

  const videoBitrate = options.videoBitrate || calculateBitrate(targetWidth, targetHeight, metadata.duration);

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: videoBitrate,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const recordingDone = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType.split(";")[0] });
      resolve(blob);
    };
    recorder.onerror = (e) => reject(new Error("Recording error: " + e));
  });

  const COMPRESS_TIMEOUT = 180000;
  let timedOut = false;

  recorder.start(100);

  onProgress?.(10, "Compressing video...");

  video.currentTime = 0;
  try {
    await video.play();
  } catch (playErr) {
    URL.revokeObjectURL(videoUrl);
    if (audioCtx) audioCtx.close().catch(() => {});
    throw new Error("Cannot play video for compression: " + playErr);
  }

  const compressionResult = await Promise.race([
    (async () => {
      await new Promise<void>((resolve) => {
        const drawFrame = () => {
          if (video.ended || video.paused || timedOut) {
            try { recorder.stop(); } catch (e) { /* already stopped */ }
            resolve();
            return;
          }

          ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

          const progressPct = Math.min(90, 10 + Math.round((video.currentTime / metadata.duration) * 80));
          onProgress?.(progressPct, `Compressing... ${Math.round((video.currentTime / metadata.duration) * 100)}%`);

          requestAnimationFrame(drawFrame);
        };

        video.onended = () => {
          try { recorder.stop(); } catch (e) { /* already stopped */ }
          resolve();
        };

        drawFrame();
      });

      return await recordingDone;
    })(),
    new Promise<never>((_, reject) => {
      setTimeout(() => {
        timedOut = true;
        video.pause();
        try { recorder.stop(); } catch (e) { /* ignore */ }
        reject(new Error("Compression timed out after 3 minutes"));
      }, COMPRESS_TIMEOUT);
    }),
  ]);

  const compressedBlob = compressionResult;

  URL.revokeObjectURL(videoUrl);
  if (audioCtx) audioCtx.close().catch(() => {});

  onProgress?.(95, "Finalizing...");

  const result: CompressedResult = {
    blob: compressedBlob,
    originalSize: file.size,
    compressedSize: compressedBlob.size,
    duration: metadata.duration,
    width: targetWidth,
    height: targetHeight,
  };

  if (compressedBlob.size >= file.size * 0.95 && isMP4) {
    onProgress?.(100, "Using original (already efficient)");
    return {
      ...result,
      blob: file,
      compressedSize: file.size,
    };
  }

  onProgress?.(100, "Compression complete!");
  return result;
}

function calculateBitrate(width: number, height: number, _duration: number): number {
  const pixels = width * height;

  if (pixels <= 640 * 480) return 1_500_000;
  if (pixels <= 1280 * 720) return 2_500_000;
  return 4_000_000;
}

export function isCompressionSupported(): boolean {
  if (isSafari()) return false;

  if (typeof MediaRecorder === "undefined") return false;
  if (typeof HTMLCanvasElement === "undefined") return false;

  const canvas = document.createElement("canvas");
  if (typeof canvas.captureStream !== "function") return false;

  return (
    MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ||
    MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus") ||
    MediaRecorder.isTypeSupported("video/webm")
  );
}
