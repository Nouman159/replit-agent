import React, { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Video, Play, Edit3, Loader2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import defaultTitleCard from "@assets/Screenshot_2026-01-10_at_3.47.55_PM_1768088887014.png";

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
  compiledSubmissionCount?: number | null;
  projectId?: string;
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
  compiledSubmissionCount,
  projectId,
}: VideoPreviewPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentVideoIndex, setCurrentVideoIndex] = useState(-1);
  const [showTitleCard, setShowTitleCard] = useState(true);
  const [isFading, setIsFading] = useState(false);
  const [titleCardOpacity, setTitleCardOpacity] = useState(1);
  const [playingCompiled, setPlayingCompiled] = useState(false);
  const [localCompiledUrl, setLocalCompiledUrl] = useState<string | null>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const queryClient = useQueryClient();

  // Fetch default cover photo for this occasion type
  const { data: defaultCoverPhoto } = useQuery<{ imageUrl: string } | null>({
    queryKey: [`/api/default-cover-photos/${encodeURIComponent(occasionType || '')}`],
    enabled: !!occasionType && !cardImage,
  });

  // Mutation to compile video when play is clicked
  const compileMutation = useMutation({
    mutationFn: async () => {
      if (!projectId) throw new Error("No project ID");
      const endpoint = useValentineTemplate 
        ? `/api/projects/${projectId}/compile-valentine`
        : `/api/projects/${projectId}/compile-preview`;
      const response = await fetch(endpoint, { method: "POST" });
      if (!response.ok) throw new Error("Failed to compile");
      return response.json();
    },
    onSuccess: (data) => {
      setLocalCompiledUrl(data.compiledVideoUrl);
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
      // Start playing after compilation
      startPlayback();
    },
  });

  const videosWithUrls = submissions.filter(s => s.videoUrl);
  const occasionMessage = generateOccasionMessage(occasionType, recipientName);
  
  // Use custom card image, then default cover for occasion, then static fallback
  const displayImage = cardImage || defaultCoverPhoto?.imageUrl || defaultTitleCard;
  
  // Use local compiled URL or prop
  const effectiveCompiledUrl = localCompiledUrl || compiledVideoUrl;
  
  // Can play if there are videos to compile or already compiled
  const canPlay = videosWithUrls.length > 0;

  const startPlayback = () => {
    setIsFading(true);
    setPlayingCompiled(true);
    
    setTimeout(() => {
      setTitleCardOpacity(0);
      
      setTimeout(() => {
        setShowTitleCard(false);
        setIsPlaying(true);
        setIsFading(false);
        setTitleCardOpacity(1);
      }, 500);
    }, 1000);
  };

  const handlePlay = () => {
    if (!canPlay) return;
    
    // Check if we have a cached compiled video that's up-to-date
    const isCompiledUpToDate = effectiveCompiledUrl && 
      compiledSubmissionCount !== null && 
      compiledSubmissionCount !== undefined &&
      compiledSubmissionCount === videosWithUrls.length;
    
    if (isCompiledUpToDate) {
      // Use cached compiled video
      startPlayback();
    } else if (projectId) {
      // Need to compile (new submissions added)
      compileMutation.mutate();
    }
  };

  const handleVideoEnd = () => {
    if (playingCompiled) {
      setIsPlaying(false);
      setShowTitleCard(true);
      setPlayingCompiled(false);
    } else if (currentVideoIndex < videosWithUrls.length - 1) {
      setCurrentVideoIndex(currentVideoIndex + 1);
    } else {
      setIsPlaying(false);
      setShowTitleCard(true);
      setCurrentVideoIndex(-1);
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
              ) : compileMutation.isPending ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-lg">
                    <Loader2 className="w-6 h-6 animate-spin text-[#0B0B0B]" />
                  </div>
                  <div className="bg-black/50 backdrop-blur-sm px-3 py-1.5 rounded-full">
                    <p className="text-xs text-white/80">Compiling video...</p>
                  </div>
                </div>
              ) : (
                canPlay && !isFading && (
                  <Button 
                    size="icon"
                    variant="secondary"
                    className="rounded-full shadow-lg"
                    onClick={handlePlay}
                    data-testid="button-play-preview"
                  >
                    <Play className="w-5 h-5 ml-0.5" />
                  </Button>
                )
              )}
            </div>

            </div>
        ) : (
          <>
            {playingCompiled && effectiveCompiledUrl && (
              <video
                ref={videoRef}
                src={effectiveCompiledUrl}
                className="absolute inset-0 w-full h-full object-cover"
                onEnded={handleVideoEnd}
                playsInline
                data-testid="video-preview-player"
              />
            )}
            
            <div className="absolute top-4 left-4 right-4 flex justify-between z-20">
              {playingCompiled ? (
                <Badge className="bg-black/60 text-white border-0">
                  Final Video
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
    </Card>
  );
}
