export default function LiveQuizBadge() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto mb-3.5 flex h-20 w-20 items-center justify-center rounded-[24px] border-2 border-[#c6b5aa] bg-gradient-to-b from-[#e4eef5] to-[#d6e2ec] shadow-[inset_0_2px_0_rgba(255,255,255,0.65)]"
    >
      <svg viewBox="0 0 96 96" className="h-[68px] w-[68px]" fill="none">
        {/* Soft calming aura behind the paper plane */}
        <circle
          cx="49"
          cy="47"
          r="23"
          fill="#eed7a6"
          className="live-badge-aura"
        />

        {/* Subtle dotted flight path */}
        <path
          d="M21 63c7-5 12-7 18-8"
          stroke="#7da6c2"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="3.5 5"
          opacity="0.75"
        />

        {/* Paper airplane */}
        <g className="live-badge-plane">
          {/* Soft shadow under plane */}
          <ellipse cx="48" cy="68" rx="14" ry="3.2" fill="#b7c9d8" opacity="0.7" />

          {/* Main upper cream wing */}
          <path
            d="M23 45.5L73 25L57 62L44 50.5L23 45.5Z"
            fill="#fdf9f4"
            stroke="#5c3b36"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Warm gold inner fold */}
          <path
            d="M73 25L44 50.5L47.5 61L53 53.5"
            fill="#eed7a6"
            stroke="#5c3b36"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />

          {/* Cranberry accent crease */}
          <path
            d="M73 25L44 50.5"
            stroke="#8f3542"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>

        {/* Quiet ambient sparkle dots */}
        <circle cx="27" cy="28" r="2" fill="#d8b26e" opacity="0.75" />
        <circle cx="71" cy="59" r="1.7" fill="#7da6c2" opacity="0.75" />
      </svg>
    </div>
  );
}
