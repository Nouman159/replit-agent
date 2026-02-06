import { motion } from "framer-motion";
import { useState, useEffect, useRef } from "react";
import { Heart, Play } from "lucide-react";

interface EnvelopeAnimationProps {
  recipientName: string;
  occasionType: string;
  coverPhotoUrl?: string;
  compiledVideoUrl?: string;
  onComplete: () => void;
}

export function EnvelopeAnimation({ recipientName, occasionType, coverPhotoUrl, compiledVideoUrl, onComplete }: EnvelopeAnimationProps) {
  const [phase, setPhase] = useState<"envelope" | "flip" | "open" | "card" | "video" | "done">("envelope");
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const timeline = [
      { delay: 400, phase: "flip" as const },
      { delay: 1000, phase: "open" as const },
      { delay: 1800, phase: "card" as const },
    ];

    const timeouts = timeline.map(({ delay, phase }) =>
      setTimeout(() => setPhase(phase), delay)
    );

    return () => timeouts.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (phase === "card") {
      if (compiledVideoUrl) {
        const timer = setTimeout(() => {
          setPhase("video");
        }, 1200);
        return () => clearTimeout(timer);
      } else {
        const timer = setTimeout(() => {
          setPhase("done");
          onComplete();
        }, 2500);
        return () => clearTimeout(timer);
      }
    }
  }, [phase, compiledVideoUrl, onComplete]);

  useEffect(() => {
    if (phase === "video" && videoRef.current && compiledVideoUrl) {
      videoRef.current.play()
        .then(() => {
          videoRef.current!.onended = () => {
            setPhase("done");
            onComplete();
          };
        })
        .catch(() => {
          setTimeout(() => {
            setPhase("done");
            onComplete();
          }, 1000);
        });
    }
  }, [phase, compiledVideoUrl, onComplete]);

  const isCardOut = phase === "card" || phase === "video" || phase === "done";
  const isVideoPhase = phase === "video" || phase === "done";

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      style={{
        background: "linear-gradient(135deg, #F7F3ED 0%, #E8DFD3 50%, #F7F3ED 100%)"
      }}
    >
      <div className="relative" style={{ perspective: "1000px" }}>
        <motion.div
          className="relative"
          initial={{ y: 0 }}
          animate={{
            y: isCardOut ? 120 : 0,
          }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
        >
          <motion.div
            className="relative"
            initial={{ rotateY: 0 }}
            animate={{
              rotateY: phase !== "envelope" ? 180 : 0,
            }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
            style={{ transformStyle: "preserve-3d" }}
          >
            <div 
              className="w-[280px] h-[200px] sm:w-[340px] sm:h-[240px] relative"
              style={{ backfaceVisibility: "hidden" }}
            >
              <div className="absolute inset-0 bg-[#F5F0E8] rounded-lg shadow-xl border border-[#D4C4A8]">
                <div className="absolute top-4 right-4 w-12 h-10 bg-[#E8DFD3] rounded border border-[#C9A36A]/30 flex items-center justify-center">
                  <div className="text-[8px] text-[#C9A36A] font-bold">STAMP</div>
                </div>
                <div className="absolute bottom-4 left-4 text-[#B8A080] font-light tracking-widest text-sm">
                  AIR MAIL
                </div>
                <div className="absolute bottom-4 right-4 flex items-center gap-1">
                  <div className="w-8 h-5 bg-[#C9A36A] rounded-full flex items-center justify-center">
                    <Heart className="w-3 h-3 text-white fill-white" />
                  </div>
                </div>
              </div>
            </div>

            <div 
              className="w-[280px] h-[200px] sm:w-[340px] sm:h-[240px] absolute top-0 left-0"
              style={{ 
                backfaceVisibility: "hidden",
                transform: "rotateY(180deg)"
              }}
            >
              <div className="absolute inset-0 bg-[#F5F0E8] rounded-lg shadow-xl border border-[#D4C4A8] overflow-hidden">
                <motion.div
                  className="absolute top-0 left-0 right-0 origin-top"
                  initial={{ rotateX: 0 }}
                  animate={{
                    rotateX: phase === "open" || isCardOut ? -180 : 0,
                  }}
                  transition={{ duration: 0.5, ease: "easeOut", delay: 0.2 }}
                  style={{ transformStyle: "preserve-3d" }}
                >
                  <svg 
                    viewBox="0 0 340 120" 
                    className="w-full"
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    <path 
                      d="M0,0 L170,100 L340,0 L340,120 L0,120 Z" 
                      fill="#EDE6DA"
                      stroke="#D4C4A8"
                      strokeWidth="1"
                    />
                    <path 
                      d="M0,0 L170,100 L340,0" 
                      fill="none"
                      stroke="#C9A36A"
                      strokeWidth="0.5"
                      opacity="0.3"
                    />
                  </svg>
                  <svg 
                    viewBox="0 0 340 120" 
                    className="w-full absolute top-0 left-0"
                    style={{ 
                      backfaceVisibility: "hidden",
                      transform: "rotateX(180deg)"
                    }}
                  >
                    <path 
                      d="M0,120 L170,20 L340,120 L0,120 Z" 
                      fill="#F5F0E8"
                      stroke="#D4C4A8"
                      strokeWidth="1"
                    />
                  </svg>
                </motion.div>
                <div 
                  className="absolute bottom-0 left-0 right-0 h-[60%] bg-[#F5F0E8]"
                  style={{
                    clipPath: "polygon(0 40%, 50% 0, 100% 40%, 100% 100%, 0 100%)"
                  }}
                />
              </div>
            </div>
          </motion.div>
        </motion.div>

        <motion.div
          className="absolute top-1/2 left-1/2"
          initial={{ y: 80, x: "-50%", opacity: 0 }}
          animate={{
            y: isCardOut ? -200 : 80,
            x: "-50%",
            opacity: isCardOut ? 1 : 0,
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          style={{ zIndex: 10 }}
        >
          <div
            className="rounded-xl shadow-2xl overflow-hidden bg-white"
            style={{ width: 280 }}
          >
            <div className="p-4 text-center bg-white">
              <p className="text-xs text-[#8B7355] mb-0.5">A special gift for</p>
              <h2 className="text-lg font-serif font-bold text-[#0B0B0B] leading-tight">
                {recipientName}
              </h2>
              <p className="text-xs text-[#C9A36A] font-medium mt-0.5">
                {occasionType}
              </p>
            </div>

            <div className="relative aspect-[4/3]">
              {coverPhotoUrl ? (
                <>
                  <motion.div
                    className="absolute inset-0"
                    animate={{ opacity: isVideoPhase ? 0 : 1 }}
                    transition={{ duration: 0.8 }}
                  >
                    <img
                      src={coverPhotoUrl}
                      alt={`Gift for ${recipientName}`}
                      className="w-full h-full object-cover"
                    />
                  </motion.div>
                  {compiledVideoUrl && (
                    <motion.div
                      className="absolute inset-0"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: isVideoPhase ? 1 : 0 }}
                      transition={{ duration: 0.8 }}
                    >
                      <video
                        ref={videoRef}
                        src={compiledVideoUrl}
                        className="w-full h-full object-cover"
                        playsInline
                        preload="auto"
                        data-testid="video-envelope-preview"
                      />
                    </motion.div>
                  )}
                  {isCardOut && !isVideoPhase && compiledVideoUrl && (
                    <motion.div
                      className="absolute inset-0 flex items-center justify-center"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.3 }}
                    >
                      <div className="w-12 h-12 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center">
                        <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                      </div>
                    </motion.div>
                  )}
                </>
              ) : (
                <>
                  <motion.div
                    className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#F5F0E8] to-[#E8DFD3]"
                    animate={{ opacity: isVideoPhase ? 0 : 1 }}
                    transition={{ duration: 0.8 }}
                  >
                    <div className="text-center">
                      <Heart className="w-10 h-10 text-[#C9A36A] fill-[#C9A36A] mx-auto" />
                    </div>
                  </motion.div>
                  {compiledVideoUrl && (
                    <motion.div
                      className="absolute inset-0"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: isVideoPhase ? 1 : 0 }}
                      transition={{ duration: 0.8 }}
                    >
                      <video
                        ref={videoRef}
                        src={compiledVideoUrl}
                        className="w-full h-full object-cover"
                        playsInline
                        preload="auto"
                        data-testid="video-envelope-preview-fallback"
                      />
                    </motion.div>
                  )}
                </>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      <button
        onClick={() => {
          setPhase("done");
          onComplete();
        }}
        className="absolute bottom-8 text-sm text-[#8B7355]/60 hover:text-[#8B7355] transition-colors z-[200]"
        data-testid="button-skip-animation"
      >
        Skip
      </button>
    </div>
  );
}
