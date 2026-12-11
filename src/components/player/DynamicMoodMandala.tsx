import React, { useEffect, useRef, useMemo } from "react";
import { getAudioAnalyser } from "../../hooks/usePlayerStore";

export type MoodType = "kuthu" | "romantic" | "devotional" | "melody" | "sad";

interface TrackMoodInput {
  mood?: string | string[];
  genre?: string;
  album?: string;
  title?: string;
  artist?: string;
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
    end: "#991b1b", // Vibrant Red
    fill: "rgba(239, 68, 68, 0.18)",
    durationSec: 12,
  },
  romantic: {
    mood: "romantic",
    label: "Romantic",
    emoji: "❤️",
    start: "#fbcfe8",
    mid: "#ec4899",
    end: "#9d174d", // Vibrant Pink
    fill: "rgba(236, 72, 153, 0.16)",
    durationSec: 24,
  },
  devotional: {
    mood: "devotional",
    label: "Devotional",
    emoji: "✨",
    start: "#fef08a",
    mid: "#f59e0b",
    end: "#78350f", // Golden Temple
    fill: "rgba(245, 158, 11, 0.18)",
    durationSec: 32,
  },
  melody: {
    mood: "melody",
    label: "Melody",
    emoji: "🍃",
    start: "#bae6fd",
    mid: "#3b82f6",
    end: "#1e3a8a", // Pure Blue
    fill: "rgba(59, 130, 246, 0.16)",
    durationSec: 22,
  },
  sad: {
    mood: "sad",
    label: "Emotional",
    emoji: "🌧️",
    start: "#e2e8f0",
    mid: "#6366f1",
    end: "#312e81", // Deep Sad Indigo / Slate
    fill: "rgba(99, 102, 241, 0.14)",
    durationSec: 36,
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

  const svgRef = useRef<SVGSVGElement | null>(null);
  const auraRef = useRef<SVGCircleElement | null>(null);
  const beatPulseRef = useRef<number>(0);
  const lastBeatRef = useRef<number>(0);
  const energyHistoryRef = useRef<number[]>(new Array(25).fill(0));
  const animRef = useRef<number | null>(null);

  // Pure Beat-Only Transient Pop Loop (Zero continuous swelling; spins smoothly, pops on beat)
  useEffect(() => {
    if (!visible) return;
    const freqData = new Uint8Array(128);
    const startPerf = performance.now();

    const updatePulse = (timestamp: number) => {
      animRef.current = requestAnimationFrame(updatePulse);
      const analyser = getAudioAnalyser();

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);

        let bassSum = 0;
        for (let i = 0; i < 7; i++) bassSum += freqData[i];
        const currentBass = bassSum / (7 * 255);

        const history = energyHistoryRef.current;
        const avgBass = history.reduce((a, b) => a + b, 0) / (history.length || 1);
        history.push(currentBass);
        if (history.length > 25) history.shift();

        // Strict Beat Trigger: Pops only on beat transient spikes
        if (isPlaying && currentBass > avgBass * 1.32 && currentBass > 0.22 && timestamp - lastBeatRef.current > 140) {
          lastBeatRef.current = timestamp;
          beatPulseRef.current = 1.0; // Sharp pop on beat!
        } else {
          beatPulseRef.current *= 0.68; // Rapid decay back to 0 (just spinning)
        }
      } else if (isPlaying) {
        const elapsed = (timestamp - startPerf) * 0.001;
        const beatPhase = (elapsed * (116 / 60)) % 1;
        if (beatPhase < 0.12 && timestamp - lastBeatRef.current > 220) {
          lastBeatRef.current = timestamp;
          beatPulseRef.current = 1.0;
        } else {
          beatPulseRef.current *= 0.7;
        }
      } else {
        beatPulseRef.current *= 0.85;
      }

      const beatVal = beatPulseRef.current;
      const scale = 1 + beatVal * 0.32; // Exactly 1.0 when no beat, pops on beat hits
      const opacity = 0.88 + beatVal * 0.12;

      if (svgRef.current) {
        svgRef.current.style.transform = `scale(${scale})`;
        svgRef.current.style.opacity = String(opacity);
      }
      if (auraRef.current) {
        const auraScale = 1 + beatVal * 0.4;
        auraRef.current.style.transform = `scale(${auraScale})`;
        auraRef.current.style.opacity = String(0.3 + beatVal * 0.5);
      }
    };

    animRef.current = requestAnimationFrame(updatePulse);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [visible, isPlaying]);

  if (!visible) return null;

  const gradId = `yazh-mood-grad-${cfg.mood}`;
  const glowId = `glow-${cfg.mood}`;
  const rays16 = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const rays24 = Array.from({ length: 24 }, (_, i) => i * 15);
  const dots48 = Array.from({ length: 48 }, (_, i) => i * 7.5);
  const stardust20 = Array.from({ length: 20 }, (_, i) => i * 18);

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
          ref={svgRef}
          key={cfg.mood}
          viewBox="0 0 500 500"
          width="100%"
          height="100%"
          fill="none"
          className="yazh-mood-mandala-svg transition-transform duration-75"
          style={{ willChange: "transform, opacity", transformOrigin: "50% 50%" }}
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={cfg.start} />
              <stop offset="50%" stopColor={cfg.mid} />
              <stop offset="100%" stopColor={cfg.end} />
            </linearGradient>

            <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={cfg.mid} stopOpacity="0.5" />
              <stop offset="100%" stopColor={cfg.end} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Live Beat-Reactive Glowing Aura Background */}
          <circle
            ref={auraRef}
            cx="250"
            cy="250"
            r="240"
            fill={`url(#${glowId})`}
            style={{ willChange: "transform, opacity", transformOrigin: "50% 50%" }}
          />

          {/* Concentric Sacred Geometry Rings */}
          <circle cx="250" cy="250" r="232" stroke={`url(#${gradId})`} strokeWidth="2.2" opacity="0.9" />
          <circle cx="250" cy="250" r="204" stroke={`url(#${gradId})`} strokeWidth="1.5" strokeDasharray="6 6" opacity="0.75" />
          <circle cx="250" cy="250" r="176" stroke={`url(#${gradId})`} strokeWidth="1.8" opacity="0.8" />
          <circle cx="250" cy="250" r="142" stroke={`url(#${gradId})`} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.7" />

          {/* Outer Ring Bead Sparkles */}
          {dots48.map((deg) => (
            <circle
              key={`dot-${deg}`}
              cx="250"
              cy="28"
              r="2.2"
              fill={cfg.start}
              opacity="0.95"
              transform={`rotate(${deg} 250 250)`}
            />
          ))}

          {/* Floating Stardust Embers */}
          {stardust20.map((deg, idx) => (
            <circle
              key={`star-${deg}`}
              cx={250 + (idx % 2 === 0 ? 210 : 185)}
              cy={250 + (idx % 3 === 0 ? -190 : 170)}
              r={idx % 3 === 0 ? 2 : 1.5}
              fill={cfg.start}
              opacity="0.7"
              transform={`rotate(${deg * 1.5} 250 250)`}
            />
          ))}

          {/* 1. KUTHU / DANCE (RED): Sunburst Blades & Rays */}
          {cfg.mood === "kuthu" &&
            rays16.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <polygon
                  points="250,14 268,92 250,162 232,92"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.2"
                  fill={cfg.fill}
                />
                <circle cx="250" cy="8" r="3.8" fill={cfg.start} />
              </g>
            ))}

          {/* 2. ROMANTIC (PINK): Layered Lotus Petals */}
          {cfg.mood === "romantic" &&
            rays16.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M250 18 C286 60, 286 116, 250 162 C214 116, 214 60, 250 18 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.0"
                  fill={cfg.fill}
                />
                <path
                  d="M250 52 C270 82, 270 120, 250 148 C230 120, 230 82, 250 52 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.4"
                />
              </g>
            ))}

          {/* 3. DEVOTIONAL (GOLDEN): Sacred Yantra Geometry */}
          {cfg.mood === "devotional" &&
            rays24.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M250 22 L276 92 L250 162 L224 92 Z"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.9"
                  fill={cfg.fill}
                />
                <circle cx="250" cy="216" r="3" fill={cfg.start} />
              </g>
            ))}

          {/* 4. MELODY (BLUE): Flowing Wave Loops */}
          {cfg.mood === "melody" &&
            rays24.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M250 20 Q280 66 250 112 T250 162"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.0"
                  fill="none"
                />
                <circle cx="250" cy="14" r="3" fill={cfg.start} />
              </g>
            ))}

          {/* 5. SAD (DEEP INDIGO/SLATE): Moonlight Crescent Arcs */}
          {cfg.mood === "sad" &&
            rays16.map((deg) => (
              <g key={deg} transform={`rotate(${deg} 250 250)`}>
                <path
                  d="M230 38 A35 35 0 0 1 270 38"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <line
                  x1="250"
                  y1="162"
                  x2="250"
                  y2="198"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.5"
                  opacity="0.75"
                />
              </g>
            ))}
        </svg>
      </div>
    </div>
  );
};
