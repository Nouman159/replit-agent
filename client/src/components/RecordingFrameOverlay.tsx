import { useId } from "react";

interface RecordingFrameOverlayProps {
  className?: string;
}

export function RecordingFrameOverlay({ className = "" }: RecordingFrameOverlayProps) {
  const maskId = useId().replace(/:/g, '-');
  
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
              x="6" 
              y="35" 
              width="88" 
              height="107" 
              rx="4" 
              ry="4" 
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
      </svg>
      
      <div 
        className="absolute inset-x-0 flex justify-center"
        style={{ 
          top: '19.7%',
          height: '60%'
        }}
      >
        <div 
          className="relative h-full"
          style={{ width: '88%' }}
        >
          <svg 
            className="absolute top-0 left-0 w-6 h-6 sm:w-8 sm:h-8" 
            viewBox="0 0 24 24" 
            fill="none"
          >
            <path 
              d="M4 8 L4 4 L8 4" 
              stroke="white" 
              strokeWidth="2.5" 
              strokeLinecap="round" 
              strokeLinejoin="round"
            />
          </svg>
          
          <svg 
            className="absolute top-0 right-0 w-6 h-6 sm:w-8 sm:h-8" 
            viewBox="0 0 24 24" 
            fill="none"
          >
            <path 
              d="M20 8 L20 4 L16 4" 
              stroke="white" 
              strokeWidth="2.5" 
              strokeLinecap="round" 
              strokeLinejoin="round"
            />
          </svg>
          
          <svg 
            className="absolute bottom-0 left-0 w-6 h-6 sm:w-8 sm:h-8" 
            viewBox="0 0 24 24" 
            fill="none"
          >
            <path 
              d="M4 16 L4 20 L8 20" 
              stroke="white" 
              strokeWidth="2.5" 
              strokeLinecap="round" 
              strokeLinejoin="round"
            />
          </svg>
          
          <svg 
            className="absolute bottom-0 right-0 w-6 h-6 sm:w-8 sm:h-8" 
            viewBox="0 0 24 24" 
            fill="none"
          >
            <path 
              d="M20 16 L20 20 L16 20" 
              stroke="white" 
              strokeWidth="2.5" 
              strokeLinecap="round" 
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
