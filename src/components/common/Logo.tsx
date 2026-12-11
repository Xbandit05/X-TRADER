import React from 'react';

interface LogoProps {
  compact?: boolean;
}

export const IccBanditMark: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0"
    aria-hidden="true"
  >
    {/* Terminal Icon Frame */}
    <rect
      x="2"
      y="2"
      width="44"
      height="44"
      rx="11"
      fill="#0B111E"
      stroke="#1E293B"
      strokeWidth="1.5"
    />
    <rect
      x="4"
      y="4"
      width="40"
      height="40"
      rx="9"
      stroke="#38BDF8"
      strokeOpacity="0.14"
      strokeWidth="1"
    />

    {/* Subtle Chart Grid & Momentum Arc */}
    <line x1="8" y1="34" x2="40" y2="34" stroke="#1E293B" strokeWidth="1" />
    <line x1="8" y1="24" x2="40" y2="24" stroke="#1E293B" strokeWidth="1" strokeDasharray="2 2" />
    <path
      d="M10 32L19.5 27L28.5 20L38 13"
      stroke="#38BDF8"
      strokeOpacity="0.35"
      strokeWidth="1.5"
      strokeLinecap="round"
    />

    {/* Candle 1: Bearish Sweep Candle (Crimson) */}
    <line x1="14" y1="18" x2="14" y2="37" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="11" y="22" width="6" height="10" rx="1.4" fill="#EF4444" />

    {/* Candle 2: Bullish Displacement Candle (Electric Cyan) */}
    <line x1="24" y1="13" x2="24" y2="33" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="21" y="17" width="6" height="11" rx="1.4" fill="#38BDF8" />

    {/* Candle 3: Bullish Expansion Candle (Emerald) */}
    <line x1="34" y1="9" x2="34" y2="27" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="31" y="12" width="6" height="11" rx="1.4" fill="#10B981" />
  </svg>
);

export const Logo: React.FC<LogoProps> = ({ compact = false }) => {
  if (compact) {
    return <IccBanditMark size={34} />;
  }

  return (
    <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
      <IccBanditMark size={34} />
      <div className="flex flex-col leading-none">
        <span className="text-[15px] font-extrabold tracking-tight text-slate-100">
          <span className="text-[#38BDF8]">ICC</span> BANDIT
        </span>
        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-slate-400 mt-1">
          Trading Journal
        </span>
      </div>
    </div>
  );
};
