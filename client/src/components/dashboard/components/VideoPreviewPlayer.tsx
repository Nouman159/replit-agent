import React, { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Video, Play, Edit3 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import defaultTitleCard from "@assets/Screenshot_2026-01-10_at_3.47.55_PM_1768088887014.png";
import bgMusicUrl from "@assets/g6a8wy6nki4mnehyeskzhydpgkcw_1769039430344.mp3";

function generateOccasionMessage(occasionType: string | null, recipientName: string): string {
  const name = recipientName ? recipientName.split(' ')[0] : "You";
  switch (occasionType) {
    case "Birthday":
      return `Happy Birthday, ${name}!`;
    case "Anniversary":
      return `Happy Anniversary, ${name}!`;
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
}

export function VideoPreviewPlayer({
  submissions,
  recipientName,
  occasionType,
  cardImage,
  onUploadImage,
  theme,
  useValentineTemplate,
  compiledVideoUrl,
}: VideoPreviewPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentVideoIndex, setCurrentVideoIndex] = useState(-1);
  const [showTitleCard, setShowTitleCard] = useState(true);
  const [isFading, setIsFading] = useState(false);
  const [titleCardOpacity, setTitleCardOpacity] = useState(1);
  const [playingCompiled, setPlayingCompiled] = useState(false);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const bgMusicRef = React.useRef<HTMLAudioElement>(null);

  // Fetch default cover photo for this occasion type
  const { data: defaultCoverPhoto } = useQuery<{ imageUrl: string } | null>({
    queryKey: [`/api/default-cover-photos/${encodeURIComponent(occasionType || '')}`],
    enabled: !!occasionType && !cardImage,
  });

  const videosWithUrls = submissions.filter(s => s.videoUrl);
  const occasionMessage = generateOccasionMessage(occasionType, recipientName);
  
  // Use custom card image, then default cover for occasion, then static fallback
  const displayImage = cardImage || defaultCoverPhoto?.imageUrl || defaultTitleCard;
  
  const canPlay = useValentineTemplate 
    ? Boolean(compiledVideoUrl) 
    : videosWithUrls.length > 0;

  const handlePlay = () => {
    if (!canPlay) return;
    setIsFading(true);
    
    const isCompiledPlayback = useValentineTemplate && compiledVideoUrl;
    
    if (isCompiledPlayback) {
      setPlayingCompiled(true);
    } else {
      setCurrentVideoIndex(0);
    }
    
    // Start background music during title card intro (only for individual video previews)
    // Compiled videos already have music baked in at 6% volume
    if (bgMusicRef.current && !isCompiledPlayback) {
      bgMusicRef.current.currentTime = 0;
      bgMusicRef.current.volume = 0.06;
      bgMusicRef.current.play().catch(() => {});
    }
    
    setTimeout(() => {
      setTitleCardOpacity(0);
      
      setTimeout(() => {
        setShowTitleCard(false);
        setIsPlaying(true);
        setIsFading(false);
        setTitleCardOpacity(1);
        
        // Pause background music when individual videos start playing
        // so you can hear what contributors said clearly
        if (bgMusicRef.current && !isCompiledPlayback) {
          bgMusicRef.current.pause();
        }
      }, 500);
    }, 1000);
  };

  const handleVideoEnd = () => {
    if (playingCompiled) {
      setIsPlaying(false);
      setShowTitleCard(true);
      setPlayingCompiled(false);
      // Stop background music
      if (bgMusicRef.current) {
        bgMusicRef.current.pause();
        bgMusicRef.current.currentTime = 0;
      }
    } else if (currentVideoIndex < videosWithUrls.length - 1) {
      setCurrentVideoIndex(currentVideoIndex + 1);
    } else {
      setIsPlaying(false);
      setShowTitleCard(true);
      setCurrentVideoIndex(-1);
      // Stop background music
      if (bgMusicRef.current) {
        bgMusicRef.current.pause();
        bgMusicRef.current.currentTime = 0;
      }
    }
  };

  const handleStop = () => {
    setIsPlaying(false);
    setShowTitleCard(true);
    setCurrentVideoIndex(-1);
    setPlayingCompiled(false);
    setIsFading(false);
    setTitleCardOpacity(1);
    if (videoRef.current) {
      videoRef.current.pause();
    }
    // Stop background music
    if (bgMusicRef.current) {
      bgMusicRef.current.pause();
      bgMusicRef.current.currentTime = 0;
    }
  };

  React.useEffect(() => {
    if (isPlaying && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, [isPlaying, playingCompiled, currentVideoIndex]);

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
            
            <div className={`absolute inset-0 flex flex-col items-center justify-center`}>
              {videosWithUrls.length === 0 ? (
                <div className="text-center px-4 relative z-10 bg-black/40 py-6 px-6 rounded-xl backdrop-blur-sm">
                  <p className="text-sm text-white/80 transition-all duration-300">No videos submitted for preview yet</p>
                </div>
              ) : (
                canPlay && !isFading && (
                  <Button 
                    size="lg"
                    className="rounded-full shadow-lg bg-white/90 text-[#0B0B0B] hover:bg-white w-14 h-14"
                    onClick={handlePlay}
                    data-testid="button-play-preview"
                  >
                    <Play className="w-6 h-6 ml-1" fill="#0B0B0B" />
                  </Button>
                )
              )}
            </div>

            </div>
        ) : (
          <>
            {playingCompiled && compiledVideoUrl ? (
              <video
                ref={videoRef}
                src={compiledVideoUrl}
                className="absolute inset-0 w-full h-full object-cover"
                onEnded={handleVideoEnd}
                playsInline
                data-testid="video-preview-player"
              />
            ) : currentVideoIndex >= 0 && videosWithUrls[currentVideoIndex]?.videoUrl && (
              <video
                ref={videoRef}
                src={videosWithUrls[currentVideoIndex].videoUrl}
                className="absolute inset-0 w-full h-full object-cover"
                onEnded={handleVideoEnd}
                playsInline
                data-testid="video-preview-player"
              />
            )}
            
            <div className="absolute top-4 left-4 right-4 flex justify-between z-20">
              {playingCompiled ? (
                <Badge className="bg-black/60 text-white border-0">
                  Valentine Video
                </Badge>
              ) : (
                <>
                  <Badge className="bg-black/60 text-white border-0">
                    {currentVideoIndex + 1} / {videosWithUrls.length}
                  </Badge>
                  <Badge className="bg-black/60 text-white border-0">
                    {videosWithUrls[currentVideoIndex]?.contributorName}
                  </Badge>
                </>
              )}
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
      <audio ref={bgMusicRef} src={bgMusicUrl} loop preload="auto" />
    </Card>
  );
}
