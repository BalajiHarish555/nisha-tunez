import React, { useEffect, useRef } from "react";
import { getAudioAnalyser } from "../../hooks/usePlayerStore";

export type ColorMode = "album" | "dynamic" | "neon" | "cinematic" | "golden" | "romance" | "festive";

interface SacredMandalaVisualizerProps {
  visible: boolean;
  isPlaying: boolean;
  intensity?: number;
  rotationSpeed?: number;
  colorMode?: ColorMode;
}

export const SacredMandalaVisualizer: React.FC<SacredMandalaVisualizerProps> = ({
  visible,
  isPlaying,
  intensity = 1.0,
  rotationSpeed = 1.0,
  colorMode = "golden",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<number | null>(null);
  
  // Physics & beat tracking refs for real-time reactivity
  const bassSmoothRef = useRef<number>(0);
  const beatPulseRef = useRef<number>(0);
  const lastBeatTimeRef = useRef<number>(0);
  const energyHistoryRef = useRef<number[]>(new Array(30).fill(0));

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
    let angle3 = 0;
    let angle4 = 0;
    let angle5 = 0;
    let angle6 = 0;

    const render = (timestamp: number) => {
      animRef.current = requestAnimationFrame(render);
      ctx.clearRect(0, 0, width, height);

      const analyser = getAudioAnalyser();
      let bass = 0;
      let mid = 0;
      let high = 0;
      let rms = 0;

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);

        // RMS Volume & Frequency bands
        let sumSq = 0;
        for (let i = 0; i < freqData.length; i++) {
          const norm = freqData[i] / 255;
          sumSq += norm * norm;
        }
        rms = Math.sqrt(sumSq / freqData.length);

        // Bass (20Hz - 250Hz -> bins 0 to 7)
        let bassSum = 0;
        for (let i = 0; i < 8; i++) bassSum += freqData[i];
        bass = bassSum / (8 * 255);

        // Vocals / Mids (250Hz - 4kHz -> bins 8 to 45)
        let midSum = 0;
        for (let i = 8; i < 46; i++) midSum += freqData[i];
        mid = midSum / (38 * 255);

        // Highs / Snares / Hi-Hats (4kHz+ -> bins 46 to 127)
        let highSum = 0;
        for (let i = 46; i < 128; i++) highSum += freqData[i];
        high = highSum / (82 * 255);
      } else {
        // Muted / Paused resting state (almost zero movement)
        bass = 0.02;
        mid = 0.02;
        high = 0.01;
        rms = 0.02;
      }

      // Smooth bass energy tracking
      bassSmoothRef.current += (bass - bassSmoothRef.current) * 0.2;
      const bassEnergy = bassSmoothRef.current * intensity;

      // Real-time Beat Detection Algorithm (Instant Kick response)
      const history = energyHistoryRef.current;
      const avgEnergy = history.reduce((a, b) => a + b, 0) / history.length;
      history.push(bass);
      if (history.length > 30) history.shift();

      let isBeat = false;
      if (isPlaying && bass > avgEnergy * 1.35 && bass > 0.35 && timestamp - lastBeatTimeRef.current > 200) {
        lastBeatTimeRef.current = timestamp;
        isBeat = true;
        beatPulseRef.current = 1.0; // Full beat hit
      } else {
        beatPulseRef.current *= 0.82; // Smooth decay between beats
      }

      const beatVal = beatPulseRef.current;

      // Music Mapping: Scale, Rotation, Glow
      const mandalaScale = 1 + bassEnergy * 0.3 + beatVal * 0.28;
      const glowStrength = 15 + bassEnergy * 45 + beatVal * 35;

      // Dynamic Color Flow based on vocals & energy
      let baseHue = 38; // Gold
      let secondaryHue = 28; // Amber
      if (rms > 0.4 || beatVal > 0.6) {
        baseHue = 16; // Fiery Drop / Red-Orange
        secondaryHue = 340; // Crimson explosion
      } else if (mid > 0.3) {
        baseHue = 315; // Vocal blossom / Magenta
        secondaryHue = 260; // Violet
      }

      const primaryColor = `hsl(${baseHue}, 90%, 74%)`;
      const secondaryColor = `hsl(${baseHue + 15}, 85%, 62%)`;
      const strokeColor = `hsl(${baseHue}, 95%, 82%)`;
      const glowColor = `hsla(${baseHue}, 95%, 68%, ${0.55 + bassEnergy * 0.4 + beatVal * 0.4})`;

      const cx = width / 2;
      const cy = height / 2;
      const baseRadius = Math.min(width, height) * 0.37;
      const radius = baseRadius * mandalaScale;

      ctx.save();
      ctx.translate(cx, cy);

      // --- 6 CONCENTRIC SACRED LAYERS ---

      // LAYER 6: Outer Decorative Ring (Concentric Ring 1)
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.6 + beatVal * 1.2;
      ctx.globalAlpha = 0.85;

      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.14, 0, Math.PI * 2);
      ctx.stroke();

      // Dashed ring (Concentric Ring 2)
      ctx.lineWidth = 1.3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.04, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ring 3
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
      ctx.stroke();

      // Ring 4
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      // Ring 5
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.46, 0, Math.PI * 2);
      ctx.stroke();

      // Ring 6 (Core)
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
      ctx.stroke();

      // --- LAYER 5: 48 Outer Lotus Petals (Bass & Kick Explosion) ---
      const rotSpd1 = (0.001 + bassEnergy * 0.002 + beatVal * 0.004) * rotationSpeed;
      angle1 += (isPlaying ? rotSpd1 : 0.0005);
      ctx.save();
      ctx.rotate(angle1);
      const petals48 = 48;
      for (let i = 0; i < petals48; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / petals48);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.6);
        const petalPull = 12 * (1 + bassEnergy * 0.6 + beatVal * 0.4);
        ctx.bezierCurveTo(
          petalPull, -radius * 0.82,
          petalPull, -radius * (0.98 + beatVal * 0.1),
          0, -radius * 1.12
        );
        ctx.bezierCurveTo(
          -petalPull, -radius * (0.98 + beatVal * 0.1),
          -petalPull, -radius * 0.78,
          0, -radius * 0.6
        );
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.5 + beatVal * 0.8;
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = 0.4 + bassEnergy * 0.3;
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.stroke();

        // High frequency sparkle bead on snare/hi-hats
        if (high > 0.2) {
          ctx.beginPath();
          ctx.arc(0, -radius * 1.15, 2.5 + high * 3, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();

      // --- LAYER 4: 36 Radial Geometric Rays ---
      angle2 -= (0.002 + mid * 0.003) * rotationSpeed;
      ctx.save();
      ctx.rotate(angle2);
      const rays36 = 36;
      for (let i = 0; i < rays36; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / rays36);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.45);
        ctx.lineTo(0, -radius * 0.98);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.0;
        ctx.globalAlpha = 0.55;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // --- LAYER 3: 24 Middle Lotus Layers (Vocal flow) ---
      angle3 += (0.003 + mid * 0.005) * rotationSpeed;
      ctx.save();
      ctx.rotate(angle3);
      const petals24 = 24;
      for (let i = 0; i < petals24; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / petals24);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.32);
        const midPull = 16 * (1 + mid * 0.5);
        ctx.bezierCurveTo(
          midPull, -radius * 0.5,
          midPull, -radius * 0.72,
          0, -radius * 0.82
        );
        ctx.bezierCurveTo(
          -midPull, -radius * 0.72,
          -midPull, -radius * 0.5,
          0, -radius * 0.32
        );
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.8;
        ctx.fillStyle = secondaryColor;
        ctx.globalAlpha = 0.45;
        ctx.fill();
        ctx.globalAlpha = 0.95;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // --- LAYER 2: 16 Inner Geometric Star Core ---
      angle4 -= (0.005 + high * 0.006) * rotationSpeed;
      ctx.save();
      ctx.rotate(angle4);
      const petals16 = 16;
      for (let i = 0; i < petals16; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / petals16);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.16);
        ctx.lineTo(10 * (1 + high * 0.4), -radius * 0.35);
        ctx.lineTo(0, -radius * 0.52);
        ctx.lineTo(-10 * (1 + high * 0.4), -radius * 0.35);
        ctx.closePath();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.8;
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = 0.6;
        ctx.fill();
        ctx.globalAlpha = 1.0;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      ctx.restore(); // restore translate cx, cy
    };

    animRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [visible, isPlaying, intensity, rotationSpeed]);

  if (!visible) return null;

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-10"
      style={{
        opacity: 0.95,
        filter: `drop-shadow(0 0 25px rgba(245, 158, 11, 0.75))`,
      }}
    />
  );
};
