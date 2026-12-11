import React from "react";

export type MandalaVariant = "petals" | "lotus" | "starburst";

interface NowPlayingMandalaProps {
  visible: boolean;
  variant?: MandalaVariant;
  color?: string;
}

export const NowPlayingMandala: React.FC<NowPlayingMandalaProps> = ({
  visible,
  variant = "lotus",
  color = "#f59e0b",
}) => {
  if (!visible) return null;

  return (
    <svg
      viewBox="0 0 400 400"
      className="yazh-mandala-ring"
      style={{ color }}
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="200"
        cy="200"
        r="164"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity="0.65"
      />
      <circle
        cx="200"
        cy="200"
        r="144"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeDasharray="6 6"
        opacity="0.55"
      />

      {variant === "lotus" &&
        Array.from({ length: 16 }).map((_, idx) => (
          <g key={idx} transform={`rotate(${idx * 22.5} 200 200)`}>
            <ellipse
              cx="200"
              cy="64"
              rx="10"
              ry="24"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <line
              x1="200"
              y1="26"
              x2="200"
              y2="40"
              stroke="currentColor"
              strokeWidth="2"
            />
            <circle cx="200" cy="19" r="3.6" fill="currentColor" />
          </g>
        ))}

      {variant === "petals" &&
        Array.from({ length: 12 }).map((_, idx) => (
          <g key={idx} transform={`rotate(${idx * 30} 200 200)`}>
            <path
              d="M200 36 C222 62, 222 92, 200 116 C178 92, 178 62, 200 36 Z"
              stroke="currentColor"
              strokeWidth="1.9"
            />
            <circle cx="200" cy="21" r="4" fill="currentColor" />
          </g>
        ))}

      {variant === "starburst" &&
        Array.from({ length: 16 }).map((_, idx) => (
          <g key={idx} transform={`rotate(${idx * 22.5} 200 200)`}>
            <line
              x1="200"
              y1="28"
              x2="200"
              y2="118"
              stroke="currentColor"
              strokeWidth="2.1"
            />
            <polygon
              points="200,16 206,28 200,40 194,28"
              fill="currentColor"
            />
          </g>
        ))}
    </svg>
  );
};
