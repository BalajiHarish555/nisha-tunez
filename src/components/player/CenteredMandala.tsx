import React from "react";
import { detectSongMood } from "./MoodAdaptiveMandalaVisualizer";

interface CenteredMandalaProps {
  visible?: boolean;
  song?: any;
}

export const CenteredMandala: React.FC<CenteredMandalaProps> = ({
  visible = true,
  song,
}) => {
  if (!visible) return null;

  const profile = detectSongMood(song);
  const palette = profile.palette || ["#fde68a", "#f59e0b", "#b45309"];

  const petals24 = Array.from({ length: 24 }, (_, i) => i * 15);
  const beads48 = Array.from({ length: 48 }, (_, i) => i * 7.5);

  return (
    <svg
      viewBox="0 0 500 500"
      width="100%"
      height="100%"
      fill="none"
      aria-hidden="true"
      className="yazh-centered-mandala-svg"
    >
      <defs>
        <linearGradient id="yazhSymGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette[0] || "#fde68a"} />
          <stop offset="50%" stopColor={palette[1] || "#f59e0b"} />
          <stop offset="100%" stopColor={palette[2] || "#b45309"} />
        </linearGradient>
      </defs>

      <circle
        cx="250"
        cy="250"
        r="224"
        stroke="url(#yazhSymGold)"
        strokeWidth="1.6"
        opacity="0.75"
      />
      <circle
        cx="250"
        cy="250"
        r="198"
        stroke="url(#yazhSymGold)"
        strokeWidth="2"
        opacity="0.88"
      />
      <circle
        cx="250"
        cy="250"
        r="168"
        stroke="url(#yazhSymGold)"
        strokeWidth="1.8"
      />
      <circle
        cx="250"
        cy="250"
        r="140"
        stroke="url(#yazhSymGold)"
        strokeWidth="1.2"
        strokeDasharray="4 4"
        opacity="0.7"
      />

      {beads48.map((deg) => (
        <circle
          key={`b-${deg}`}
          cx="250"
          cy="40"
          r="2.2"
          fill="url(#yazhSymGold)"
          opacity="0.88"
          transform={`rotate(${deg} 250 250)`}
        />
      ))}

      {petals24.map((deg) => (
        <g key={`p-${deg}`} transform={`rotate(${deg} 250 250)`}>
          <path
            d="M250 54 C272 92, 272 132, 250 168 C228 132, 228 92, 250 54 Z"
            stroke="url(#yazhSymGold)"
            strokeWidth="1.8"
            fill={palette[1] ? `${palette[1]}15` : "rgba(245, 158, 11, 0.08)"}
          />
          <circle cx="250" cy="48" r="2.8" fill="url(#yazhSymGold)" />
        </g>
      ))}
    </svg>
  );
};
