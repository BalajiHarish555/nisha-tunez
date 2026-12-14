import React, { useMemo } from "react";

export type FlowerMotif = "lotus" | "jasmine" | "marigold" | "rose" | "hibiscus" | "champa";

interface TrackMoodInput {
  mood?: string | string[];
  genre?: string;
  album?: string;
  title?: string;
  artist?: string;
  color?: string;
}

function hashSeed(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

const FLOWER_MOTIFS: FlowerMotif[] = ["lotus", "jasmine", "marigold", "rose", "hibiscus", "champa"];

const UNIQUE_PALETTES = [
  { start: '#fde047', mid: '#f59e0b', end: '#b45309' }, // Golden Sunburst
  { start: '#f472b6', mid: '#db2777', end: '#831843' }, // Neon Rose Blossom
  { start: '#38bdf8', mid: '#2563eb', end: '#1e3a8a' }, // Sapphire Blue Orchid
  { start: '#34d399', mid: '#059669', end: '#064e3b' }, // Emerald Leaf Bloom
  { start: '#c084fc', mid: '#9333ea', end: '#581c87' }, // Amethyst Lotus
  { start: '#fb923c', mid: '#ea580c', end: '#7c2d12' }, // Marigold Flame
  { start: '#2dd4bf', mid: '#0d9488', end: '#134e4a' }, // Teal Lotus
  { start: '#fb7185', mid: '#e11d48', end: '#881337' }, // Ruby Hibiscus
];

interface DynamicMoodMandalaProps {
  track?: TrackMoodInput;
  isPlaying: boolean;
  visible?: boolean;
}

export const DynamicMoodMandala: React.FC<DynamicMoodMandalaProps> = ({
  track,
  isPlaying,
  visible = true,
}) => {
  const songKey = track?.title || track?.album || track?.artist || 'song';
  const seed = useMemo(() => hashSeed(songKey), [songKey]);
  
  const motif = FLOWER_MOTIFS[seed % FLOWER_MOTIFS.length];
  const palette = UNIQUE_PALETTES[Math.floor(seed / 7) % UNIQUE_PALETTES.length];

  const startColor = track?.color || palette.start;
  const midColor = palette.mid;
  const endColor = palette.end;
  const durationSec = 18 + (seed % 14);

  if (!visible) return null;

  const gradId = `floral-grad-${seed}`;
  const glowId = `floral-glow-${seed}`;
  
  const petals16 = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const petals12 = Array.from({ length: 12 }, (_, i) => i * 30);
  const petals8 = Array.from({ length: 8 }, (_, i) => i * 45);
  const dots32 = Array.from({ length: 32 }, (_, i) => i * 11.25);

  return (
    <div
      className="yazh-mandala-backdrop relative"
      style={
        {
          "--spin-dur": `${durationSec}s`,
          "--spin-state": isPlaying ? "running" : "paused",
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <div className="yazh-mandala-spin">
        <svg
          key={`${songKey}-${seed}`}
          viewBox="0 0 500 500"
          width="100%"
          height="100%"
          fill="none"
          className="yazh-mood-mandala-svg"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={startColor} />
              <stop offset="50%" stopColor={midColor} />
              <stop offset="100%" stopColor={endColor} />
            </linearGradient>

            <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={midColor} stopOpacity="0.55" />
              <stop offset="100%" stopColor={endColor} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Soft Floral Aura Glow */}
          <circle cx="250" cy="250" r="240" fill={`url(#${glowId})`} />

          {/* Outer Geometric Flower Rings */}
          <circle cx="250" cy="250" r="234" stroke={`url(#${gradId})`} strokeWidth="2.2" opacity="0.9" />
          <circle cx="250" cy="250" r="208" stroke={`url(#${gradId})`} strokeWidth="1.5" strokeDasharray="6 6" opacity="0.8" />
          <circle cx="250" cy="250" r="176" stroke={`url(#${gradId})`} strokeWidth="1.8" opacity="0.85" />
          <circle cx="250" cy="250" r="142" stroke={`url(#${gradId})`} strokeWidth="1.4" strokeDasharray="3 3" opacity="0.75" />

          {/* Outer Ring Sparkles */}
          {dots32.map((deg) => (
            <circle
              key={`sparkle-${deg}`}
              cx="250"
              cy="16"
              r="2"
              fill={startColor}
              opacity="0.95"
              transform={`rotate(${deg + (seed % 10)} 250 250)`}
            />
          ))}

          {/* 1. LOTUS FLOWER MOTIF */}
          {motif === "lotus" && (
            <>
              {petals16.map((deg) => (
                <path
                  key={`lotus-outer-${deg}`}
                  d="M250 20 C280 70, 280 130, 250 175 C220 130, 220 70, 250 20 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.0"
                  fill="rgba(255,255,255,0.06)"
                  transform={`rotate(${deg} 250 250)`}
                />
              ))}
              {petals12.map((deg) => (
                <path
                  key={`lotus-inner-${deg}`}
                  d="M250 60 C272 95, 272 135, 250 165 C228 135, 228 95, 250 60 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.6"
                  fill="none"
                  transform={`rotate(${deg + 15} 250 250)`}
                />
              ))}
            </>
          )}

          {/* 2. JASMINE FLOWER MOTIF */}
          {motif === "jasmine" && (
            <>
              {petals12.map((deg) => (
                <path
                  key={`jas-${deg}`}
                  d="M250 18 Q275 80 250 160 Q225 80 250 18 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.2"
                  fill="rgba(255,255,255,0.08)"
                  transform={`rotate(${deg} 250 250)`}
                />
              ))}
              {petals8.map((deg) => (
                <circle
                  key={`jas-dot-${deg}`}
                  cx="250"
                  cy="95"
                  r="6"
                  fill={startColor}
                  opacity="0.8"
                  transform={`rotate(${deg} 250 250)`}
                />
              ))}
            </>
          )}

          {/* 3. MARIGOLD FLOWER MOTIF */}
          {motif === "marigold" && (
            <>
              {petals16.map((deg) => (
                <path
                  key={`mari-${deg}`}
                  d="M250 24 C270 50, 270 90, 250 120 C230 90, 230 50, 250 24 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.2"
                  fill="rgba(255,255,255,0.1)"
                  transform={`rotate(${deg} 250 250)`}
                />
              ))}
              {petals16.map((deg) => (
                <circle
                  key={`mari-circle-${deg}`}
                  cx="250"
                  cy="140"
                  r="8"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.5"
                  fill="none"
                  transform={`rotate(${deg + 11.25} 250 250)`}
                />
              ))}
            </>
          )}

          {/* 4. ROSE FLOWER MOTIF */}
          {motif === "rose" && (
            <>
              {petals16.map((deg) => (
                <path
                  key={`rose-${deg}`}
                  d="M250 30 C285 70, 275 140, 250 170 C225 140, 215 70, 250 30 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.0"
                  fill="none"
                  transform={`rotate(${deg} 250 250)`}
                />
              ))}
              {petals8.map((deg) => (
                <path
                  key={`rose-inner-${deg}`}
                  d="M250 70 C265 95, 265 125, 250 145 C235 125, 235 95, 250 70 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.8"
                  fill="rgba(255,255,255,0.07)"
                  transform={`rotate(${deg + 22.5} 250 250)`}
                />
              ))}
            </>
          )}

          {/* 5. HIBISCUS FLOWER MOTIF */}
          {motif === "hibiscus" && (
            <>
              {petals8.map((deg) => (
                <path
                  key={`hib-${deg}`}
                  d="M250 16 C295 50, 305 120, 250 175 C195 120, 205 50, 250 16 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.3"
                  fill="rgba(255,255,255,0.09)"
                  transform={`rotate(${deg} 250 250)`}
                />
              ))}
              {dots32.map((deg) => (
                <circle
                  key={`hib-dot-${deg}`}
                  cx="250"
                  cy="110"
                  r="3.5"
                  fill={startColor}
                  opacity="0.85"
                  transform={`rotate(${deg} 250 250)`}
                />
              ))}
            </>
          )}

          {/* 6. CHAMPA FLOWER MOTIF */}
          {motif === "champa" && (
            <>
              {petals12.map((deg) => (
                <path
                  key={`cham-${deg}`}
                  d="M250 22 Q270 70 280 120 Q260 150 250 170 Q240 150 220 120 Q230 70 250 22 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.1"
                  fill="rgba(255,255,255,0.08)"
                  transform={`rotate(${deg} 250 250)`}
                />
              ))}
            </>
          )}

          {/* Center Pistil Glow */}
          <circle cx="250" cy="250" r="42" fill={`url(#${gradId})`} opacity="0.25" />
          <circle cx="250" cy="250" r="28" stroke={`url(#${gradId})`} strokeWidth="2.2" fill="none" />
          <circle cx="250" cy="250" r="10" fill={startColor} />
        </svg>
      </div>
    </div>
  );
};
