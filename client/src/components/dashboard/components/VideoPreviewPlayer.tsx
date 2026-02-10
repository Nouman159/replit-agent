import React, { useState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Loader2, Pencil } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import defaultTitleCard from "@assets/Screenshot_2026-01-10_at_3.47.55_PM_1768088887014.png";

function generateOccasionMessage(occasionType: string | null, recipientName: string): string {
  const name = recipientName ? recipientName.split(' ')[0] : "You";
  switch (occasionType) {
    case "Birthday":
      return `Happy Birthday, ${name}!`;
    case "Anniversary":
      return `Happy Anniversary, ${name}!`;
    case "Work Anniversary":
      return `Happy Work Anniversary, ${name}!`;
    case "Valentines":
      return `Happy Valentine's Day, ${name}!`;
    case "Graduation":
      return `Congratulations, ${name}!`;
    case "Retirement":
      return `Happy Retirement, ${name}!`;
    case "Wedding":
      return `Congratulations on Your Wedding, ${name}!`;
    case "Baby Shower":
      return `Welcome Baby, ${name}!`;
    case "Farewell":
      return `We'll Miss You, ${name}!`;
    case "Get Well Soon":
      return `Get Well Soon, ${name}!`;
    case "Thank You":
      return `Thank You, ${name}!`;
    default:
      return `For ${name}`;
  }
}

interface VideoPreviewPlayerProps {
  submissions: Array<{ id: string; videoUrl?: string; contributorName: string }>;
  recipientName: string;
  occasionType: string | null;
  cardImage: string | null;
  onUploadImage: () => void;
  onOpenCoverDialog?: () => void;
  theme: {
    bg: string;
    accentBg: string;
    accentBgLight: string;
    accent: string;
    textPrimary: string;
    textSecondary: string;
    titleFont: string;
    bodyFont: string;
    cardBg: string;
  };
  useValentineTemplate?: boolean;
  compiledVideoUrl?: string | null;
  compiledSubmissionCount?: number | null;
  projectId?: string;
  isOrgProject?: boolean;
  isOrgCoverLoading?: boolean;
  showEditButton?: boolean;
}

export function VideoPreviewPlayer({
  submissions,
  recipientName,
  occasionType,
  cardImage,
  onUploadImage,
  onOpenCoverDialog,
  theme,
  useValentineTemplate,
  compiledVideoUrl,
  compiledSubmissionCount,
  projectId,
  isOrgProject,
  isOrgCoverLoading,
  showEditButton = true,
}: VideoPreviewPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentVideoIndex, setCurrentVideoIndex] = useState(0);
  const [showTitleCard, setShowTitleCard] = useState(true);
  const [isFading, setIsFading] = useState(false);
  const [titleCardOpacity, setTitleCardOpacity] = useState(1);
  const [isPreloaded, setIsPreloaded] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const preloadVideoRef = useRef<HTMLVideoElement | null>(null);

  const { data: defaultCoverPhoto } = useQuery<{ imageUrl: string } | null>({
    queryKey: [`/api/default-cover-photos/${encodeURIComponent(occasionType || '')}`],
    enabled: !!occasionType && !cardImage && !isOrgCoverLoading,
  });

  const videosWithUrls = submissions.filter(s => s.videoUrl);
  const occasionMessage = generateOccasionMessage(occasionType, recipientName);
  const displayImage = cardImage || defaultCoverPhoto?.imageUrl || defaultTitleCard;
  const canPlay = videosWithUrls.length > 0;

  const handlePlay = () => {
    if (!canPlay) return;
    
    setIsFading(true);
    
    setTimeout(() => {
      setTitleCardOpacity(0);
      
      setTimeout(() => {
        setShowTitleCard(false);
        setIsPlaying(true);
        setCurrentVideoIndex(0);
        setIsFading(false);
        setTitleCardOpacity(1);
      }, 500);
    }, 1000);
  };

  const handleVideoEnd = () => {
    if (currentVideoIndex < videosWithUrls.length - 1) {
      setCurrentVideoIndex(currentVideoIndex + 1);
    } else {
      setIsPlaying(false);
      setShowTitleCard(true);
      setCurrentVideoIndex(0);
    }
  };

  const handleStop = () => {
    setIsPlaying(false);
    setShowTitleCard(true);
    setCurrentVideoIndex(0);
    setIsFading(false);
    setTitleCardOpacity(1);
    if (videoRef.current) {
      videoRef.current.pause();
    }
  };

  useEffect(() => {
    if (isPlaying && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, [isPlaying, currentVideoIndex]);

  // Preload the first video immediately when component mounts
  useEffect(() => {
    // Reset preloaded state when submissions change
    setIsPreloaded(false);
    
    if (videosWithUrls.length > 0 && videosWithUrls[0].videoUrl) {
      // Clean up previous preload video
      if (preloadVideoRef.current) {
        preloadVideoRef.current.src = '';
        preloadVideoRef.current = null;
      }
      
      const video = document.createElement('video');
      video.preload = 'auto';
      video.muted = true;
      video.playsInline = true;
      const source = document.createElement('source');
      source.src = videosWithUrls[0].videoUrl;
      source.type = 'video/mp4';
      video.appendChild(source);
      preloadVideoRef.current = video;
      
      const handleCanPlay = () => {
        setIsPreloaded(true);
      };
      
      const handleError = () => {
        // On error, still allow playing (will show loading when clicked)
        setIsPreloaded(true);
      };
      
      video.addEventListener('canplaythrough', handleCanPlay);
      video.addEventListener('error', handleError);
      video.load();
      
      // Timeout fallback - allow play after 5 seconds even if not fully loaded
      const timeout = setTimeout(() => {
        setIsPreloaded(true);
      }, 5000);
      
      return () => {
        clearTimeout(timeout);
        video.removeEventListener('canplaythrough', handleCanPlay);
        video.removeEventListener('error', handleError);
        video.src = '';
        preloadVideoRef.current = null;
      };
    } else {
      // No videos, mark as preloaded to avoid spinner
      setIsPreloaded(true);
    }
  }, [videosWithUrls.length, videosWithUrls[0]?.videoUrl]);

  // Preload next video when current video is playing (using metadata to reduce bandwidth)
  useEffect(() => {
    if (isPlaying && currentVideoIndex < videosWithUrls.length - 1) {
      const nextVideo = videosWithUrls[currentVideoIndex + 1];
      if (nextVideo?.videoUrl) {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        video.playsInline = true;
        const nextSource = document.createElement('source');
        nextSource.src = nextVideo.videoUrl;
        nextSource.type = 'video/mp4';
        video.appendChild(nextSource);
        video.load();
        
        return () => {
          video.src = '';
        };
      }
    }
  }, [isPlaying, currentVideoIndex, videosWithUrls]);

  const currentVideo = videosWithUrls[currentVideoIndex];

  return (
    <Card className={`overflow-hidden border-border/40 ${theme.cardBg} dark:bg-card transition-colors duration-300`}>
      <div className={`aspect-square ${theme.bg} dark:from-muted dark:to-muted/50 relative flex items-center justify-center transition-colors duration-300`}>
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 aspect-[9/16] h-full rounded-lg overflow-hidden shadow-lg">
        {showTitleCard ? (
          <div 
            className="absolute inset-0 transition-opacity duration-500"
            style={{ opacity: titleCardOpacity }}
          >
            <img 
              src={displayImage} 
              alt="Title card"
              className="absolute inset-0 w-full h-full object-cover"
            />
            
            {showEditButton && (
              <button
                onClick={onOpenCoverDialog || onUploadImage}
                className="absolute bottom-3 right-3 z-20 p-2.5 bg-black/50 hover:bg-black/70 rounded-full transition-colors"
                data-testid="button-edit-cover-photo"
              >
                <Pencil className="w-5 h-5 text-white" />
              </button>
            )}
            
            <div className={`absolute inset-0 flex flex-col items-center justify-center`}>
              {videosWithUrls.length > 0 && canPlay && !isFading && (
                  <Button 
                    size="icon"
                    variant="secondary"
                    className="rounded-full shadow-lg"
                    onClick={handlePlay}
                    data-testid="button-play-preview"
                  >
                    {!isPreloaded ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Play className="w-5 h-5 ml-0.5" />
                    )}
                  </Button>
              )}
            </div>

            </div>
        ) : (
          <>
            {currentVideo && (
              <>
                <video
                  ref={videoRef}
                  key={currentVideo.id}
                  className="absolute inset-0 w-full h-full object-cover"
                  onEnded={handleVideoEnd}
                  onWaiting={() => setIsBuffering(true)}
                  onCanPlay={() => setIsBuffering(false)}
                  onPlaying={() => setIsBuffering(false)}
                  playsInline
                  preload="auto"
                  data-testid="video-preview-player"
                  poster={currentVideo.videoUrl?.startsWith('/objects/') || currentVideo.videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${currentVideo.videoUrl}` : undefined}
                >
                  <source src={currentVideo.videoUrl} type="video/mp4" />
                </video>
                {isBuffering && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 z-10">
                    <Loader2 className="w-10 h-10 text-white animate-spin" />
                  </div>
                )}
              </>
            )}
            
            <div className="absolute top-4 left-4 right-4 flex justify-between z-20">
              <Badge className="bg-black/60 text-white border-0">
                {currentVideoIndex + 1} / {videosWithUrls.length}
              </Badge>
              <Badge className="bg-black/60 text-white border-0">
                {currentVideo?.contributorName}
              </Badge>
            </div>
            
            <div className="absolute bottom-4 right-4 z-20">
              <Button 
                size="sm" 
                variant="secondary"
                className="rounded-full shadow-lg"
                onClick={handleStop}
                data-testid="button-stop-preview"
              >
                Stop
              </Button>
            </div>
          </>
        )}
        </div>
      </div>
    </Card>
  );
}
