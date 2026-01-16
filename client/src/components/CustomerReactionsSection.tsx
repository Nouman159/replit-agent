import { useState, useRef, useEffect } from "react";
import { Play, ChevronLeft, ChevronRight, X, Cake, Heart } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface ReactionVideo {
  id: string;
  thumbnailUrl: string;
  videoUrl: string;
  occasionType: string;
  label: string;
}

const reactionVideos: ReactionVideo[] = [
  {
    id: "1",
    thumbnailUrl: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400&h=600&fit=crop",
    videoUrl: "",
    occasionType: "mothers-day",
    label: "Mother's Day",
  },
  {
    id: "2",
    thumbnailUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=600&fit=crop",
    videoUrl: "",
    occasionType: "birthday",
    label: "70th Birthday",
  },
  {
    id: "3",
    thumbnailUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=600&fit=crop",
    videoUrl: "",
    occasionType: "birthday",
    label: "60th Birthday",
  },
  {
    id: "4",
    thumbnailUrl: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=600&fit=crop",
    videoUrl: "",
    occasionType: "mothers-day",
    label: "Mother's Day",
  },
  {
    id: "5",
    thumbnailUrl: "https://images.unsplash.com/photo-1554151228-14d9def656e4?w=400&h=600&fit=crop",
    videoUrl: "",
    occasionType: "birthday",
    label: "70th Birthday",
  },
  {
    id: "6",
    thumbnailUrl: "https://images.unsplash.com/photo-1499996860823-5f9dee54cb9c?w=400&h=600&fit=crop",
    videoUrl: "",
    occasionType: "retirement",
    label: "Retirement",
  },
];

function OccasionIcon({ type }: { type: string }) {
  if (type === "mothers-day") {
    return <Heart className="w-4 h-4 text-pink-500 fill-pink-500" />;
  }
  return <Cake className="w-4 h-4 text-amber-500" />;
}

export default function CustomerReactionsSection() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState<ReactionVideo | null>(null);
  const [isAutoScrolling, setIsAutoScrolling] = useState(true);

  const checkScrollPosition = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  useEffect(() => {
    checkScrollPosition();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener("scroll", checkScrollPosition);
      return () => el.removeEventListener("scroll", checkScrollPosition);
    }
  }, []);

  useEffect(() => {
    if (!isAutoScrolling || !scrollRef.current) return;

    const interval = setInterval(() => {
      if (scrollRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
        const maxScroll = scrollWidth - clientWidth;
        
        if (scrollLeft >= maxScroll - 10) {
          scrollRef.current.scrollTo({ left: 0, behavior: "smooth" });
        } else {
          scrollRef.current.scrollBy({ left: 200, behavior: "smooth" });
        }
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [isAutoScrolling]);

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

  const handleVideoClick = (video: ReactionVideo) => {
    setIsAutoScrolling(false);
    setSelectedVideo(video);
  };

  return (
    <section className="py-16 px-4 overflow-hidden">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl font-bold text-center text-[#0B0B0B] dark:text-[#F7F3ED] mb-10">
          Customer Reactions
        </h2>

        <div className="relative">
          {canScrollLeft && (
            <Button
              size="icon"
              variant="ghost"
              className="absolute left-0 top-1/2 -translate-y-1/2 z-10 bg-white/80 dark:bg-[#0B0B0B]/80 backdrop-blur-sm shadow-lg rounded-full"
              onClick={() => scroll("left")}
              data-testid="button-scroll-left"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
          )}

          <div
            ref={scrollRef}
            className="flex gap-4 overflow-x-auto scrollbar-hide pb-4 px-2"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            onMouseEnter={() => setIsAutoScrolling(false)}
            onMouseLeave={() => setIsAutoScrolling(true)}
          >
            {reactionVideos.map((video) => (
              <motion.button
                key={video.id}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
                viewport={{ once: true }}
                className="flex-shrink-0 relative group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A36A] focus-visible:ring-offset-2 rounded-2xl"
                onClick={() => handleVideoClick(video)}
                data-testid={`card-reaction-${video.id}`}
                aria-label={`Play ${video.label} reaction video`}
              >
                <div className="w-[200px] h-[300px] rounded-2xl overflow-hidden relative shadow-lg">
                  <img
                    src={video.thumbnailUrl}
                    alt={`${video.label} Reaction`}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-14 h-14 rounded-full bg-[#4AA8D8] flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-110">
                      <Play className="w-6 h-6 text-white fill-white ml-1" />
                    </div>
                  </div>
                  
                  <div className="absolute bottom-0 left-0 right-0 p-3">
                    <div className="flex items-center gap-2">
                      <OccasionIcon type={video.occasionType} />
                      <div>
                        <p className="text-white font-semibold text-sm leading-tight">
                          {video.label}
                        </p>
                        <p className="text-white/80 text-xs">
                          Reaction Video
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.button>
            ))}
          </div>

          {canScrollRight && (
            <Button
              size="icon"
              variant="ghost"
              className="absolute right-0 top-1/2 -translate-y-1/2 z-10 bg-white/80 dark:bg-[#0B0B0B]/80 backdrop-blur-sm shadow-lg rounded-full"
              onClick={() => scroll("right")}
              data-testid="button-scroll-right"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          )}
        </div>
      </div>

      <Dialog open={!!selectedVideo} onOpenChange={(open) => !open && setSelectedVideo(null)}>
        <DialogContent className="max-w-lg p-0 bg-black border-0 overflow-hidden">
          <div className="relative aspect-[9/16] w-full bg-black flex items-center justify-center">
            {selectedVideo?.videoUrl ? (
              <video
                src={selectedVideo.videoUrl}
                autoPlay
                controls
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-center text-white/60 p-8">
                <Play className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium">{selectedVideo?.label}</p>
                <p className="text-sm mt-2">Reaction video coming soon</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
