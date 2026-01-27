import { useId } from "react";

interface RecordingFrameOverlayProps {
  className?: string;
}

export function RecordingFrameOverlay({ className = "" }: RecordingFrameOverlayProps) {
  const maskId = useId().replace(/:/g, '-');
  
  const frameLeft = 6;
  const frameTop = 20;
  const frameWidth = 88;
  const frameHeight = 60;
  const cornerLength = 12;
  const cornerRadius = 2;
  
  return (
    <div className={`absolute inset-0 pointer-events-none ${className}`}>
      <svg 
        className="w-full h-full" 
        viewBox="0 0 100 177.78" 
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <mask id={`frameMask-${maskId}`}>
            <rect x="0" y="0" width="100" height="177.78" fill="white" />
            <rect 
              x={frameLeft} 
              y={frameTop} 
              width={frameWidth} 
              height={frameHeight} 
              rx={cornerRadius} 
              ry={cornerRadius} 
              fill="black" 
            />
          </mask>
        </defs>
        <rect 
          x="0" 
          y="0" 
          width="100" 
          height="177.78" 
          fill="rgba(0,0,0,0.15)" 
          mask={`url(#frameMask-${maskId})`} 
        />
        
        {/* Top-left corner */}
        <path 
          d={`M ${frameLeft} ${frameTop + cornerLength} L ${frameLeft} ${frameTop + cornerRadius} Q ${frameLeft} ${frameTop} ${frameLeft + cornerRadius} ${frameTop} L ${frameLeft + cornerLength} ${frameTop}`}
          stroke="white" 
          strokeWidth="0.8" 
          fill="none"
          strokeLinecap="round"
        />
        
        {/* Top-right corner */}
        <path 
          d={`M ${frameLeft + frameWidth - cornerLength} ${frameTop} L ${frameLeft + frameWidth - cornerRadius} ${frameTop} Q ${frameLeft + frameWidth} ${frameTop} ${frameLeft + frameWidth} ${frameTop + cornerRadius} L ${frameLeft + frameWidth} ${frameTop + cornerLength}`}
          stroke="white" 
          strokeWidth="0.8" 
          fill="none"
          strokeLinecap="round"
        />
        
        {/* Bottom-left corner */}
        <path 
          d={`M ${frameLeft} ${frameTop + frameHeight - cornerLength} L ${frameLeft} ${frameTop + frameHeight - cornerRadius} Q ${frameLeft} ${frameTop + frameHeight} ${frameLeft + cornerRadius} ${frameTop + frameHeight} L ${frameLeft + cornerLength} ${frameTop + frameHeight}`}
          stroke="white" 
          strokeWidth="0.8" 
          fill="none"
          strokeLinecap="round"
        />
        
        {/* Bottom-right corner */}
        <path 
          d={`M ${frameLeft + frameWidth - cornerLength} ${frameTop + frameHeight} L ${frameLeft + frameWidth - cornerRadius} ${frameTop + frameHeight} Q ${frameLeft + frameWidth} ${frameTop + frameHeight} ${frameLeft + frameWidth} ${frameTop + frameHeight - cornerRadius} L ${frameLeft + frameWidth} ${frameTop + frameHeight - cornerLength}`}
          stroke="white" 
          strokeWidth="0.8" 
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
