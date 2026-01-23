import { useState, useRef, useEffect } from "react";
import { Play } from "lucide-react";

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
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedData = () => {
      video.currentTime = 0.1;
    };

    const handleSeeked = () => {
      setThumbnailReady(true);
    };

    video.addEventListener('loadeddata', handleLoadedData);
    video.addEventListener('seeked', handleSeeked);

    return () => {
      video.removeEventListener('loadeddata', handleLoadedData);
      video.removeEventListener('seeked', handleSeeked);
    };
  }, [videoUrl]);

  return (
    <div
      className="relative aspect-[9/16] rounded-lg overflow-hidden bg-black cursor-pointer group"
      onClick={onClick}
      data-testid={testId}
    >
      <video
        ref={videoRef}
        src={videoUrl}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${thumbnailReady ? 'opacity-100' : 'opacity-0'}`}
        preload="metadata"
        muted
        playsInline
      />
      
      {!thumbnailReady && (
        <div className="w-full h-full bg-gradient-to-br from-purple-600 to-pink-500 flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center mb-2">
            <Play className="w-8 h-8 text-white ml-1" />
          </div>
          <p className="text-white text-sm font-medium text-center px-2">
            {contributorName}
          </p>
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
