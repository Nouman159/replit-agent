import { useState, useRef, useEffect } from "react";
import { Play, User } from "lucide-react";

interface VideoThumbnailProps {
  videoUrl: string;
  contributorName: string;
  durationSeconds?: number;
  onClick: () => void;
  testId?: string;
}

export function VideoThumbnail({ 
  videoUrl, 
  contributorName, 
  durationSeconds,
  onClick,
  testId
}: VideoThumbnailProps) {
  const [thumbnailReady, setThumbnailReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setThumbnailReady(false);
    setLoadError(false);

    const handleLoadedMetadata = () => {
      // Seek to first frame immediately when metadata loads
      video.currentTime = 0.01;
    };

    const handleSeeked = () => {
      setThumbnailReady(true);
    };

    const handleError = () => {
      setLoadError(true);
    };

    // Use loadedmetadata instead of loadeddata for faster response
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('seeked', handleSeeked);
    video.addEventListener('error', handleError);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('seeked', handleSeeked);
      video.removeEventListener('error', handleError);
    };
  }, [videoUrl]);

  return (
    <div
      className="relative aspect-[9/16] rounded-lg overflow-hidden bg-muted cursor-pointer group"
      onClick={onClick}
      data-testid={testId}
    >
      <video
        ref={videoRef}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${thumbnailReady ? 'opacity-100' : 'opacity-0'}`}
        preload="metadata"
        muted
        playsInline
        poster={videoUrl?.startsWith('/objects/') || videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${videoUrl}` : undefined}
      >
        <source src={videoUrl} type="video/mp4" />
      </video>
      
      {!thumbnailReady && (
        <div className="w-full h-full bg-muted flex flex-col items-center justify-center">
          {loadError ? (
            <>
              <div className="w-12 h-12 rounded-full bg-muted-foreground/10 flex items-center justify-center mb-2">
                <User className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-xs text-center px-2">
                {contributorName}
              </p>
            </>
          ) : (
            <>
              <div className="w-10 h-10 rounded-full bg-muted-foreground/10 flex items-center justify-center mb-2 animate-pulse">
                <Play className="w-5 h-5 text-muted-foreground ml-0.5" />
              </div>
              <div className="h-3 w-16 bg-muted-foreground/10 rounded animate-pulse" />
            </>
          )}
        </div>
      )}
      
      <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center">
          <Play className="w-6 h-6 text-[#0B0B0B] ml-1" />
        </div>
      </div>
      
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
        <p className="text-white text-xs font-medium truncate">
          {contributorName}
        </p>
        {durationSeconds && (
          <p className="text-white/70 text-xs">
            {Math.floor(durationSeconds / 60)}:{String(durationSeconds % 60).padStart(2, '0')}
          </p>
        )}
      </div>
    </div>
  );
}
