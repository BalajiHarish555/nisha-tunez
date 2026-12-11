import React from "react";
import { MoodAdaptiveMandalaVisualizer } from "./MoodAdaptiveMandalaVisualizer";
import { usePlayerStore } from "../../hooks/usePlayerStore";
import { useSettingsStore } from "../../hooks/useSettingsStore";

interface CoverWithMandalaProps {
  coverUrl: string;
  title: string;
  showMandala?: boolean;
  song?: any;
}

export const CoverWithMandala: React.FC<CoverWithMandalaProps> = ({
  coverUrl,
  title,
  showMandala = true,
  song,
}) => {
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const intensity = useSettingsStore((s: any) => s.mandalaIntensity ?? 1.0);
  const speed = useSettingsStore((s: any) => s.mandalaSpeed ?? 1.0);
  const activeSong = song || currentSong || { title };

  return (
    <div
      style={{
        position: "relative",
        width: 440,
        height: 440,
        maxWidth: "92vw",
        maxHeight: "92vw",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "visible",
        isolation: "isolate",
        margin: "0 auto",
      }}
    >
      {showMandala && (
        <div
          style={{
            position: "absolute",
            inset: "-40px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1,
            pointerEvents: "none",
          }}
        >
          <MoodAdaptiveMandalaVisualizer
            visible={true}
            isPlaying={isPlaying}
            song={activeSong}
            intensity={intensity}
            rotationSpeed={speed}
          />
        </div>
      )}

      <img
        src={coverUrl}
        alt={title}
        style={{
          position: "relative",
          zIndex: 2,
          width: 240,
          height: 240,
          borderRadius: 20,
          objectFit: "cover",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.75)",
        }}
      />
    </div>
  );
};
