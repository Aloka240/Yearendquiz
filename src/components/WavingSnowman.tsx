export default function WavingSnowman() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto mb-3.5 flex h-20 w-20 items-center justify-center rounded-[24px] border-2 border-[#c6b5aa] bg-gradient-to-b from-[#e4eef5] to-[#d6e2ec] shadow-[inset_0_2px_0_rgba(255,255,255,0.65)]"
    >
      <svg viewBox="0 0 96 96" className="h-[68px] w-[68px]" fill="none">
        {/* Soft snow ground shadow */}
        <ellipse cx="48" cy="83" rx="26" ry="5.5" fill="#bfd0dd" />

        {/* Left resting stick arm */}
        <g stroke="#64413a" strokeWidth="2.8" strokeLinecap="round">
          <path d="M33 54L19 47" />
          <path d="M23 49L19 43" strokeWidth="2.1" />
        </g>

        {/* Right waving stick arm (slightly bigger & clearer, anchored at shoulder pivot) */}
        <g className="snowman-wave-arm" stroke="#5d3a33" strokeWidth="3.6" strokeLinecap="round">
          <path d="M61 54L80 41" />
          <path d="M74 45L76.5 36.5" strokeWidth="2.8" />
          <path d="M75.5 44L84 44.5" strokeWidth="2.8" />
          <path d="M77.5 42.2L83 37.5" strokeWidth="2.6" />
        </g>

        {/* Subtle motion lines visible only during the wave */}
        <g className="snowman-wave-lines" stroke="#8f3542" strokeWidth="1.9" strokeLinecap="round" fill="none">
          <path d="M81 26c3.2 1.8 5.2 4.6 5.8 8" />
          <path d="M77 21.5c2.2 1 3.8 2.6 4.7 4.6" opacity="0.65" />
        </g>

        {/* Body snowball */}
        <circle
          cx="48"
          cy="64"
          r="19"
          fill="#fbf5ee"
          stroke="#d7c9bc"
          strokeWidth="1.6"
        />
        {/* Subtle shading crescent on body */}
        <path
          d="M57 48a19 19 0 0 1-14 33.5 19 19 0 0 0 14-33.5Z"
          fill="#efe4d8"
          opacity="0.7"
        />

        {/* Coal buttons */}
        <circle cx="48" cy="60" r="2.1" fill="#3a1921" />
        <circle cx="48" cy="69" r="2.1" fill="#3a1921" />

        {/* Head snowball */}
        <circle
          cx="48"
          cy="38"
          r="14"
          fill="#fdf9f4"
          stroke="#d7c9bc"
          strokeWidth="1.6"
        />

        {/* Cozy spiced berry scarf */}
        <rect
          x="35"
          y="47.5"
          width="26"
          height="6.2"
          rx="3.1"
          fill="#8f3542"
        />
        <rect x="40" y="47.5" width="3.5" height="6.2" fill="#d8b26e" opacity="0.85" />
        <path
          d="M55 52.5l4.2 11.5c.3.9-.3 1.8-1.2 1.8h-4.4c-.6 0-1.1-.4-1.3-1L50 53h5Z"
          fill="#8f3542"
        />
        <path d="M52.3 59.5h5.2" stroke="#d8b26e" strokeWidth="1.6" opacity="0.85" />

        {/* Cozy knitted berry beanie */}
        <path
          d="M34.5 31.5C34.5 23.2 40.5 18 48 18s13.5 5.2 13.5 13.5H34.5Z"
          fill="#8f3542"
        />
        <rect x="33" y="28.5" width="30" height="5.5" rx="2.75" fill="#f7eee2" stroke="#d7c9bc" strokeWidth="1" />
        <circle cx="48" cy="15.5" r="4" fill="#f7eee2" stroke="#d7c9bc" strokeWidth="1" />

        {/* Face */}
        <circle cx="43" cy="38" r="1.9" fill="#3a1921" />
        <circle cx="53" cy="38" r="1.9" fill="#3a1921" />
        <circle cx="39.5" cy="41.5" r="2.1" fill="#d4838a" opacity="0.55" />
        <circle cx="56.5" cy="41.5" r="2.1" fill="#d4838a" opacity="0.55" />
        {/* Carrot nose */}
        <path
          d="M47.5 40.2L55.5 41.8L47.5 43.4C46.7 43.2 46.7 40.4 47.5 40.2Z"
          fill="#d97b43"
        />
        {/* Warm smile */}
        <path
          d="M44.3 44.6c1.2 1.1 2.4 1.5 3.7 1.5s2.5-.4 3.7-1.5"
          stroke="#3a1921"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* Tiny subtle snowflake dot */}
        <circle cx="19" cy="21" r="1.8" fill="#ffffff" opacity="0.85" />
        <circle cx="77" cy="24" r="1.4" fill="#d8b26e" opacity="0.75" />
      </svg>
    </div>
  );
}
