import React, { useEffect, useRef, useMemo } from "react";
import { getAudioAnalyser } from "../../hooks/usePlayerStore";

export type MoodType = "romance" | "sad" | "calm" | "energetic" | "mass" | "cinematic" | "festive";

export interface MoodVisualProfile {
  mood: MoodType;
  label: string;
  emoji: string;
  motif: "lotus" | "petals" | "starburst" | "minimal" | "droplets" | "ornamental";
  strokeColor: string;
  secondaryStroke: string;
  glowColor: string;
  palette: string[]; // Rich multi-stop palette for petals & fills
  speed: number;
  description: string;
}

export const MOOD_PROFILES: Record<MoodType, MoodVisualProfile> = {
  romance: {
    mood: "romance",
    label: "Romantic",
    emoji: "❤️",
    motif: "petals",
    strokeColor: "#fb7185", // Pink / Rose-gold stroke
    secondaryStroke: "#f472b6",
    glowColor: "rgba(244, 63, 94, 0.75)",
    palette: ["#fb7185", "#f472b6", "#e879f9", "#fda4af", "#fbcfe8"], // Pink, purple, rose-gold palette
    speed: 1.0,
    description: "Pink, purple, rose-gold palette; soft lotus petals; smooth flowing movement",
  },
  sad: {
    mood: "sad",
    label: "Sad / Emotional",
    emoji: "🌧️",
    motif: "droplets",
    strokeColor: "#60a5fa", // Deep blue & violet
    secondaryStroke: "#818cf8",
    glowColor: "rgba(99, 102, 241, 0.7)",
    palette: ["#3b82f6", "#6366f1", "#8b5cf6", "#1e3a8a", "#93c5fd"], // Deep blue and violet palette
    speed: 0.5,
    description: "Deep blue and violet palette; long elegant petals; slow breathing animation",
  },
  calm: {
    mood: "calm",
    label: "Calm & Serene",
    emoji: "🍃",
    motif: "minimal",
    strokeColor: "#38bdf8", // Blue-white
    secondaryStroke: "#ffffff",
    glowColor: "rgba(56, 189, 248, 0.65)",
    palette: ["#38bdf8", "#60a5fa", "#93c5fd", "#e0f2fe", "#ffffff"], // Blue-white palette
    speed: 0.7,
    description: "Minimal sacred geometry; blue-white palette; gentle floating motion",
  },
  energetic: {
    mood: "energetic",
    label: "Energetic Hype",
    emoji: "⚡",
    motif: "starburst",
    strokeColor: "#22c55e", // Neon colors
    secondaryStroke: "#06b6d4",
    glowColor: "rgba(34, 197, 94, 0.85)",
    palette: ["#22c55e", "#06b6d4", "#ec4899", "#a855f7", "#38bdf8"], // Neon colors
    speed: 2.3,
    description: "Neon colors; complex geometric designs; fast rhythmic transformations",
  },
  mass: {
    mood: "mass",
    label: "Mass / Hype",
    emoji: "🔥",
    motif: "starburst",
    strokeColor: "#f59e0b", // Gold, red, orange
    secondaryStroke: "#ef4444",
    glowColor: "rgba(249, 115, 22, 0.9)",
    palette: ["#f59e0b", "#fbbf24", "#ef4444", "#f97316", "#dc2626"], // Gold, red, orange colors
    speed: 2.6,
    description: "Gold, red, orange colors; powerful sun-like mandala; strong pulse effects",
  },
  cinematic: {
    mood: "cinematic",
    label: "Cinematic Epic",
    emoji: "🎬",
    motif: "ornamental",
    strokeColor: "#fde047", // Gold and royal blue
    secondaryStroke: "#3b82f6",
    glowColor: "rgba(250, 204, 21, 0.85)",
    palette: ["#fde047", "#f59e0b", "#3b82f6", "#1e40af", "#60a5fa"], // Gold and royal blue palette
    speed: 1.2,
    description: "Highly detailed sacred geometry; gold and royal blue palette; grand blooming animations",
  },
  festive: {
    mood: "festive",
    label: "Festive Vibes",
    emoji: "✨",
    motif: "lotus",
    strokeColor: "#fbbf24",
    secondaryStroke: "#f59e0b",
    glowColor: "rgba(245, 158, 11, 0.75)",
    palette: ["#fbbf24", "#f59e0b", "#d97706", "#b45309", "#fef3c7"],
    speed: 1.2,
    description: "Golden sacred mandala with rich spiritual resonance",
  },
};

export function detectSongMood(song?: any): MoodVisualProfile {
  const moodTags = Array.isArray(song?.mood) ? song.mood.join(' ').toLowerCase() : typeof song?.mood === 'string' ? song.mood.toLowerCase() : '';
  const text = `${moodTags} ${song?.title || ''} ${song?.album || ''} ${song?.artist || ''} ${song?.genre || ''}`.toLowerCase();

  if (/mass|action|beat|kuthu|fast|rage|rowdy|temple|workout|energy|hero|entry|dance|party|hype/i.test(text)) {
    return MOOD_PROFILES.mass;
  }
  if (/romance|melody|love|kadhal|duet|soft|sweet|vaa kannamma|chudithar|poovellam|kan irandil|kanaa|heart/i.test(text)) {
    return MOOD_PROFILES.romance;
  }
  if (/sad|emotional|pathos|heartbreak|melancholy|deep|lonely|pain|tears|crying/i.test(text)) {
    return MOOD_PROFILES.sad;
  }
  if (/calm|relax|ambient|lofi|peace|sleep|serene|nature|meditation|zen|heal|chill/i.test(text)) {
    return MOOD_PROFILES.calm;
  }
  if (/cinematic|orchestral|epic|grand|symphony|score|theme|trailer|hansi|rahman|anirudh/i.test(text)) {
    return MOOD_PROFILES.cinematic;
  }
  if (/energy|electronic|edm|synth|electro|bass|rock|fast/i.test(text)) {
    return MOOD_PROFILES.energetic;
  }

  return MOOD_PROFILES.festive;
}

interface MoodAdaptiveMandalaVisualizerProps {
  visible: boolean;
  isPlaying: boolean;
  song: any;
  intensity?: number;
  rotationSpeed?: number;
}

export const MoodAdaptiveMandalaVisualizer: React.FC<MoodAdaptiveMandalaVisualizerProps> = ({
  visible,
  isPlaying,
  song,
  intensity = 1.0,
  rotationSpeed = 1.0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<number | null>(null);
  const bassSmoothRef = useRef<number>(0);
  const beatPulseRef = useRef<number>(0);
  const lastBeatTimeRef = useRef<number>(0);
  const energyHistoryRef = useRef<number[]>(new Array(30).fill(0));

  const profile = useMemo(() => detectSongMood(song), [song]);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 500);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 500);

    const handleResize = () => {
      if (!canvas || !canvas.parentElement) return;
      width = canvas.width = canvas.parentElement.clientWidth;
      height = canvas.height = canvas.parentElement.clientHeight;
    };
    window.addEventListener("resize", handleResize);

    const freqData = new Uint8Array(128);

    let angle1 = 0;
    let angle2 = 0;

    const render = (timestamp: number) => {
      animRef.current = requestAnimationFrame(render);
      ctx.clearRect(0, 0, width, height);

      const analyser = getAudioAnalyser();
      let bass = 0;
      let mid = 0;
      let high = 0;

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);

        // Bass bins (0-7)
        let bassSum = 0;
        for (let i = 0; i < 8; i++) bassSum += freqData[i];
        bass = bassSum / (8 * 255);

        // Vocals/Mids (8-45)
        let midSum = 0;
        for (let i = 8; i < 46; i++) midSum += freqData[i];
        mid = midSum / (38 * 255);

        // Highs/Snares (46-127)
        let highSum = 0;
        for (let i = 46; i < 128; i++) highSum += freqData[i];
        high = highSum / (82 * 255);
      } else {
        // Living breathing / floating animation when muted or paused
        const t = timestamp * 0.001;
        const breathSpeed = profile.mood === "sad" ? 0.4 : profile.mood === "calm" ? 0.5 : 1.0;
        bass = 0.06 + 0.05 * Math.sin(t * breathSpeed);
        mid = 0.1 + 0.06 * Math.cos(t * breathSpeed * 1.1);
        high = 0.03;
      }

      bassSmoothRef.current += (bass - bassSmoothRef.current) * 0.2;
      const bassEnergy = bassSmoothRef.current * intensity;

      // Real-time Beat & Pulse Detection
      const history = energyHistoryRef.current;
      const avgEnergy = history.reduce((a, b) => a + b, 0) / (history.length || 1);
      history.push(bass);
      if (history.length > 30) history.shift();

      const threshold = profile.mood === "mass" ? 1.2 : profile.mood === "energetic" ? 1.25 : 1.35;
      if (isPlaying && bass > avgEnergy * threshold && bass > 0.28 && timestamp - lastBeatTimeRef.current > 180) {
        lastBeatTimeRef.current = timestamp;
        beatPulseRef.current = profile.mood === "mass" ? 1.35 : 1.0;
      } else {
        beatPulseRef.current *= profile.mood === "sad" ? 0.9 : 0.83;
      }

      const beatVal = beatPulseRef.current;
      const scaleMultiplier = profile.mood === "mass" ? 0.45 : profile.mood === "cinematic" ? 0.38 : profile.mood === "calm" ? 0.22 : 0.35;
      const mandalaScale = 1 + bassEnergy * scaleMultiplier + beatVal * (profile.mood === "mass" ? 0.42 : 0.3);

      const cx = width / 2;
      const cy = height / 2;
      const baseRadius = Math.min(width, height) * 0.38;
      const radius = baseRadius * mandalaScale;

      ctx.save();
      ctx.translate(cx, cy);

      // --- MOOD-ADAPTIVE PALETTES & ARTISTIC PETAL STYLES ---

      const palette = profile.palette;

      if (profile.mood === "calm") {
        // Calm: Minimal sacred geometry, Blue-white palette, gentle floating motion
        angle1 += 0.0004 * rotationSpeed;
        ctx.rotate(angle1);
        ctx.strokeStyle = palette[0];
        ctx.lineWidth = 1.3;
        ctx.globalAlpha = 0.85;

        for (let r = 0.3; r <= 1.0; r += 0.25) {
          ctx.beginPath();
          ctx.arc(0, 0, radius * r, 0, Math.PI * 2);
          ctx.stroke();
        }

        const calmRays = 12;
        for (let i = 0; i < calmRays; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / calmRays);
          ctx.beginPath();
          ctx.moveTo(0, -radius * 0.3);
          ctx.lineTo(0, -radius * 0.95);
          ctx.strokeStyle = palette[1];
          ctx.lineWidth = 1.1;
          ctx.globalAlpha = 0.6;
          ctx.stroke();
          ctx.restore();
        }
      } else if (profile.mood === "sad") {
        // Sad: Deep blue and violet palette, long elegant petals, slow breathing animation
        const slowBreath = 0.0003 + 0.0002 * Math.sin(timestamp * 0.001);
        angle1 += slowBreath * rotationSpeed;
        ctx.rotate(angle1);

        const elegantPetals = 20;
        for (let i = 0; i < elegantPetals; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / elegantPetals);
          ctx.beginPath();
          ctx.moveTo(0, -radius * 0.3);
          ctx.bezierCurveTo(
            14, -radius * 0.65,
            18, -radius * 0.95,
            0, -radius * 1.28 // Long elegant teardrop petals
          );
          ctx.bezierCurveTo(
            -18, -radius * 0.95,
            -14, -radius * 0.65,
            0, -radius * 0.3
          );
          ctx.strokeStyle = palette[0];
          ctx.lineWidth = 1.5;
          ctx.fillStyle = palette[1] + "40"; // Violet/blue gradient fill tint
          ctx.globalAlpha = 0.8;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (profile.mood === "romance") {
        // Romantic: Pink, purple, rose-gold palette, soft lotus petals, smooth flowing movement
        angle1 += (profile.speed * 0.001 + bassEnergy * 0.002) * rotationSpeed;
        ctx.rotate(angle1);

        const lotusPetals = 32;
        for (let i = 0; i < lotusPetals; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / lotusPetals);
          ctx.beginPath();
          ctx.moveTo(0, -radius * 0.4);
          ctx.bezierCurveTo(
            20, -radius * 0.7,
            20, -radius * 1.0,
            0, -radius * 1.15 // Soft lotus petals in pink, purple, rose-gold
          );
          ctx.bezierCurveTo(
            -20, -radius * 1.0,
            -20, -radius * 0.7,
            0, -radius * 0.4
          );
          ctx.strokeStyle = palette[0]; // Pink stroke
          ctx.lineWidth = 1.7;
          ctx.fillStyle = palette[2] + "50"; // Purple/rose-gold fill tint
          ctx.globalAlpha = 0.88;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (profile.mood === "mass") {
        // Mass/Hype: Gold, red, orange colors, powerful sun-like mandala, strong pulse effects
        angle1 -= (profile.speed * 0.0025 + bassEnergy * 0.006 + beatVal * 0.012) * rotationSpeed;
        ctx.rotate(angle1);

        const sunRays = 48; // Powerful sun-like mandala
        for (let i = 0; i < sunRays; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / sunRays);
          ctx.beginPath();
          ctx.moveTo(0, -radius * 0.38);
          ctx.lineTo(7, -radius * 0.8);
          ctx.lineTo(0, -radius * 1.26); // Sun-like solar ray
          ctx.lineTo(-7, -radius * 0.8);
          ctx.closePath();
          ctx.strokeStyle = palette[0]; // Gold/orange stroke
          ctx.lineWidth = 2.1;
          ctx.fillStyle = palette[2] + (Math.round((0.4 + beatVal * 0.5) * 255)).toString(16); // Red/orange pulse fill
          ctx.globalAlpha = 0.95;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (profile.mood === "energetic") {
        // Energetic: Neon colors, complex geometric designs, fast rhythmic transformations
        angle1 += (profile.speed * 0.003 + bassEnergy * 0.005 + beatVal * 0.01) * rotationSpeed;
        ctx.rotate(angle1);

        const complexGeo = 36;
        for (let i = 0; i < complexGeo; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / complexGeo);
          ctx.beginPath();
          ctx.moveTo(0, -radius * 0.35);
          ctx.lineTo(14, -radius * 0.75);
          ctx.lineTo(0, -radius * 1.18);
          ctx.lineTo(-14, -radius * 0.75);
          ctx.closePath();
          ctx.strokeStyle = palette[i % palette.length]; // Neon colors cycle
          ctx.lineWidth = 1.9;
          ctx.fillStyle = palette[(i + 1) % palette.length] + "50";
          ctx.globalAlpha = 0.92;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // Cinematic / Festive: Highly detailed sacred geometry, gold and royal blue palette, grand blooming animations
        angle1 += (profile.speed * 0.0015 + bassEnergy * 0.002) * rotationSpeed;
        ctx.rotate(angle1);

        const grandPetals = 40;
        for (let i = 0; i < grandPetals; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / grandPetals);
          ctx.beginPath();
          ctx.moveTo(0, -radius * 0.45);
          ctx.bezierCurveTo(
            16, -radius * 0.75,
            24, -radius * 1.05,
            0, -radius * 1.2 // Grand blooming gold & royal blue geometry
          );
          ctx.bezierCurveTo(
            -24, -radius * 1.05,
            -16, -radius * 0.75,
            0, -radius * 0.45
          );
          ctx.strokeStyle = palette[0]; // Gold stroke
          ctx.lineWidth = 1.8;
          ctx.fillStyle = palette[2] + "45"; // Royal blue fill tint
          ctx.globalAlpha = 0.9;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Inner Concentric Rings using secondary palette colors
      ctx.strokeStyle = palette[1];
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.85;

      const innerRings = [0.7, 0.5, 0.3];
      for (const r of innerRings) {
        ctx.beginPath();
        ctx.arc(0, 0, radius * r, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore(); // restore translate cx, cy
    };

    animRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [visible, isPlaying, intensity, rotationSpeed, profile]);

  if (!visible) return null;

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none z-10 flex items-center justify-center">
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{
          opacity: 0.98,
          filter: `drop-shadow(0 0 32px ${profile.glowColor})`,
        }}
      />
    </div>
  );
};
