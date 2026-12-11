import React from "react";

interface GoldOrnamentalMandalaProps {
  visible?: boolean;
  className?: string;
}

export const GoldOrnamentalMandala: React.FC<GoldOrnamentalMandalaProps> = ({
  visible = true,
  className = "",
}) => {
  if (!visible) return null;

  const sixteenAngles = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const thirtyTwoAngles = Array.from({ length: 32 }, (_, i) => i * 11.25);

  return (
    <svg
      viewBox="0 0 600 600"
      width="100%"
      height="100%"
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        opacity: 0.92,
      }}
      className={`yazh-gold-mandala ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="yazhGoldGrad" x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="35%" stopColor="#f59e0b" />
          <stop offset="72%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>

        <radialGradient id="yazhGoldCenterGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#070709" stopOpacity="0.96" />
          <stop offset="55%" stopColor="#070709" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#070709" stopOpacity="0" />
        </radialGradient>

        <filter id="yazhGoldGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow
            dx="0"
            dy="0"
            stdDeviation="5"
            floodColor="#f59e0b"
            floodOpacity="0.45"
          />
        </filter>
      </defs>

      <g filter="url(#yazhGoldGlow)">
        {/* Outer & inner structural rings */}
        <circle
          cx="300"
          cy="300"
          r="272"
          stroke="url(#yazhGoldGrad)"
          strokeWidth="1.5"
          opacity="0.7"
        />
        <circle
          cx="300"
          cy="300"
          r="238"
          stroke="url(#yazhGoldGrad)"
          strokeWidth="2.2"
        />
        <circle
          cx="300"
          cy="300"
          r="192"
          stroke="url(#yazhGoldGrad)"
          strokeWidth="2.5"
        />
        <circle
          cx="300"
          cy="300"
          r="146"
          stroke="url(#yazhGoldGrad)"
          strokeWidth="2.2"
        />
        <circle
          cx="300"
          cy="300"
          r="102"
          stroke="url(#yazhGoldGrad)"
          strokeWidth="2"
        />
        <circle
          cx="300"
          cy="300"
          r="66"
          stroke="url(#yazhGoldGrad)"
          strokeWidth="2.2"
        />
        <circle
          cx="300"
          cy="300"
          r="38"
          stroke="url(#yazhGoldGrad)"
          strokeWidth="2"
        />

        {/* 32-way fine bead ring & micro-petals */}
        {thirtyTwoAngles.map((deg) => (
          <g key={`r32-${deg}`} transform={`rotate(${deg} 300 300)`}>
            <circle
              cx="300"
              cy="252"
              r="2.4"
              fill="url(#yazhGoldGrad)"
            />
            <circle
              cx="300"
              cy="112"
              r="2.1"
              fill="url(#yazhGoldGrad)"
            />
            <path
              d="M300 146 C306 132, 306 122, 300 115 C294 122, 294 132, 300 146 Z"
              fill="url(#yazhGoldGrad)"
              opacity="0.85"
            />
          </g>
        ))}

        {/* 16-way ornate outer lotus tips, arches & inner petals */}
        {sixteenAngles.map((deg) => (
          <g key={`r16-${deg}`} transform={`rotate(${deg} 300 300)`}>
            {/* Pointed outer lotus petal + finial bead */}
            <path
              d="M300 22 C328 62, 332 104, 300 146 C268 104, 272 62, 300 22 Z"
              stroke="url(#yazhGoldGrad)"
              strokeWidth="2.4"
              fill="rgba(245, 158, 11, 0.08)"
            />
            <path
              d="M300 44 C316 72, 318 102, 300 132 C282 102, 284 72, 300 44 Z"
              stroke="url(#yazhGoldGrad)"
              strokeWidth="1.5"
            />
            {/* Inner ribs inside outer petal */}
            <line
              x1="300"
              y1="52"
              x2="300"
              y2="134"
              stroke="url(#yazhGoldGrad)"
              strokeWidth="1.4"
            />
            <line
              x1="300"
              y1="88"
              x2="314"
              y2="72"
              stroke="url(#yazhGoldGrad)"
              strokeWidth="1.3"
            />
            <line
              x1="300"
              y1="88"
              x2="286"
              y2="72"
              stroke="url(#yazhGoldGrad)"
              strokeWidth="1.3"
            />
            <circle
              cx="300"
              cy="14"
              r="4.5"
              fill="url(#yazhGoldGrad)"
            />

            {/* Secondary scalloped leaf between main petals */}
            <g transform="rotate(11.25 300 300)">
              <path
                d="M300 66 C318 96, 318 124, 300 146 C282 124, 282 96, 300 66 Z"
                stroke="url(#yazhGoldGrad)"
                strokeWidth="1.7"
                fill="rgba(217, 119, 6, 0.1)"
              />
              <circle
                cx="300"
                cy="59"
                r="2.8"
                fill="url(#yazhGoldGrad)"
              />
            </g>

            {/* Mid-ring ornate petals (r = 146..192) */}
            <path
              d="M300 146 C320 160, 322 178, 300 192 C278 178, 280 160, 300 146 Z"
              stroke="url(#yazhGoldGrad)"
              strokeWidth="2"
              fill="rgba(251, 191, 36, 0.12)"
            />
            <circle
              cx="300"
              cy="170"
              r="3.2"
              fill="url(#yazhGoldGrad)"
            />

            {/* Inner core petals (r = 66..102) */}
            <path
              d="M300 66 C312 78, 312 92, 300 102 C288 92, 288 78, 300 66 Z"
              stroke="url(#yazhGoldGrad)"
              strokeWidth="1.8"
              fill="rgba(245, 158, 11, 0.16)"
            />
          </g>
        ))}
      </g>

      {/* Soft dark center mask so cover art sits crisply over the middle */}
      <circle cx="300" cy="300" r="165" fill="url(#yazhGoldCenterGlow)" />
    </svg>
  );
};
