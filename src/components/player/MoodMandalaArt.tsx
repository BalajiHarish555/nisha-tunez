import React from "react";
import { MANDALA_MOOD_THEMES, MandalaMoodKey } from "./mandalaMoods";

interface MoodMandalaArtProps {
  mood: MandalaMoodKey;
  isPlaying: boolean;
  visible?: boolean;
}

export const MoodMandalaArt: React.FC<MoodMandalaArtProps> = ({
  mood,
  isPlaying,
  visible = true,
}) => {
  if (!visible) return null;

  const theme = MANDALA_MOOD_THEMES[mood] || MANDALA_MOOD_THEMES.melody;
  const gradId = `yazh-mood-grad-${theme.key}`;
  const angles16 = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const angles24 = Array.from({ length: 24 }, (_, i) => i * 15);

  return (
    <div
      className="yazh-mood-mandala-host"
      style={
        {
          "--mandala-spin-sec": `${theme.spinDurationSec}s`,
          "--mandala-play-state": isPlaying ? "running" : "paused",
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <div className="yazh-mood-mandala-spinner">
        <svg
          viewBox="0 0 500 500"
          width="100%"
          height="100%"
          fill="none"
          className="yazh-mood-mandala-svg"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={theme.accentColor} />
              <stop offset="50%" stopColor={theme.primaryColor} />
              <stop offset="100%" stopColor={theme.secondaryColor} />
            </linearGradient>
          </defs>

          {/* Outer & Inner Structural Rings */}
          <circle
            cx="250"
            cy="250"
            r="230"
            stroke={`url(#${gradId})`}
            strokeWidth="2"
            opacity="0.85"
          />
          <circle
            cx="250"
            cy="250"
            r="192"
            stroke={`url(#${gradId})`}
            strokeWidth="1.8"
            strokeDasharray={theme.pattern === "waves" ? "10 6" : undefined}
            opacity="0.75"
          />
          <circle
            cx="250"
            cy="250"
            r="156"
            stroke={`url(#${gradId})`}
            strokeWidth="2"
          />

          {/* Pattern 1: Kuthu (Sharp Sunburst Rays & Diamonds) */}
          {theme.pattern === "sunburst" &&
            angles16.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <polygon
                  points="250,14 264,96 250,156 236,96"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2"
                  fill={theme.fillTint}
                />
                <circle cx="250" cy="8" r="3.5" fill={theme.accentColor} />
              </g>
            ))}

          {/* Pattern 2: Romantic (Soft Layered Lotus Petals) */}
          {theme.pattern === "lotus" &&
            angles16.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M250 20 C282 62, 282 114, 250 156 C218 114, 218 62, 250 20 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.9"
                  fill={theme.fillTint}
                />
                <path
                  d="M250 52 C268 82, 268 118, 250 148 C232 118, 232 82, 250 52 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.3"
                />
              </g>
            ))}

          {/* Pattern 3: Devotional (Yantra Lattice & Beads) */}
          {theme.pattern === "yantra" &&
            angles24.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M250 26 L274 92 L250 156 L226 92 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.8"
                  fill={theme.fillTint}
                />
                <circle cx="250" cy="211" r="2.8" fill={theme.accentColor} />
              </g>
            ))}

          {/* Pattern 4: Melody (Flowing Wave Loops) */}
          {theme.pattern === "waves" &&
            angles24.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M250 24 Q278 66 250 108 T250 156"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.9"
                  fill="none"
                />
                <circle cx="250" cy="18" r="2.8" fill={theme.primaryColor} />
              </g>
            ))}

          {/* Pattern 5: Sad (Minimal Crescent Arcs & Fine Ticks) */}
          {theme.pattern === "crescent" &&
            angles16.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M232 42 A32 32 0 0 1 268 42"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <line
                  x1="250"
                  y1="156"
                  x2="250"
                  y2="192"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.4"
                  opacity="0.7"
                />
              </g>
            ))}
        </svg>
      </div>
    </div>
  );
};
