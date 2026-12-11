import React, { useEffect, useRef } from "react";

export type ColorMode = "album" | "dynamic" | "neon" | "cinematic" | "golden" | "romance" | "festive";

interface MandalaVisualizerCanvasProps {
  isPlaying: boolean;
  intensity?: number; // 0.5 to 2.0
  rotationSpeed?: number; // 0.2 to 3.0
  colorMode?: ColorMode;
  analyserNode?: AnalyserNode | null;
}

export const MandalaVisualizerCanvas: React.FC<MandalaVisualizerCanvasProps> = ({
  isPlaying,
  intensity = 1.0,
  rotationSpeed = 1.0,
  colorMode = "golden",
  analyserNode = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const bassSmoothRef = useRef<number>(0);

  useEffect(() => {
    console.log("Mandala mounted");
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

    const render = (timestamp: number) => {
      animFrameRef.current = requestAnimationFrame(render);

      ctx.clearRect(0, 0, width, height);

      let bass = 0;
      let mid = 0;
      let high = 0;

      if (analyserNode && isPlaying) {
        analyserNode.getByteFrequencyData(freqData);
        let bassSum = 0;
        for (let i = 0; i < 8; i++) bassSum += freqData[i];
        bass = bassSum / (8 * 255);

        let midSum = 0;
        for (let i = 8; i < 45; i++) midSum += freqData[i];
        mid = midSum / (37 * 255);

        let highSum = 0;
        for (let i = 45; i < 128; i++) highSum += freqData[i];
        high = highSum / (83 * 255);
      } else {
        // Fallback smooth breathing rotation when paused or no analyser
        const t = timestamp * 0.0015;
        bass = 0.2 + 0.15 * Math.sin(t);
        mid = 0.2 + 0.15 * Math.cos(t * 1.5);
        high = 0.1;
      }

      bassSmoothRef.current += (bass - bassSmoothRef.current) * 0.15;
      const effectiveBass = bassSmoothRef.current * intensity;

      // Color selection
      let primaryColor = "#f59e0b";
      let secondaryColor = "#d97706";
      let strokeColor = "#fef08a";

      if (colorMode === "neon") {
        primaryColor = "#38bdf8";
        secondaryColor = "#f43f5e";
        strokeColor = "#7dd3fc";
      } else if (colorMode === "cinematic") {
        primaryColor = "#a855f7";
        secondaryColor = "#3b82f6";
        strokeColor = "#c084fc";
      } else if (colorMode === "romance") {
        primaryColor = "#fb7185";
        secondaryColor = "#e11d48";
        strokeColor = "#fda4af";
      } else if (colorMode === "album" || colorMode === "dynamic") {
        const hue = (timestamp * 0.015) % 360;
        primaryColor = `hsl(${hue}, 85%, 60%)`;
        secondaryColor = `hsl(${(hue + 40) % 360}, 85%, 50%)`;
        strokeColor = `hsl(${hue}, 90%, 80%)`;
      } else {
        primaryColor = "#f59e0b";
        secondaryColor = "#92400e";
        strokeColor = "#fef08a";
      }

      const cx = width / 2;
      const cy = height / 2;
      const baseRadius = Math.min(width, height) * 0.38;
      const radius = baseRadius * (1 + effectiveBass * 0.12);

      ctx.save();
      ctx.translate(cx, cy);

      // --- CONCENTRIC DECORATIVE RINGS ---
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.0;
      ctx.globalAlpha = 0.85; // Never below 70%

      // Outer ring
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.05, 0, Math.PI * 2);
      ctx.stroke();

      // Dashed ring
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Mid ring
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      // Inner ring
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      // Core ring
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
      ctx.stroke();

      // --- LAYER 1: Outer 24 Symmetrical Petals (Slow Rotation) ---
      angle1 += (0.0015 * rotationSpeed * (isPlaying ? 1 + high * 0.4 : 1));
      ctx.save();
      ctx.rotate(angle1);
      const outerPetals = 24;
      for (let i = 0; i < outerPetals; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / outerPetals);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.52);
        ctx.bezierCurveTo(
          16 * (1 + mid * 0.3), -radius * 0.78,
          16 * (1 + mid * 0.3), -radius * 0.96,
          0, -radius * 1.02
        );
        ctx.bezierCurveTo(
          -16 * (1 + mid * 0.3), -radius * 0.96,
          -16 * (1 + mid * 0.3), -radius * 0.78,
          0, -radius * 0.52
        );
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.8;
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = 0.3;
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.stroke();

        // Outer tip bead
        ctx.beginPath();
        ctx.arc(0, -radius * 1.08, 4.0, 0, Math.PI * 2);
        ctx.fillStyle = strokeColor;
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // --- LAYER 2: Middle 16 Lotus-Inspired Layers (Counter-Rotation) ---
      angle2 -= (0.003 * rotationSpeed * (isPlaying ? 1 + bass * 0.7 : 1));
      ctx.save();
      ctx.rotate(angle2);
      const midPetals = 16;
      for (let i = 0; i < midPetals; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / midPetals);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.32);
        ctx.bezierCurveTo(
          22 * (1 + bass * 0.35), -radius * 0.5,
          22 * (1 + bass * 0.35), -radius * 0.72,
          0, -radius * 0.78
        );
        ctx.bezierCurveTo(
          -22 * (1 + bass * 0.35), -radius * 0.72,
          -22 * (1 + bass * 0.35), -radius * 0.5,
          0, -radius * 0.32
        );
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.0;
        ctx.fillStyle = secondaryColor;
        ctx.globalAlpha = 0.35;
        ctx.fill();
        ctx.globalAlpha = 0.95;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // --- LAYER 3: Inner 12 Intricate Star / Geometric Petals (Fast Rotation) ---
      angle3 += (0.005 * rotationSpeed * (isPlaying ? 1 + high * 0.8 : 1));
      ctx.save();
      ctx.rotate(angle3);
      const innerPetals = 12;
      for (let i = 0; i < innerPetals; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / innerPetals);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.16);
        ctx.lineTo(12 * (1 + mid * 0.2), -radius * 0.36);
        ctx.lineTo(0, -radius * 0.52);
        ctx.lineTo(-12 * (1 + mid * 0.2), -radius * 0.36);
        ctx.closePath();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.8;
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = 0.45;
        ctx.fill();
        ctx.globalAlpha = 1.0;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      ctx.restore(); // restore translate cx, cy
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isPlaying, intensity, rotationSpeed, colorMode, analyserNode]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-10"
      style={{
        opacity: 0.92,
        filter: "drop-shadow(0 0 16px rgba(245, 158, 11, 0.6))",
      }}
    />
  );
};
