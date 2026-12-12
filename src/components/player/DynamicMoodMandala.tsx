import React, { useMemo } from "react";

export type MoodType = "kuthu" | "romantic" | "devotional" | "melody" | "sad";

interface TrackMoodInput {
  mood?: string | string[];
  genre?: string;
  album?: string;
  title?: string;
  artist?: string;
  color?: string;
}

interface MoodConfig {
  mood: MoodType;
  label: string;
  emoji: string;
  start: string;
  mid: string;
  end: string;
  fill: string;
  durationSec: number;
}

const MOOD_CONFIGS: Record<MoodType, MoodConfig> = {
  kuthu: {
    mood: "kuthu",
    label: "Kuthu / Dance",
    emoji: "🔥",
    start: "#fca5a5",
    mid: "#ef4444",
    end: "#991b1b",
    fill: "rgba(239, 68, 68, 0.18)",
    durationSec: 16,
  },
  romantic: {
    mood: "romantic",
    label: "Romantic",
    emoji: "❤️",
    start: "#fbcfe8",
    mid: "#ec4899",
    end: "#9d174d",
    fill: "rgba(236, 72, 153, 0.16)",
    durationSec: 28,
  },
  devotional: {
    mood: "devotional",
    label: "Devotional",
    emoji: "✨",
    start: "#fef08a",
    mid: "#f59e0b",
    end: "#78350f",
    fill: "rgba(245, 158, 11, 0.18)",
    durationSec: 36,
  },
  melody: {
    mood: "melody",
    label: "Melody",
    emoji: "🍃",
    start: "#bae6fd",
    mid: "#3b82f6",
    end: "#1e3a8a",
    fill: "rgba(59, 130, 246, 0.16)",
    durationSec: 26,
  },
  sad: {
    mood: "sad",
    label: "Emotional",
    emoji: "🌧️",
    start: "#e2e8f0",
    mid: "#6366f1",
    end: "#312e81",
    fill: "rgba(99, 102, 241, 0.14)",
    durationSec: 40,
  },
};

export function detectSongMood(track?: TrackMoodInput): MoodType {
  const moodStr = Array.isArray(track?.mood) ? track.mood.join(" ") : (track?.mood ?? "");
  const text = `${moodStr} ${track?.genre ?? ""} ${track?.album ?? ""} ${track?.title ?? ""} ${track?.artist ?? ""}`.toLowerCase();

  if (
    /kuthu|aattam|dance|party|mass|manmatha|kodambakkam|pottu thakku|ayyo|podu|rowdy|fast|beat|remix/i.test(
      text
    )
  ) {
    return "kuthu";
  }
  if (
    /bhakthi|devotional|kavacham|ganapathy|saranam|murugan|shiva|amman|temple|pampa|lord|god/i.test(
      text
    )
  ) {
    return "devotional";
  }
  if (/romantic|love|kadhal|kaadhal|ennai|neethane|uyire|idhayam|melody|duet|poovellam|kan|irandil|kanaa/i.test(text)) {
    return "romantic";
  }
  if (/sad|pain|sorrow|broken|alone|maragudhe|pirivu|kanneer|emotional|pathos|heartbreak/i.test(text)) {
    return "sad";
  }
  return "melody";
}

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
  const mood = useMemo(() => detectSongMood(track), [track]);
  const cfg = MOOD_CONFIGS[mood] || MOOD_CONFIGS.melody;

  const startColor = track?.color || cfg.start;
  const midColor = cfg.mid;
  const endColor = cfg.end;

  if (!visible) return null;

  const gradId = `yazh-mood-grad-${cfg.mood}`;
  const glowId = `glow-${cfg.mood}`;
  const rays32 = Array.from({ length: 32 }, (_, i) => i * 11.25);
  const rays24 = Array.from({ length: 24 }, (_, i) => i * 15);
  const dots64 = Array.from({ length: 64 }, (_, i) => i * 5.625);
  const stardust24 = Array.from({ length: 24 }, (_, i) => i * 15);

  return (
    <div
      className="yazh-mandala-backdrop relative"
      style={
        {
          "--spin-dur": `${cfg.durationSec}s`,
          "--spin-state": isPlaying ? "running" : "paused",
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <div className="yazh-mandala-spin">
        <svg
          key={`${cfg.mood}-${startColor}`}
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
              <stop offset="0%" stopColor={midColor} stopOpacity="0.45" />
              <stop offset="100%" stopColor={endColor} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Smooth Rotating Glowing Aura Background */}
          <circle
            cx="250"
            cy="250"
            r="240"
            fill={`url(#${glowId})`}
          />

          {/* Concentric Sacred Geometry Rings */}
          <circle cx="250" cy="250" r="236" stroke={`url(#${gradId})`} strokeWidth="2.4" opacity="0.95" />
          <circle cx="250" cy="250" r="214" stroke={`url(#${gradId})`} strokeWidth="1.6" strokeDasharray="8 6" opacity="0.8" />
          <circle cx="250" cy="250" r="190" stroke={`url(#${gradId})`} strokeWidth="2.0" opacity="0.85" />
          <circle cx="250" cy="250" r="162" stroke={`url(#${gradId})`} strokeWidth="1.4" strokeDasharray="4 4" opacity="0.75" />
          <circle cx="250" cy="250" r="132" stroke={`url(#${gradId})`} strokeWidth="1.8" opacity="0.8" />

          {/* Outer Ring Bead Sparkles (64 points) */}
          {dots64.map((deg) => (
            <circle
              key={`dot-${deg}`}
              cx="250"
              cy="20"
              r="1.8"
              fill={startColor}
              opacity="0.95"
              transform={`rotate(${deg} 250 250)`}
            />
          ))}

          {/* Floating Stardust Embers */}
          {stardust24.map((deg, idx) => (
            <circle
              key={`star-${deg}`}
              cx={250 + (idx % 2 === 0 ? 210 : 190)}
              cy={250 + (idx % 3 === 0 ? -200 : 180)}
              r={idx % 3 === 0 ? 2.2 : 1.5}
              fill={startColor}
              opacity="0.75"
              transform={`rotate(${deg * 1.5} 250 250)`}
            />
          ))}

          {/* 1. KUTHU / DANCE: Radiant 32-Point Sunburst & Fiery Blades */}
          {cfg.mood === "kuthu" &&
            rays32.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <polygon
                  points="250,14 262,96 250,164 238,96"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.0"
                  fill={cfg.fill}
                />
                <circle cx="250" cy="8" r="3.2" fill={startColor} />
              </g>
            ))}

          {/* 2. ROMANTIC: Majestic 24-Petal Layered Lotus Bloom */}
          {cfg.mood === "romantic" &&
            rays24.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M250 18 C284 62, 284 118, 250 162 C216 118, 216 62, 250 18 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.1"
                  fill={cfg.fill}
                />
                <path
                  d="M250 50 C268 82, 268 122, 250 148 C232 122, 232 82, 250 50 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.5"
                />
              </g>
            ))}

          {/* 3. DEVOTIONAL: Sacred Sri Yantra Star Lattice */}
          {cfg.mood === "devotional" &&
            rays24.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M250 20 L278 96 L250 162 L222 96 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.0"
                  fill={cfg.fill}
                />
                <circle cx="250" cy="218" r="3.2" fill={startColor} />
              </g>
            ))}

          {/* 4. MELODY: Ethereal Harmonic Wave Loops */}
          {cfg.mood === "melody" &&
            rays24.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M250 18 Q282 66 250 114 T250 162"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.1"
                  fill="none"
                />
                <circle cx="250" cy="12" r="3" fill={startColor} />
              </g>
            ))}

          {/* 5. SAD: Moonlight Crescent Arcs & Weeping Crystals */}
          {cfg.mood === "sad" &&
            rays32.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M232 36 A36 36 0 0 1 268 36"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <line
                  x1="250"
                  y1="162"
                  x2="250"
                  y2="202"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.6"
                  opacity="0.8"
                />
              </g>
            ))}
        </svg>
      </div>
    </div>
  );
};
