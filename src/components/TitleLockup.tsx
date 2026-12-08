export function TitleLockup() {
  return (
    <div className="flex flex-col items-center select-none pointer-events-none">
      <svg
        viewBox="0 0 560 205"
        className="w-full max-w-[520px] h-auto drop-shadow-[0_6px_12px_rgba(30,41,59,0.28)]"
        role="img"
        aria-label="Catch the Falling Objects"
      >
        <defs>
          <linearGradient id="titleGoldGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff7b2" />
            <stop offset="52%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <linearGradient id="titleCreamGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#fef3c7" />
          </linearGradient>
          <linearGradient id="titleRibbonGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#dc2626" />
            <stop offset="50%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
        </defs>

        {/* Geometric falling trio crest above the title */}
        <g transform="translate(280, 34)">
          {/* Left Apple */}
          <g transform="translate(-56, 6) rotate(-10)">
            <circle cx="0" cy="2" r="14" fill="#ef4444" stroke="#5c1d1d" strokeWidth="2.8" />
            <ellipse cx="-4" cy="-2" rx="3" ry="5" fill="#ffffff" opacity="0.45" />
            <ellipse cx="6" cy="-12" rx="6" ry="3" transform="rotate(-25 6 -12)" fill="#22c55e" stroke="#14532d" strokeWidth="1.6" />
          </g>

          {/* Center Golden Star */}
          <g transform="translate(0, -6)">
            <polygon
              points="0,-20 5.6,-6.8 19.6,-6.2 8.6,2.8 12.2,16.4 0,8.6 -12.2,16.4 -8.6,2.8 -19.6,-6.2 -5.6,-6.8"
              fill="#facc15"
              stroke="#78350f"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="-1" r="4.5" fill="#fef9c3" opacity="0.65" />
          </g>

          {/* Right Amethyst Gem */}
          <g transform="translate(56, 6) rotate(12)">
            <polygon
              points="0,-16 14,-1 0,16 -14,-1"
              fill="#a855f7"
              stroke="#3b0764"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <polygon points="0,-12 7,-1 -7,-1" fill="#ffffff" opacity="0.45" />
          </g>
        </g>

        {/* Small curved ribbon for "CATCH THE" */}
        <g transform="translate(280, 92)">
          <rect
            x="-98"
            y="-22"
            width="196"
            height="34"
            rx="10"
            fill="url(#titleRibbonGrad)"
            stroke="#5c210e"
            strokeWidth="3.5"
          />
          <text
            x="0"
            y="2"
            textAnchor="middle"
            fontFamily="Fredoka, system-ui, sans-serif"
            fontWeight="700"
            fontSize="22"
            letterSpacing="2.4"
            fill="url(#titleCreamGrad)"
          >
            CATCH THE
          </text>
        </g>

        {/* Bold sculpted main title: "FALLING OBJECTS" */}
        <g transform="translate(280, 166)">
          {/* Deep 3D wood-brown extrusion shadow */}
          <text
            x="0"
            y="6"
            textAnchor="middle"
            fontFamily="Fredoka, system-ui, sans-serif"
            fontWeight="700"
            fontSize="58"
            letterSpacing="1"
            fill="#4a220a"
            stroke="#4a220a"
            strokeWidth="12"
            strokeLinejoin="round"
          >
            FALLING OBJECTS
          </text>
          {/* Warm golden face with dark crisp outline */}
          <text
            x="0"
            y="0"
            textAnchor="middle"
            fontFamily="Fredoka, system-ui, sans-serif"
            fontWeight="700"
            fontSize="58"
            letterSpacing="1"
            fill="url(#titleGoldGrad)"
            stroke="#5c2d0c"
            strokeWidth="7"
            strokeLinejoin="round"
            paintOrder="stroke fill"
          >
            FALLING OBJECTS
          </text>
        </g>
      </svg>
    </div>
  );
}
