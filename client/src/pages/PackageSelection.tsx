import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Check, ArrowRight, Loader2, Play, Sparkles, Music, Video, CreditCard } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type PackageTier = "standard" | "pro" | "video_card";

interface Organization {
  id: number;
  cardCreditsEnabled?: boolean;
}

interface Project {
  id: string;
  recipientFullName: string;
  occasionType: string;
  submissions?: any[];
  organizationId?: number | null;
}

interface PackagePreviews {
  status: 'generating' | 'complete' | 'error';
  standard: string | null;
  pro: string | null;
  video_card: string | null;
}

const packageFeatures: Record<PackageTier, string[]> = {
  standard: [
    "Combined video compilation",
    "Digital download",
    "Shareable link"
  ],
  pro: [
    "Everything in Standard",
    "Auto-generated captions",
    "Background music",
    "Professional editing"
  ],
  video_card: [
    "Everything in Pro Edit",
    "Physical video card",
    "Built-in HD screen",
    "Ships to recipient"
  ]
};

const packages: { tier: PackageTier; title: string; price: number; subtitle: string; icon: typeof Video }[] = [
  { tier: "standard", title: "Standard", price: 20, subtitle: "Digital video", icon: Video },
  { tier: "pro", title: "Pro Edit", price: 35, subtitle: "Captions & music", icon: Music },
  { tier: "video_card", title: "Video Card", price: 100, subtitle: "Physical keepsake", icon: CreditCard },
];

const DEFAULT_CENTER_INDEX = packages.findIndex(p => p.tier === "video_card");

// Default preview videos for each package tier (used when no project-specific preview exists)
const defaultPreviewVideos: Record<PackageTier, string | null> = {
  standard: null,
  pro: "/previews/pro-edit-default.mp4",
  video_card: "/previews/video-card-default.mp4",
};

export default function PackageSelection() {
  const { projectId } = useParams<{ projectId: string }>();
  const [, setLocation] = useLocation();
  const [selectedPackage, setSelectedPackage] = useState<PackageTier>("video_card");
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hasInitialScrolled = useRef(false);

  const { data: project, isLoading } = useQuery<Project>({
    queryKey: ["/api/projects", projectId],
  });

  const { data: organization } = useQuery<Organization>({
    queryKey: ["/api/organizations", project?.organizationId],
    enabled: !!project?.organizationId,
  });

  const { data: previews, isLoading: previewsLoading } = useQuery<PackagePreviews>({
    queryKey: ["/api/projects", projectId, "package-previews"],
    enabled: !!project,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data?.status === 'generating') {
        return 2000;
      }
      if (data?.status === 'complete' && (!data.standard || !data.pro || !data.video_card)) {
        return 3000;
      }
      if (data?.status === 'error') {
        return 5000;
      }
      return false;
    },
  });

  useEffect(() => {
    if (project?.organizationId && organization?.cardCreditsEnabled) {
      setLocation(`/project/${projectId}`);
    }
  }, [project, organization, projectId, setLocation]);

  const scrollToPackage = useCallback((index: number, instant = false) => {
    const container = scrollContainerRef.current;
    const card = cardRefs.current[index];
    if (container && card) {
      const containerRect = container.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const scrollLeft = card.offsetLeft - (containerRect.width / 2) + (cardRect.width / 2);
      container.scrollTo({ left: scrollLeft, behavior: instant ? 'auto' : 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (hasInitialScrolled.current) return;
    
    const attemptScroll = () => {
      const card = cardRefs.current[DEFAULT_CENTER_INDEX];
      if (card && scrollContainerRef.current) {
        scrollToPackage(DEFAULT_CENTER_INDEX, true);
        hasInitialScrolled.current = true;
      } else {
        requestAnimationFrame(attemptScroll);
      }
    };
    
    const timer = setTimeout(attemptScroll, 50);
    return () => clearTimeout(timer);
  }, [scrollToPackage]);

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container || window.innerWidth >= 768) return;

    const containerRect = container.getBoundingClientRect();
    const containerCenter = containerRect.left + containerRect.width / 2;

    let closestIndex = 0;
    let closestDistance = Infinity;

    cardRefs.current.forEach((card, index) => {
      if (card) {
        const cardRect = card.getBoundingClientRect();
        const cardCenter = cardRect.left + cardRect.width / 2;
        const distance = Math.abs(containerCenter - cardCenter);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = index;
        }
      }
    });

    const newTier = packages[closestIndex]?.tier;
    if (newTier && newTier !== selectedPackage) {
      setSelectedPackage(newTier);
    }
  }, [selectedPackage]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#F7F3ED] to-[#EDE8E0] dark:from-background dark:to-background">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#F7F3ED] to-[#EDE8E0] dark:from-background dark:to-background">
        <p className="text-muted-foreground">Project not found</p>
      </div>
    );
  }

  const handleContinue = () => {
    setLocation(`/checkout/${projectId}/${selectedPackage}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F7F3ED] to-[#EDE8E0] dark:from-background dark:to-background py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-foreground mb-3">
            Choose Your Package
          </h1>
          <p className="text-lg text-muted-foreground">
            Create the perfect gift for {project.recipientFullName}
          </p>
        </motion.div>

        {previewsLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 animate-spin text-[#C9A36A] mb-4" />
            <p className="text-muted-foreground text-lg">Creating your personalized previews...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center overflow-visible">
            <div 
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex gap-4 md:gap-8 mb-12 overflow-x-auto overflow-y-visible pt-8 pb-6 md:pt-4 md:pb-0 md:overflow-visible md:justify-center w-full scroll-smooth scrollbar-none"
              style={{ 
                scrollSnapType: 'x mandatory',
                WebkitOverflowScrolling: 'touch',
                paddingLeft: 'calc(50% - 150px)',
                paddingRight: 'calc(50% - 150px)'
              }}
            >
              {packages.map((pkg, index) => {
                const isSelected = selectedPackage === pkg.tier;
                const projectPreview = pkg.tier === "standard" ? previews?.standard 
                  : pkg.tier === "pro" ? previews?.pro 
                  : previews?.video_card;
                const videoUrl = projectPreview || defaultPreviewVideos[pkg.tier] || undefined;

                return (
                  <motion.div
                    key={pkg.tier}
                    ref={(el) => { cardRefs.current[index] = el; }}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ 
                      opacity: 1, 
                      y: 0,
                      scale: isSelected ? 1.05 : 0.95,
                    }}
                    transition={{ 
                      delay: index * 0.1,
                      scale: { duration: 0.2, ease: [0.4, 0, 0.2, 1] }
                    }}
                    className="flex-shrink-0"
                    style={{ scrollSnapAlign: 'center' }}
                  >
                    <PackageCard
                      videoUrl={videoUrl}
                      title={pkg.title}
                      price={pkg.price}
                      subtitle={pkg.subtitle}
                      features={packageFeatures[pkg.tier]}
                      selected={isSelected}
                      onClick={() => setSelectedPackage(pkg.tier)}
                      mostPopular={pkg.tier === "video_card"}
                      testId={`card-package-${pkg.tier}`}
                      videoFit={pkg.tier === "video_card" ? "cover" : "contain"}
                      whiteBackground={pkg.tier === "video_card"}
                      icon={pkg.icon}
                    />
                  </motion.div>
                );
              })}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Button
                size="lg"
                onClick={handleContinue}
                className="bg-[#C9A36A] text-white shadow-lg"
                data-testid="button-continue-to-checkout"
              >
                Complete checkout
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
}

function PackageCard({
  videoUrl,
  title,
  price,
  subtitle,
  features,
  selected,
  onClick,
  mostPopular,
  testId,
  videoFit = "cover",
  whiteBackground = false,
  icon: Icon,
}: {
  videoUrl?: string;
  title: string;
  price: number;
  subtitle: string;
  features: string[];
  selected: boolean;
  onClick: () => void;
  mostPopular?: boolean;
  testId: string;
  videoFit?: "cover" | "contain";
  whiteBackground?: boolean;
  icon: typeof Video;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setVideoLoaded(false);
    setVideoError(false);
    setIsPlaying(false);
  }, [videoUrl]);

  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        videoRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const handleVideoLoad = () => {
    setVideoLoaded(true);
    setVideoError(false);
  };

  const handleVideoError = () => {
    setVideoError(true);
    setVideoLoaded(false);
  };

  return (
    <div
      onClick={onClick}
      className={`relative cursor-pointer rounded-3xl overflow-visible transition-all duration-300 w-[300px] md:w-[320px] ${
        selected
          ? "bg-white dark:bg-card shadow-2xl shadow-[#C9A36A]/30"
          : "bg-white/80 dark:bg-card/80 opacity-70"
      }`}
      style={{
        boxShadow: selected ? "0 25px 50px -12px rgba(201, 163, 106, 0.35)" : undefined
      }}
      data-testid={testId}
    >
      {mostPopular && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#C9A36A] to-[#D4B07A] text-white text-xs font-bold px-4 py-1.5 rounded-full z-10 flex items-center gap-1.5 shadow-lg">
          <Sparkles className="w-3.5 h-3.5" />
          Most Popular
        </div>
      )}

      {selected && (
        <div className="absolute -inset-[3px] rounded-3xl bg-gradient-to-b from-[#C9A36A] to-[#B8925D] -z-10" />
      )}

      <div className={`aspect-square rounded-t-3xl flex items-center justify-center overflow-hidden relative ${
        whiteBackground ? "bg-white" : "bg-gradient-to-b from-[#F7F3ED] to-[#EDE8E0] dark:from-muted/50 dark:to-muted/30"
      }`}>
        {videoUrl && !videoError ? (
          <>
            <video
              ref={videoRef}
              loop
              playsInline
              preload="auto"
              className={`w-full h-full ${videoFit === "contain" ? "object-contain" : "object-cover"}`}
              onEnded={() => setIsPlaying(false)}
              onLoadedData={handleVideoLoad}
              onError={handleVideoError}
              poster={videoUrl?.startsWith('/objects/') || videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${videoUrl}` : undefined}
            >
              <source src={videoUrl} type="video/mp4" />
            </video>
            {!videoLoaded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground bg-gradient-to-b from-[#F7F3ED] to-[#EDE8E0] dark:from-muted/50 dark:to-muted/30">
                <Loader2 className="w-8 h-8 animate-spin mb-3 text-[#C9A36A]" />
                <span className="text-sm">Loading video...</span>
              </div>
            )}
            <AnimatePresence>
              {videoLoaded && !isPlaying && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={handlePlayClick}
                  className="absolute inset-0 flex items-center justify-center bg-black/30 cursor-pointer"
                  data-testid={`${testId}-play-button`}
                >
                  <motion.div 
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    className="w-16 h-16 rounded-full bg-white flex items-center justify-center shadow-xl"
                  >
                    <Play className="w-7 h-7 text-[#C9A36A] ml-1" fill="currentColor" />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
            {isPlaying && (
              <div
                onClick={handlePlayClick}
                className="absolute inset-0 cursor-pointer"
              />
            )}
          </>
        ) : videoError ? (
          <div className="flex flex-col items-center justify-center text-muted-foreground p-4 text-center">
            <Video className="w-10 h-10 mb-3 text-[#C9A36A]" />
            <span className="text-sm font-medium">Preview unavailable</span>
            <span className="text-xs mt-1 opacity-70">Tap to select this package</span>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin mb-3 text-[#C9A36A]" />
            <span className="text-sm">Generating preview...</span>
          </div>
        )}
      </div>

      <div className="p-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              selected ? "bg-[#C9A36A]/20" : "bg-muted/50"
            }`}>
              <Icon className={`w-5 h-5 ${selected ? "text-[#C9A36A]" : "text-muted-foreground"}`} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0B0B0B] dark:text-foreground">
                {title}
              </h3>
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-2xl font-bold text-[#C9A36A]">${price}</span>
          </div>
        </div>

        <div className="border-t border-border/50 pt-4 mt-4">
          <ul className="space-y-2">
            {features.map((feature, index) => (
              <li key={index} className="flex items-center gap-2 text-sm">
                <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${
                  selected ? "bg-[#C9A36A]" : "bg-muted"
                }`}>
                  <Check className={`w-2.5 h-2.5 ${selected ? "text-white" : "text-muted-foreground"}`} />
                </div>
                <span className={selected ? "text-[#0B0B0B] dark:text-foreground" : "text-muted-foreground"}>
                  {feature}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {selected && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-4 pt-4 border-t border-[#C9A36A]/30"
          >
            <div className="flex items-center justify-center gap-2 text-[#C9A36A] font-semibold">
              <Check className="w-5 h-5" />
              Selected
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
