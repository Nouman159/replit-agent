import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { Heart } from "lucide-react";

interface EnvelopeAnimationProps {
  recipientName: string;
  occasionType: string;
  onComplete: () => void;
}

export function EnvelopeAnimation({ recipientName, occasionType, onComplete }: EnvelopeAnimationProps) {
  const [phase, setPhase] = useState<"envelope" | "flip" | "open" | "card" | "done">("envelope");

  useEffect(() => {
    const timeline = [
      { delay: 400, phase: "flip" as const },
      { delay: 1000, phase: "open" as const },
      { delay: 1800, phase: "card" as const },
      { delay: 3000, phase: "done" as const },
    ];

    const timeouts = timeline.map(({ delay, phase }) =>
      setTimeout(() => setPhase(phase), delay)
    );

    return () => timeouts.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (phase === "done") {
      onComplete();
    }
  }, [phase, onComplete]);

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
            y: phase === "open" || phase === "card" || phase === "done" ? 120 : 0,
            scale: phase === "done" ? 0.8 : 1,
            opacity: phase === "done" ? 0 : 1,
          }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
        >
          <motion.div
            className="relative"
            initial={{ rotateY: 0 }}
            animate={{
              rotateY: phase === "flip" || phase === "open" || phase === "card" || phase === "done" ? 180 : 0,
            }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
            style={{ transformStyle: "preserve-3d" }}
          >
            <div 
              className="w-[280px] h-[200px] sm:w-[340px] sm:h-[240px] relative"
              style={{ backfaceVisibility: "hidden" }}
            >
              <div className="absolute inset-0 bg-[#F5F0E8] rounded-lg shadow-xl border border-[#D4C4A8]">
                <div className="absolute top-4 right-4 w-12 h-10 bg-[#E8DFD3] rounded border border-[#08AAF4]/30 flex items-center justify-center">
                  <div className="text-[8px] text-[#08AAF4] font-bold">STAMP</div>
                </div>
                <div className="absolute bottom-4 left-4 text-[#B8A080] font-light tracking-widest text-sm">
                  AIR MAIL
                </div>
                <div className="absolute bottom-4 right-4 flex items-center gap-1">
                  <div className="w-8 h-5 bg-[#08AAF4] rounded-full flex items-center justify-center">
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
                    rotateX: phase === "open" || phase === "card" || phase === "done" ? -180 : 0,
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
                      stroke="#08AAF4"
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
          className="absolute top-1/2 left-1/2 -translate-x-1/2"
          initial={{ y: 80, opacity: 0 }}
          animate={{
            y: phase === "card" || phase === "done" ? -140 : 80,
            opacity: phase === "card" || phase === "done" ? 1 : 0,
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <motion.div
            className="w-[260px] sm:w-[300px] bg-white rounded-xl shadow-2xl p-6 text-center"
            initial={{ scale: 0.9 }}
            animate={{
              scale: phase === "done" ? 1.1 : 1,
            }}
            transition={{ duration: 0.4 }}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#08AAF4]/10 flex items-center justify-center">
              <Heart className="w-8 h-8 text-[#08AAF4] fill-[#08AAF4]" />
            </div>
            <p className="text-sm text-[#8B7355] mb-1">A special gift for</p>
            <h2 className="text-2xl font-serif font-bold text-[#0B0B0B] mb-2">
              {recipientName}
            </h2>
            <p className="text-sm text-[#08AAF4] font-medium">
              {occasionType}
            </p>
          </motion.div>
        </motion.div>
      </div>

      <button
        onClick={onComplete}
        className="absolute bottom-8 text-sm text-[#8B7355]/60 hover:text-[#8B7355] transition-colors"
        data-testid="button-skip-animation"
      >
        Skip
      </button>
    </div>
  );
}
