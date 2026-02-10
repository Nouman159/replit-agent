import { useState, useRef, useEffect } from "react";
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
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [isAutoScrolling, setIsAutoScrolling] = useState(true);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [loadingVideoId, setLoadingVideoId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftStart, setScrollLeftStart] = useState(0);
  const dragDistanceRef = useRef(0);

  const { data: reactionVideos = [], isLoading } = useQuery<ReactionVideo[]>({
    queryKey: ["/api/reaction-videos"],
  });

  const cardWidth = 240 + 16;
  const singleSetWidth = reactionVideos.length * cardWidth;
  const numDuplicates = 7;
  const duplicatedVideos = reactionVideos.length > 0
    ? Array(numDuplicates).fill(reactionVideos).flat()
    : reactionVideos;

  const checkScrollPosition = () => {
    if (!scrollRef.current || reactionVideos.length === 0 || singleSetWidth === 0) return;
    
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    const maxScrollLeft = scrollWidth - clientWidth;
    
    if (maxScrollLeft <= singleSetWidth) return;
    
    const buffer = cardWidth * 2;
    
    if (scrollLeft >= maxScrollLeft - buffer) {
      scrollRef.current.scrollLeft = scrollLeft - singleSetWidth;
    } else if (scrollLeft <= buffer) {
      scrollRef.current.scrollLeft = scrollLeft + singleSetWidth;
    }
  };

  useEffect(() => {
    if (scrollRef.current && reactionVideos.length > 0 && singleSetWidth > 0) {
      const { scrollWidth, clientWidth } = scrollRef.current;
      const maxScrollLeft = scrollWidth - clientWidth;
      const middleSetIndex = Math.floor(numDuplicates / 2);
      const targetPosition = Math.min(middleSetIndex * singleSetWidth, maxScrollLeft / 2);
      scrollRef.current.scrollLeft = targetPosition;
    }
  }, [reactionVideos, singleSetWidth]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.addEventListener("scroll", checkScrollPosition);
      return () => el.removeEventListener("scroll", checkScrollPosition);
    }
  }, [reactionVideos, singleSetWidth]);

  useEffect(() => {
    if (!isAutoScrolling || !scrollRef.current || reactionVideos.length === 0) return;

    const interval = setInterval(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollBy({ left: 200, behavior: "smooth" });
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [isAutoScrolling, reactionVideos]);

  const scroll = (direction: "left" | "right") => {
    setIsAutoScrolling(false);
    if (scrollRef.current) {
      const scrollAmount = 300;
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - scrollRef.current.offsetLeft);
    setScrollLeftStart(scrollRef.current.scrollLeft);
    dragDistanceRef.current = 0;
    setIsAutoScrolling(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !scrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    dragDistanceRef.current = Math.abs(x - startX);
    scrollRef.current.scrollLeft = scrollLeftStart - walk;
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!scrollRef.current) return;
    setStartX(e.touches[0].pageX - scrollRef.current.offsetLeft);
    setScrollLeftStart(scrollRef.current.scrollLeft);
    dragDistanceRef.current = 0;
    setIsAutoScrolling(false);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!scrollRef.current) return;
    const x = e.touches[0].pageX - scrollRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    dragDistanceRef.current = Math.abs(x - startX);
    scrollRef.current.scrollLeft = scrollLeftStart - walk;
  };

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
    <section className="pt-6 pb-16 px-4 overflow-hidden">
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
            className={`flex gap-4 overflow-x-auto scrollbar-hide pb-4 px-2 ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
            style={{ 
              scrollbarWidth: "none", 
              msOverflowStyle: "none",
              touchAction: "pan-y pinch-zoom",
              overscrollBehaviorX: "contain"
            }}
            onMouseEnter={() => setIsAutoScrolling(false)}
            onMouseLeave={() => {
              setIsAutoScrolling(true);
              setIsDragging(false);
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
          >
            {duplicatedVideos.map((video, index) => {
              const isPlaying = playingVideoId === video.id;
              
              return (
                <div
                  key={`${video.id}-${index}`}
                  className="flex-shrink-0 relative group rounded-2xl cursor-pointer"
                  data-testid={`card-reaction-${video.id}-${index}`}
                  onClick={() => {
                    if (dragDistanceRef.current > 5) return;
                    if (video.videoUrl) {
                      setIsAutoScrolling(false);
                      if (isPlaying) {
                        setPlayingVideoId(null);
                        setLoadingVideoId(null);
                      } else {
                        setLoadingVideoId(video.id);
                        setPlayingVideoId(video.id);
                      }
                    }
                  }}
                >
                  <div className="w-[240px] h-[427px] rounded-2xl overflow-hidden relative shadow-lg bg-black">
                    {isPlaying && video.videoUrl ? (
                      <>
                        <video
                          autoPlay
                          playsInline
                          className="w-full h-full object-cover"
                          onCanPlay={() => setLoadingVideoId(null)}
                          onEnded={() => {
                            setPlayingVideoId(null);
                            setLoadingVideoId(null);
                          }}
                          poster={video.videoUrl?.startsWith('/objects/') || video.videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${video.videoUrl}` : undefined}
                        >
                          <source src={video.videoUrl} type="video/mp4" />
                        </video>
                        {loadingVideoId === video.id && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                            <Loader2 className="w-10 h-10 text-white animate-spin" />
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <img
                          src={video.thumbnailUrl}
                          alt={`${video.label} Reaction`}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        
                        {video.videoUrl && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-14 h-14 rounded-full bg-[#C9A36A] flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-110">
                              <Play className="w-6 h-6 text-white fill-white ml-1" />
                            </div>
                          </div>
                        )}
                      </>
                    )}
                    
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
                    
                    <div className="absolute bottom-0 left-0 right-0 p-3 pointer-events-none">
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
