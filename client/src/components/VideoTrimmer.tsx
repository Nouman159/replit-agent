import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { Play, Pause, Check, Music, Heart, Scissors } from "lucide-react";

interface VideoTrimmerProps {
  videoUrl: string;
  videoDuration: number;
  clipDuration?: number;
  onTrimConfirm: (trimStartMs: number) => void;
  onCancel?: () => void;
}

export function VideoTrimmer({
  videoUrl,
  videoDuration,
  clipDuration = 1500,
  onTrimConfirm,
  onCancel,
}: VideoTrimmerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  
  const clipDurationSeconds = clipDuration / 1000;
  const maxTrimStart = Math.max(0, videoDuration - clipDurationSeconds);
  const trimEnd = Math.min(trimStart + clipDurationSeconds, videoDuration);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
      
      if (video.currentTime >= trimEnd) {
        video.currentTime = trimStart;
        if (!isDragging) {
          video.pause();
          setIsPlaying(false);
        }
      }
    };

    video.addEventListener("timeupdate", handleTimeUpdate);
    return () => video.removeEventListener("timeupdate", handleTimeUpdate);
  }, [trimStart, trimEnd, isDragging]);

  const handleSliderChange = useCallback((value: number[]) => {
    const newTrimStart = value[0];
    setTrimStart(newTrimStart);
    setIsDragging(true);
    
    if (videoRef.current) {
      videoRef.current.currentTime = newTrimStart;
    }
  }, []);

  const handleSliderCommit = useCallback((value: number[]) => {
    setIsDragging(false);
    const newTrimStart = value[0];
    setTrimStart(newTrimStart);
    
    if (videoRef.current) {
      videoRef.current.currentTime = newTrimStart;
    }
  }, []);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      video.currentTime = trimStart;
      video.play();
      setIsPlaying(true);
    }
  };

  const previewClip = () => {
    const video = videoRef.current;
    if (!video) return;
    
    video.currentTime = trimStart;
    video.play();
    setIsPlaying(true);
  };

  const handleConfirm = () => {
    onTrimConfirm(Math.round(trimStart * 1000));
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${mins}:${secs.toString().padStart(2, "0")}.${ms}`;
  };

  const progressPercent = ((currentTime - trimStart) / clipDurationSeconds) * 100;

  return (
    <Card className="border-2 border-pink-400/50 bg-gradient-to-b from-pink-50 to-white dark:from-pink-950/30 dark:to-card overflow-hidden">
      <CardContent className="p-0">
        <div className="bg-gradient-to-r from-pink-500 to-red-500 px-4 py-3">
          <div className="flex items-center gap-2 text-white">
            <Scissors className="w-5 h-5" />
            <span className="font-semibold">Select Your Moment</span>
          </div>
          <p className="text-pink-100 text-sm mt-1">
            Choose the best {clipDurationSeconds} seconds of your video
          </p>
        </div>

        <div className="p-4 space-y-4">
          <div className="relative aspect-[9/16] max-h-[300px] bg-black rounded-lg overflow-hidden mx-auto">
            <video
              ref={videoRef}
              className="w-full h-full object-contain"
              playsInline
              muted={false}
              data-testid="video-trimmer-preview"
              poster={videoUrl?.startsWith('/objects/') || videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${videoUrl}` : undefined}
            >
              <source src={videoUrl} type="video/mp4" />
            </video>
            
            <button
              onClick={togglePlayback}
              className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors"
              data-testid="button-trimmer-play"
            >
              <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center">
                {isPlaying ? (
                  <Pause className="w-8 h-8 text-pink-500" />
                ) : (
                  <Play className="w-8 h-8 text-pink-500 ml-1" />
                )}
              </div>
            </button>

            <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
              <div 
                className="h-full bg-pink-500 transition-all"
                style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Clip position</span>
              <span className="font-mono text-pink-600 dark:text-pink-400">
                {formatTime(trimStart)} - {formatTime(trimEnd)}
              </span>
            </div>
            
            <div className="relative pt-2 pb-4">
              <div className="absolute inset-x-0 top-0 h-8 flex">
                <div 
                  className="bg-pink-200/50 dark:bg-pink-800/30 rounded"
                  style={{ 
                    marginLeft: `${(trimStart / videoDuration) * 100}%`,
                    width: `${(clipDurationSeconds / videoDuration) * 100}%` 
                  }}
                />
              </div>
              
              <Slider
                value={[trimStart]}
                min={0}
                max={maxTrimStart}
                step={0.1}
                onValueChange={handleSliderChange}
                onValueCommit={handleSliderCommit}
                className="[&_[role=slider]]:bg-gradient-to-r [&_[role=slider]]:from-pink-500 [&_[role=slider]]:to-red-500 [&_[role=slider]]:border-0 [&_[role=slider]]:w-6 [&_[role=slider]]:h-6"
                data-testid="slider-trim-position"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>0:00</span>
              <span>{formatTime(videoDuration)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 p-3 bg-pink-50 dark:bg-pink-950/20 rounded-lg">
            <Music className="w-4 h-4 text-pink-500" />
            <span className="text-sm text-pink-700 dark:text-pink-300">
              This clip will sync to the beat in the final video
            </span>
          </div>

          <div className="flex gap-2">
            {onCancel && (
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={onCancel}
                data-testid="button-trimmer-cancel"
              >
                Cancel
              </Button>
            )}
            <Button 
              variant="outline"
              className="flex-1"
              onClick={previewClip}
              data-testid="button-trimmer-preview"
            >
              <Play className="w-4 h-4 mr-1" />
              Preview Clip
            </Button>
            <Button 
              className="flex-1 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white"
              onClick={handleConfirm}
              data-testid="button-trimmer-confirm"
            >
              <Check className="w-4 h-4 mr-1" />
              Use This
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
