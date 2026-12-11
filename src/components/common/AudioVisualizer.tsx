import React, { useEffect, useRef } from 'react';
import { getAudioAnalyser } from '../../hooks/usePlayerStore';

export const AudioVisualizer: React.FC<{ className?: string; height?: number; barCount?: number }> = ({
  className = '',
  height = 64,
  barCount = 32,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = barCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animId = requestAnimationFrame(draw);
      const analyser = getAudioAnalyser();
      if (!analyser) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      analyser.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const width = canvas.width;
      const h = canvas.height;
      const barWidth = (width / bufferLength) * 1.2;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * h;

        const gradient = ctx.createLinearGradient(0, h, 0, 0);
        gradient.addColorStop(0, 'rgba(16, 185, 129, 0.2)');
        gradient.addColorStop(0.5, 'rgba(16, 185, 129, 0.8)');
        gradient.addColorStop(1, 'rgba(52, 211, 153, 1)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        const rx = x;
        const ry = h - barHeight;
        const rw = Math.max(1, barWidth - 2);
        const rh = Math.max(0, barHeight);
        ctx.fillRect(rx, ry, rw, rh);

        x += barWidth + 2;
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [barCount]);

  return (
    <canvas
      ref={canvasRef}
      width={300}
      height={height}
      className={`w-full pointer-events-none ${className}`}
    />
  );
};
