import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gift, Sparkles } from "lucide-react";

interface ConfettiPiece {
  id: number;
  x: number;
  delay: number;
  duration: number;
  color: string;
  size: number;
  rotation: number;
}

interface GiftWrapAnimationProps {
  isReady: boolean;
  onUnwrap: () => void;
  children: React.ReactNode;
  recipientName?: string;
  compiledVideoUrl?: string | null;
}

const CONFETTI_COLORS = [
  "#08AAF4", // champagne gold
  "#E8D5B7", // light gold
  "#FFD700", // gold
  "#FFA500", // orange gold
  "#F7F3ED", // warm ivory
  "#FF69B4", // pink (for celebration)
];

function generateConfetti(count: number): ConfettiPiece[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    delay: Math.random() * 0.5,
    duration: 2 + Math.random() * 2,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    size: 6 + Math.random() * 8,
    rotation: Math.random() * 360,
  }));
}

export function GiftWrapAnimation({ 
  isReady, 
  onUnwrap, 
  children,
  recipientName = "them",
  compiledVideoUrl
}: GiftWrapAnimationProps) {
  const [isUnwrapped, setIsUnwrapped] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [confetti, setConfetti] = useState(() => generateConfetti(50));
  
  // Reset unwrapped state when a new compilation is ready
  useEffect(() => {
    if (compiledVideoUrl) {
      setIsUnwrapped(false);
      setConfetti(generateConfetti(50));
    }
  }, [compiledVideoUrl]);

  const handleUnwrap = () => {
    setShowConfetti(true);
    setTimeout(() => {
      setIsUnwrapped(true);
      onUnwrap();
    }, 600);
    setTimeout(() => {
      setShowConfetti(false);
    }, 3000);
  };

  const showOverlay = isReady && !isUnwrapped;

  return (
    <div className="relative">
      {children}
      
      <AnimatePresence>
        {showOverlay && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ 
              opacity: 0,
              scale: 1.1,
            }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="absolute inset-0 cursor-pointer overflow-hidden rounded-xl"
            onClick={handleUnwrap}
            data-testid="gift-wrap-overlay"
          >
            {/* Wrapping paper background */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#08AAF4] via-[#D4AF7A] to-[#B8956A]">
              {/* Decorative pattern */}
              <div 
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage: `repeating-linear-gradient(
                    45deg,
                    transparent,
                    transparent 10px,
                    rgba(255,255,255,0.1) 10px,
                    rgba(255,255,255,0.1) 20px
                  )`,
                }}
              />
              
              {/* Shimmer effect */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                animate={{
                  x: ["-100%", "100%"],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  repeatDelay: 1,
                  ease: "easeInOut",
                }}
              />
            </div>

            {/* Horizontal ribbon */}
            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-8 bg-[#8B0000] shadow-lg">
              <div className="absolute inset-0 bg-gradient-to-b from-[#B22222] via-[#8B0000] to-[#660000]" />
              <div className="absolute inset-x-0 top-1 h-1 bg-white/20" />
            </div>

            {/* Vertical ribbon */}
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-8 bg-[#8B0000] shadow-lg">
              <div className="absolute inset-0 bg-gradient-to-r from-[#B22222] via-[#8B0000] to-[#660000]" />
              <div className="absolute inset-y-0 left-1 w-1 bg-white/20" />
            </div>

            {/* Bow center */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
              {/* Bow loops */}
              <motion.div
                className="relative"
                animate={{ 
                  scale: [1, 1.05, 1],
                  rotate: [0, 2, -2, 0],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                {/* Left loop */}
                <div className="absolute -left-10 -top-3 w-12 h-8 bg-[#8B0000] rounded-full transform -rotate-45 shadow-lg">
                  <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#B22222] to-[#660000]" />
                </div>
                {/* Right loop */}
                <div className="absolute -right-10 -top-3 w-12 h-8 bg-[#8B0000] rounded-full transform rotate-45 shadow-lg">
                  <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#B22222] to-[#660000]" />
                </div>
                {/* Center knot */}
                <div className="relative w-8 h-8 bg-[#8B0000] rounded-full shadow-xl z-10">
                  <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#B22222] via-[#8B0000] to-[#660000]" />
                  <div className="absolute inset-1 rounded-full bg-gradient-to-br from-white/20 to-transparent" />
                </div>
                {/* Ribbon tails */}
                <div className="absolute top-6 left-1/2 -translate-x-1/2 flex gap-1">
                  <div className="w-3 h-12 bg-gradient-to-b from-[#8B0000] to-[#660000] transform -rotate-12 rounded-b-full" />
                  <div className="w-3 h-14 bg-gradient-to-b from-[#8B0000] to-[#660000] transform rotate-12 rounded-b-full" />
                </div>
              </motion.div>
            </div>

            {/* Tap to unwrap overlay */}
            <motion.div 
              className="absolute inset-0 flex flex-col items-center justify-end pb-8 bg-gradient-to-t from-black/40 to-transparent"
              animate={{ opacity: [0.7, 1, 0.7] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <div className="flex items-center gap-2 text-white font-medium text-lg drop-shadow-lg">
                <Gift className="w-5 h-5" />
                <span>Tap to unwrap {recipientName}'s gift!</span>
                <Sparkles className="w-5 h-5" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confetti explosion */}
      <AnimatePresence>
        {showConfetti && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-50">
            {confetti.map((piece) => (
              <motion.div
                key={piece.id}
                className="absolute"
                style={{
                  left: `${piece.x}%`,
                  top: "50%",
                  width: piece.size,
                  height: piece.size,
                  backgroundColor: piece.color,
                  borderRadius: Math.random() > 0.5 ? "50%" : "2px",
                }}
                initial={{ 
                  y: 0, 
                  opacity: 1,
                  rotate: 0,
                  scale: 0,
                }}
                animate={{ 
                  y: [-100, 400],
                  x: [0, (Math.random() - 0.5) * 200],
                  opacity: [1, 1, 0],
                  rotate: piece.rotation + 720,
                  scale: [0, 1, 1, 0.5],
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: piece.duration,
                  delay: piece.delay,
                  ease: "easeOut",
                }}
              />
            ))}
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
