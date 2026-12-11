import React from "react";
import { MandalaMotif } from "./songVisualTheme";

interface SongMandalaArtworkProps {
  motif: MandalaMotif;
  visible: boolean;
}

export const SongMandalaArtwork: React.FC<SongMandalaArtworkProps> = ({
  motif,
  visible,
}) => {
  if (!visible) return null;

  return (
    <svg
      viewBox="0 0 400 400"
      className="yazh-song-mandala"
      fill="none"
      aria-hidden="true"
    >
      {/* Outer perimeter + dashed inner guide */}
      <circle
        cx="200"
        cy="200"
        r="164"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle
        cx="200"
        cy="200"
        r="142"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="6 6"
      />

      {motif === "petals" &&
        Array.from({ length: 12 }).map((_, i) => (
          <g key={i} transform={`rotate(${i * 30} 200 200)`}>
            <path
              d="M200 36 C222 62, 222 92, 200 116 C178 92, 178 62, 200 36 Z"
              stroke="currentColor"
              strokeWidth="1.9"
            />
            <circle cx="200" cy="22" r="4.2" fill="currentColor" />
          </g>
        ))}

      {motif === "lotus" &&
        Array.from({ length: 16 }).map((_, i) => (
          <g key={i} transform={`rotate(${i * 22.5} 200 200)`}>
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
            <circle cx="200" cy="20" r="3.5" fill="currentColor" />
          </g>
        ))}

      {motif === "starburst" &&
        Array.from({ length: 16 }).map((_, i) => (
          <g key={i} transform={`rotate(${i * 22.5} 200 200)`}>
            <line
              x1="200"
              y1="28"
              x2="200"
              y2="118"
              stroke="currentColor"
              strokeWidth="2.2"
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
