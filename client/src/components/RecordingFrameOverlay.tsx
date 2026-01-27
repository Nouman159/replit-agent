import { useId } from "react";

interface RecordingFrameOverlayProps {
  className?: string;
}

export function RecordingFrameOverlay({ className = "" }: RecordingFrameOverlayProps) {
  const maskId = useId().replace(/:/g, '-');
  
  return (
    <div className={`absolute inset-0 pointer-events-none flex items-center justify-center ${className}`}>
      {/* Dark overlay with transparent center cutout */}
      <div className="absolute inset-0">
        <svg className="w-full h-full" preserveAspectRatio="none">
          <defs>
            <mask id={`frameMask-${maskId}`}>
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              <rect 
                x="12%" 
                y="22%" 
                width="76%" 
                height="45%" 
                rx="12" 
                ry="12" 
                fill="black" 
              />
            </mask>
          </defs>
          <rect 
            x="0" 
            y="0" 
            width="100%" 
            height="100%" 
            fill="rgba(0,0,0,0.15)" 
            mask={`url(#frameMask-${maskId})`} 
          />
        </svg>
      </div>
      
      {/* Corner brackets positioned to match the cutout */}
      <div 
        className="absolute"
        style={{
          left: '12%',
          right: '12%',
          top: '22%',
          height: '45%'
        }}
      >
        {/* Top-left corner */}
        <div className="absolute top-0 left-0 w-10 h-10 sm:w-14 sm:h-14">
          <svg className="w-full h-full" viewBox="0 0 40 40" fill="none">
            <path 
              d="M2 36 L2 6 Q2 2 6 2 L36 2" 
              stroke="white" 
              strokeWidth="3" 
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </div>
        
        {/* Top-right corner */}
        <div className="absolute top-0 right-0 w-10 h-10 sm:w-14 sm:h-14">
          <svg className="w-full h-full" viewBox="0 0 40 40" fill="none">
            <path 
              d="M4 2 L34 2 Q38 2 38 6 L38 36" 
              stroke="white" 
              strokeWidth="3" 
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </div>
        
        {/* Bottom-left corner */}
        <div className="absolute bottom-0 left-0 w-10 h-10 sm:w-14 sm:h-14">
          <svg className="w-full h-full" viewBox="0 0 40 40" fill="none">
            <path 
              d="M2 4 L2 34 Q2 38 6 38 L36 38" 
              stroke="white" 
              strokeWidth="3" 
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </div>
        
        {/* Bottom-right corner */}
        <div className="absolute bottom-0 right-0 w-10 h-10 sm:w-14 sm:h-14">
          <svg className="w-full h-full" viewBox="0 0 40 40" fill="none">
            <path 
              d="M4 38 L34 38 Q38 38 38 34 L38 4" 
              stroke="white" 
              strokeWidth="3" 
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
