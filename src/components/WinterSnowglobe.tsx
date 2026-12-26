"use client";

import { useId, useState } from "react";

export default function WinterSnowglobe() {
  const uid = useId();
  const domeClipId = `snowglobe-dome-${uid}`;
  const skyGradId = `snowglobe-sky-${uid}`;
  const [shakeKey, setShakeKey] = useState(0);

  return (
    <div
      aria-hidden="true"
      onClick={() => setShakeKey((k) => k + 1)}
      className="mx-auto mb-3.5 flex h-20 w-20 cursor-pointer items-center justify-center rounded-[24px] border-2 border-[#c6b5aa] bg-gradient-to-b from-[#e4eef5] to-[#d6e2ec] shadow-[inset_0_2px_0_rgba(255,255,255,0.65)] transition-transform active:scale-95"
    >
      <svg viewBox="0 0 96 96" className="h-[68px] w-[68px]" fill="none">
        <defs>
          <clipPath id={domeClipId}>
            <circle cx="48" cy="43" r="25.5" />
          </clipPath>
          <linearGradient
            id={skyGradId}
            x1="48"
            y1="16"
            x2="48"
            y2="68"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#351620" />
            <stop offset="65%" stopColor="#4f2230" />
            <stop offset="100%" stopColor="#6a3140" />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="48" cy="84" rx="22" ry="4" fill="#b7c9d8" />

        <g key={shakeKey} className="snowglobe-rock">
          {/* Night-sky dome background */}
          <circle cx="48" cy="43" r="25.5" fill={`url(#${skyGradId})`} />

          {/* Clipped interior scene */}
          <g clipPath={`url(#${domeClipId})`}>
            {/* Distant sky specks */}
            <circle cx="33" cy="28" r="0.9" fill="#eed7a6" opacity="0.55" />
            <circle cx="63" cy="26" r="1" fill="#eed7a6" opacity="0.6" />

            {/* Cozy pine tree */}
            <rect
              x="46.2"
              y="54.5"
              width="3.6"
              height="6"
              rx="1"
              fill="#6b3e33"
            />
            <path d="M48 39L36.5 55.5h23L48 39Z" fill="#2c5947" />
            <path d="M48 32L38.5 46h19L48 32Z" fill="#356b55" />
            <path d="M48 26L41 37.5h14L48 26Z" fill="#417e65" />

            {/* Soft snow cap on top tree bough */}
            <path
              d="M44.2 31.8L48 26l3.8 5.8c-1.1.9-2.4 1.2-3.8 1.2s-2.7-.3-3.8-1.2Z"
              fill="#fdf9f4"
              opacity="0.92"
            />

            {/* Tiny warm ornaments */}
            <circle cx="44.5" cy="42.5" r="1.4" fill="#d4838a" />
            <circle cx="52" cy="49.5" r="1.4" fill="#eed7a6" />
            <circle cx="43.5" cy="51.5" r="1.3" fill="#d8b26e" />

            {/* Gold star tree topper */}
            <g className="snowglobe-star">
              <path
                d="M48 19.6l1.15 2.45 2.68.35-1.96 1.87.5 2.67L48 25.64l-2.37 1.3.5-2.67-1.96-1.87 2.68-.35L48 19.6Z"
                fill="#eed7a6"
              />
            </g>

            {/* Smoothly falling snowflakes */}
            <circle
              cx="32"
              cy="36"
              r="1.5"
              fill="#ffffff"
              className="snowglobe-flake snowglobe-flake-1"
            />
            <circle
              cx="40"
              cy="38"
              r="1.2"
              fill="#fdf9f4"
              className="snowglobe-flake snowglobe-flake-2"
            />
            <circle
              cx="57"
              cy="35"
              r="1.5"
              fill="#ffffff"
              className="snowglobe-flake snowglobe-flake-3"
            />
            <circle
              cx="63"
              cy="39"
              r="1.25"
              fill="#fdf9f4"
              className="snowglobe-flake snowglobe-flake-4"
            />
            <circle
              cx="36"
              cy="40"
              r="1.15"
              fill="#ffffff"
              className="snowglobe-flake snowglobe-flake-5"
            />
            <circle
              cx="53"
              cy="37"
              r="1.3"
              fill="#ffffff"
              className="snowglobe-flake snowglobe-flake-6"
            />
            <circle
              cx="46"
              cy="35"
              r="1.1"
              fill="#fdf9f4"
              className="snowglobe-flake snowglobe-flake-7"
            />

            {/* Snowy ground inside dome */}
            <ellipse cx="56" cy="65" rx="20" ry="8" fill="#e6dcd1" />
            <ellipse cx="42" cy="66" rx="23" ry="8.5" fill="#fdf9f4" />
          </g>

          {/* Glass dome outline & curved specular highlight */}
          <circle cx="48" cy="43" r="25.8" stroke="#c8d9e6" strokeWidth="1.8" />
          <path
            d="M29.5 36a20 20 0 0 1 12.5-14"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
            opacity="0.55"
          />
          <circle cx="28" cy="41.5" r="1.3" fill="#ffffff" opacity="0.5" />

          {/* Pedestal base */}
          <path
            d="M29 69h38l3.8 9.8c.45 1.2-.45 2.4-1.7 2.4H26.9c-1.25 0-2.15-1.2-1.7-2.4L29 69Z"
            fill="#8f3542"
            stroke="#5c1b26"
            strokeWidth="1.5"
          />
          <rect
            x="27"
            y="65.2"
            width="42"
            height="5.2"
            rx="2.6"
            fill="#d8b26e"
            stroke="#a87e34"
            strokeWidth="1.4"
          />
          <rect
            x="39"
            y="73.6"
            width="18"
            height="4"
            rx="2"
            fill="#eed7a6"
            opacity="0.9"
          />
        </g>
      </svg>
    </div>
  );
}
