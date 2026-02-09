import { useState, useEffect } from "react";

function extractFrame(videoUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.preload = "metadata";

    let settled = false;
    const finish = (result: string | null) => {
      if (settled) return;
      settled = true;
      video.removeAttribute("src");
      video.load();
      resolve(result);
    };

    video.addEventListener("loadeddata", () => {
      video.currentTime = 0.1;
    });

    video.addEventListener("seeked", () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 80;
        canvas.height = 80;
        const ctx = canvas.getContext("2d");
        if (!ctx) { finish(null); return; }

        const size = Math.min(video.videoWidth, video.videoHeight);
        const sx = (video.videoWidth - size) / 2;
        const sy = (video.videoHeight - size) / 2;
        ctx.drawImage(video, sx, sy, size, size, 0, 0, 80, 80);
        finish(canvas.toDataURL("image/jpeg", 0.6));
      } catch {
        finish(null);
      }
    });

    video.addEventListener("error", () => finish(null));

    setTimeout(() => finish(null), 10000);

    video.src = videoUrl;
  });
}

export function useVideoThumbnail(videoUrl: string | null | undefined): string | null {
  const [thumbnail, setThumbnail] = useState<string | null>(null);

  useEffect(() => {
    if (!videoUrl) {
      setThumbnail(null);
      return;
    }

    let cancelled = false;
    extractFrame(videoUrl).then((result) => {
      if (!cancelled) setThumbnail(result);
    });

    return () => { cancelled = true; };
  }, [videoUrl]);

  return thumbnail;
}

export type ThumbnailItem = {
  key: string;
  thumbnailUrl?: string | null;
  videoUrl?: string | null;
};

export function useVideoThumbnails(items: ThumbnailItem[]): Map<string, string | null> {
  const [thumbnails, setThumbnails] = useState<Map<string, string | null>>(new Map());

  const stableKey = items.map((i) => `${i.key}|${i.thumbnailUrl || ""}|${i.videoUrl || ""}`).join(",");

  useEffect(() => {
    const initial = new Map<string, string | null>();
    items.forEach((item) => {
      if (item.thumbnailUrl) {
        initial.set(item.key, item.thumbnailUrl);
      }
    });
    setThumbnails(new Map(initial));

    let cancelled = false;

    const needsExtraction = items.filter((item) => !item.thumbnailUrl && item.videoUrl);
    if (needsExtraction.length === 0) return;

    needsExtraction.forEach((item) => {
      extractFrame(item.videoUrl!).then((result) => {
        if (cancelled) return;
        setThumbnails((prev) => {
          const next = new Map(prev);
          next.set(item.key, result);
          return next;
        });
      });
    });

    return () => { cancelled = true; };
  }, [stableKey]);

  return thumbnails;
}
