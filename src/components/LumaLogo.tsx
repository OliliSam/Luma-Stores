interface LumaLogoProps {
  className?: string;
  showWordmark?: boolean;
  showDescriptor?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: { icon: 28, title: 'text-[16px]', gap: 'gap-2.5' },
  md: { icon: 38, title: 'text-[19px] sm:text-[21px]', gap: 'gap-3' },
  lg: { icon: 46, title: 'text-[22px] sm:text-[24px]', gap: 'gap-3.5' },
} as const;

export function LumaLogo({
  className = '',
  showWordmark = true,
  showDescriptor = false,
  size = 'md',
}: LumaLogoProps) {
  const cfg = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center select-none ${cfg.gap} ${className}`}>
      <svg
        width={cfg.icon}
        height={cfg.icon}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_4px_12px_rgba(230,190,122,0.18)]"
      >
        <defs>
          <linearGradient id="luma-logo-filament" x1="18" y1="7" x2="18" y2="29" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F3ECE1" />
            <stop offset="50%" stopColor="#E6BE7A" />
            <stop offset="100%" stopColor="#C87941" />
          </linearGradient>
        </defs>
        <rect
          x="2"
          y="2"
          width="32"
          height="32"
          rx="8"
          stroke="#D4A373"
          strokeOpacity="0.58"
          strokeWidth="1.4"
          fill="#171310"
        />
        <rect
          x="4.5"
          y="4.5"
          width="27"
          height="27"
          rx="6"
          stroke="#F3ECE1"
          strokeOpacity="0.1"
          strokeWidth="0.75"
        />
        <path
          d="M8.5 10H14.5V26H8.5C7.67157 26 7 25.3284 7 24.5V11.5C7 10.6716 7.67157 10 8.5 10Z"
          fill="#F3ECE1"
        />
        <rect x="16.5" y="7.5" width="3" height="21" rx="1.5" fill="url(#luma-logo-filament)" />
        <path
          d="M21.5 10H27.5C28.3284 10 29 10.6716 29 11.5V24.5C29 25.3284 28.3284 26 27.5 26H21.5V10Z"
          fill="#F3ECE1"
        />
        <circle cx="8.5" cy="7.5" r="0.9" fill="#E6BE7A" fillOpacity="0.8" />
        <circle cx="27.5" cy="7.5" r="0.9" fill="#E6BE7A" fillOpacity="0.8" />
      </svg>

      {showWordmark && (
        <span className="inline-flex flex-col leading-none">
          <span className={`font-display inline-flex items-baseline gap-1.5 tracking-[-0.025em] ${cfg.title}`}>
            <span className="font-bold text-[#F3ECE1]">Luma</span>
            <span className="font-medium text-[#D4A373]">Stores</span>
          </span>
          {showDescriptor && (
            <span className="mt-1 text-[9.5px] font-medium tracking-[0.08em] text-[#B8AA99] uppercase sm:text-[10.5px]">
              <span className="hidden sm:inline">Factory-Sealed Appliances &amp; Hybrid Solar • Lagos &amp; Abuja</span>
              <span className="inline sm:hidden">Appliances &amp; Solar • Lagos &amp; Abuja</span>
            </span>
          )}
        </span>
      )}
    </span>
  );
}
