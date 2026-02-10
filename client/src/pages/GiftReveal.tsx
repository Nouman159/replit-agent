import { useParams } from "wouter";
import { copyToClipboard } from "@/lib/clipboard";
import { useQuery } from "@tanstack/react-query";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, Download, Share2, Play, Pause, Volume2, VolumeX, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EnvelopeAnimation } from "@/components/EnvelopeAnimation";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

interface GiftData {
  recipientName: string;
  occasionType: string;
  compiledVideoUrl: string | null;
  ownerName: string;
}

export default function GiftReveal() {
  const { token } = useParams<{ token: string }>();
  const [showAnimation, setShowAnimation] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  const { data: giftData, isLoading, error } = useQuery<GiftData>({
    queryKey: ["/api/gift", token],
    queryFn: async () => {
      const response = await fetch(`/api/gift/${token}`);
      if (!response.ok) throw new Error("Gift not found");
      return response.json();
    },
    enabled: !!token,
  });

  const handleAnimationComplete = () => {
    setShowAnimation(false);
  };

  useEffect(() => {
    if (!showAnimation && videoRef.current && giftData?.compiledVideoUrl) {
      setTimeout(() => {
        videoRef.current?.play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }, 500);
    }
  }, [showAnimation, giftData?.compiledVideoUrl]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleDownload = async () => {
    if (!giftData?.compiledVideoUrl) return;
    
    try {
      const response = await fetch(giftData.compiledVideoUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `video-gift-for-${giftData.recipientName.replace(/\s+/g, '-').toLowerCase()}.mp4`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast({
        title: "Download started!",
        description: "Your video gift is being downloaded.",
      });
    } catch (err) {
      toast({
        title: "Download failed",
        description: "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `A special video gift for ${giftData?.recipientName}`,
          text: `Someone made a heartfelt video gift for ${giftData?.recipientName}!`,
          url: shareUrl,
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          await copyToClipboard(shareUrl);
          toast({ title: "Link copied!" });
        }
      }
    } else {
      await copyToClipboard(shareUrl);
      toast({ title: "Link copied!" });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  if (error || !giftData) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex flex-col items-center justify-center p-4">
        <Heart className="w-12 h-12 mb-4 text-muted-foreground" />
        <h2 className="text-xl font-semibold mb-2 text-center">Gift Not Found</h2>
        <p className="text-muted-foreground text-center mb-6">This gift link may be invalid or the video hasn't been compiled yet.</p>
        <Link href="/">
          <Button variant="outline" data-testid="button-go-home">
            Go to Homepage
          </Button>
        </Link>
      </div>
    );
  }

  if (!giftData.compiledVideoUrl) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex flex-col items-center justify-center p-4">
        <Heart className="w-12 h-12 mb-4 text-[#C9A36A]" />
        <h2 className="text-xl font-semibold mb-2 text-center">Gift is Being Prepared</h2>
        <p className="text-muted-foreground text-center mb-6">
          The video for {giftData.recipientName} is still being compiled. Check back soon!
        </p>
        <Link href="/">
          <Button variant="outline" data-testid="button-go-home">
            Go to Homepage
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <>
      <AnimatePresence>
        {showAnimation && (
          <EnvelopeAnimation
            recipientName={giftData.recipientName}
            occasionType={giftData.occasionType}
            onComplete={handleAnimationComplete}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!showAnimation && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex flex-col"
          >
            <header className="fixed top-0 left-0 right-0 z-50 bg-[#F7F3ED]/95 dark:bg-[#0B0B0B]/95 backdrop-blur-md border-b border-[#0B0B0B]/5 dark:border-[#F7F3ED]/5">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
                <Link href="/">
                  <div className="flex items-center gap-2 cursor-pointer">
                    <div className="w-8 h-8 rounded-full bg-[#C9A36A] flex items-center justify-center">
                      <Heart className="w-4 h-4 text-white fill-white" />
                    </div>
                    <span className="text-xl font-semibold tracking-tight text-[#0B0B0B] dark:text-[#F7F3ED]">
                      103Legacy
                    </span>
                  </div>
                </Link>
              </div>
            </header>

            <main className="flex-1 flex flex-col items-center justify-center px-4 pt-24 pb-12">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-center mb-6"
              >
                <p className="text-sm text-[#8B7355] mb-1">A special gift for</p>
                <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">
                  {giftData.recipientName}
                </h1>
                <p className="text-[#C9A36A] font-medium mt-1">{giftData.occasionType}</p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
                className="w-full max-w-md"
              >
                <div className="relative rounded-2xl overflow-hidden bg-black shadow-2xl aspect-[9/16] max-h-[80vh]">
                  <video
                    ref={videoRef}
                    className="w-full h-full object-contain"
                    playsInline
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => setIsPlaying(false)}
                    data-testid="video-gift-player"
                    poster={giftData.compiledVideoUrl?.startsWith('/objects/') || giftData.compiledVideoUrl?.startsWith('/public-objects/') ? `/api/video-poster${giftData.compiledVideoUrl}` : undefined}
                  >
                    <source src={giftData.compiledVideoUrl} type="video/mp4" />
                  </video>
                  
                  <div 
                    className="absolute inset-0 flex items-center justify-center cursor-pointer"
                    onClick={togglePlay}
                  >
                    {!isPlaying && (
                      <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center"
                      >
                        <Play className="w-10 h-10 text-white fill-white ml-1" />
                      </motion.div>
                    )}
                  </div>

                  <div className="absolute bottom-4 right-4 flex gap-2">
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleMute(); }}
                      className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/70 transition-colors"
                      data-testid="button-toggle-mute"
                    >
                      {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                  className="flex gap-3 justify-center mt-6"
                >
                  <Button
                    onClick={handleDownload}
                    className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                    data-testid="button-download-gift"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </Button>
                  <Button
                    onClick={handleShare}
                    variant="outline"
                    className="border-[#C9A36A] text-[#C9A36A] hover:bg-[#C9A36A]/10"
                    data-testid="button-share-gift"
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    Share
                  </Button>
                </motion.div>

                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.7 }}
                  className="text-center text-sm text-muted-foreground mt-8"
                >
                  Made with love by {giftData.ownerName}
                </motion.p>
              </motion.div>
            </main>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
