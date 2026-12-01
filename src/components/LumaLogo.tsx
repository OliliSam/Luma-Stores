interface LumaLogoProps {
  className?: string;
  showWordmark?: boolean;
}

export function LumaLogo({ className = '', showWordmark = true }: LumaLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="2"
          y="2"
          width="24"
          height="24"
          rx="6"
          stroke="#D4A373"
          strokeOpacity="0.45"
          strokeWidth="1.25"
          fill="#171310"
        />
        <path
          d="M6.5 7.5H11.5V20.5H6.5C5.94772 20.5 5.5 20.0523 5.5 19.5V8.5C5.5 7.94772 5.94772 7.5 6.5 7.5Z"
          fill="#F3ECE1"
        />
        <rect x="13" y="6" width="2" height="16" rx="1" fill="#E6BE7A" />
        <path
          d="M16.5 7.5H21.5C22.0523 7.5 22.5 7.94772 22.5 8.5V19.5C22.5 20.0523 22.0523 20.5 21.5 20.5H16.5V7.5Z"
          fill="#F3ECE1"
        />
      </svg>
      {showWordmark && (
        <span className="font-display inline-flex items-baseline gap-1 text-[16px] tracking-[-0.02em]">
          <span className="font-bold text-[#F3ECE1]">Luma</span>
          <span className="font-medium text-[#D4A373]">Stores</span>
        </span>
      )}
    </span>
  );
}
