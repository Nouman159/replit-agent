import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Cake, Heart, Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ReactionVideo } from "@shared/schema";

function OccasionIcon({ type }: { type: string }) {
  if (type === "mothers-day" || type === "valentines") {
    return <Heart className="w-4 h-4 text-pink-500 fill-pink-500" />;
  }
  return <Cake className="w-4 h-4 text-amber-500" />;
}

export default function CustomerReactionsSection() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [loadingIndex, setLoadingIndex] = useState<number | null>(null);
  const videoRefs = useRef<Map<number, HTMLVideoElement>>(new Map());

  const { data: reactionVideos = [], isLoading } = useQuery<ReactionVideo[]>({
    queryKey: ["/api/reaction-videos"],
  });

  const scroll = useCallback((direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const cardWidth = 240 + 16;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -cardWidth : cardWidth,
      behavior: "smooth",
    });
  }, []);

  const handlePlay = useCallback((index: number, videoUrl: string | null) => {
    if (!videoUrl) return;

    if (playingIndex === index) {
      const vid = videoRefs.current.get(index);
      if (vid) {
        vid.pause();
        vid.currentTime = 0;
      }
      setPlayingIndex(null);
      setLoadingIndex(null);
      return;
    }

    if (playingIndex !== null) {
      const prev = videoRefs.current.get(playingIndex);
      if (prev) {
        prev.pause();
        prev.currentTime = 0;
      }
    }

    setLoadingIndex(index);
    setPlayingIndex(index);
  }, [playingIndex]);

  useEffect(() => {
    if (playingIndex !== null) {
      const vid = videoRefs.current.get(playingIndex);
      if (vid) {
        vid.play().catch(() => {
          setPlayingIndex(null);
          setLoadingIndex(null);
        });
      }
    }
  }, [playingIndex]);

  if (isLoading) {
    return (
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A] mx-auto" />
        </div>
      </section>
    );
  }

  if (reactionVideos.length === 0) {
    return null;
  }

  return (
    <section className="pt-6 pb-16 px-4 overflow-hidden" data-testid="section-reactions">
      <div className="max-w-6xl mx-auto">
        <div className="relative">
          <Button
            size="icon"
            variant="ghost"
            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 bg-white/80 dark:bg-[#0B0B0B]/80 backdrop-blur-sm shadow-lg rounded-full"
            onClick={() => scroll("left")}
            data-testid="button-scroll-left"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>

          <div
            ref={scrollRef}
            className="flex gap-4 overflow-x-auto pb-4 px-10 snap-x snap-mandatory scroll-px-[calc(50vw-120px)]"
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              WebkitOverflowScrolling: "touch",
            }}
          >
            {reactionVideos.map((video, index) => {
              const isPlaying = playingIndex === index;
              const isLoading_ = loadingIndex === index;

              return (
                <div
                  key={`${video.id}-${index}`}
                  className="flex-shrink-0 snap-center"
                  data-testid={`card-reaction-${video.id}-${index}`}
                >
                  <div
                    className="w-[240px] h-[427px] rounded-2xl overflow-hidden relative shadow-lg bg-black cursor-pointer group"
                    onClick={() => handlePlay(index, video.videoUrl)}
                  >
                    <video
                      ref={(el) => {
                        if (el) videoRefs.current.set(index, el);
                        else videoRefs.current.delete(index);
                      }}
                      playsInline
                      preload="none"
                      className={`w-full h-full object-cover absolute inset-0 ${isPlaying ? "z-[2]" : "z-0 invisible"}`}
                      onCanPlay={() => setLoadingIndex(null)}
                      onEnded={() => {
                        setPlayingIndex(null);
                        setLoadingIndex(null);
                      }}
                      onError={() => {
                        setPlayingIndex(null);
                        setLoadingIndex(null);
                      }}
                      src={video.videoUrl || undefined}
                      poster={video.thumbnailUrl}
                    />

                    {!isPlaying && (
                      <img
                        src={video.thumbnailUrl}
                        alt={`${video.label} Reaction`}
                        className="w-full h-full object-cover absolute inset-0 z-[1]"
                      />
                    )}

                    {!isPlaying && video.videoUrl && (
                      <div className="absolute inset-0 z-[3] flex items-center justify-center">
                        <div className="w-14 h-14 rounded-full bg-[#C9A36A] flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-110">
                          <Play className="w-6 h-6 text-white fill-white ml-1" />
                        </div>
                      </div>
                    )}

                    {isLoading_ && (
                      <div className="absolute inset-0 z-[4] flex items-center justify-center bg-black/50">
                        <Loader2 className="w-10 h-10 text-white animate-spin" />
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none z-[5]" />

                    <div className="absolute bottom-0 left-0 right-0 p-3 pointer-events-none z-[6]">
                      <div className="flex items-center gap-2">
                        <OccasionIcon type={video.occasionType} />
                        <div>
                          <p className="text-white font-semibold text-sm leading-tight">
                            {video.label}
                          </p>
                          <p className="text-white/80 text-xs">
                            {video.occasionType === "valentines" ? "Example Video" : "Reaction Video"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <Button
            size="icon"
            variant="ghost"
            className="absolute right-0 top-1/2 -translate-y-1/2 z-10 bg-white/80 dark:bg-[#0B0B0B]/80 backdrop-blur-sm shadow-lg rounded-full"
            onClick={() => scroll("right")}
            data-testid="button-scroll-right"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </section>
  );
}
