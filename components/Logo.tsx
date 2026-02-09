
import React from 'react';

interface Props {
  className?: string;
  size?: number;
  showText?: boolean;
}

const Logo: React.FC<Props> = ({ className = "", size = 40, showText = false }) => {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 100 100" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-md"
      >
        {/* Layered Folders/Book from the provided image */}
        {/* Back layer */}
        <path d="M25 35L50 25V75L25 85V35Z" fill="#1E40AF" opacity="0.3" />
        {/* Middle layer */}
        <path d="M35 30L60 20V70L35 80V30Z" fill="#1E40AF" opacity="0.6" />
        {/* Front layer */}
        <path d="M45 25L70 15V65L45 75V25Z" fill="#1E40AF" />
        
        {/* White pages effect */}
        <path d="M48 27L67 19V63L48 71V27Z" fill="white" fillOpacity="0.2" />

        {/* Green Bar Chart (Growth) - Positioned as in the image */}
        <rect x="52" y="45" width="6" height="12" rx="1" fill="#10B981" />
        <rect x="62" y="35" width="6" height="22" rx="1" fill="#10B981" />
        <rect x="72" y="25" width="6" height="32" rx="1" fill="#059669" />
        
        {/* Bottom Curve Accent */}
        <path 
          d="M25 85C45 85 60 75 85 75" 
          stroke="#1E40AF" 
          strokeWidth="3" 
          strokeLinecap="round"
          opacity="0.5"
        />
      </svg>
      {showText && (
        <div className="flex flex-col -space-y-1">
          <span className="text-xl font-black text-slate-800 tracking-tighter uppercase">Accounting</span>
          <span className="text-[7px] font-black text-blue-600 uppercase tracking-[0.3em] ml-0.5">CREATIVE IDEA</span>
        </div>
      )}
    </div>
  );
};

export default Logo;
