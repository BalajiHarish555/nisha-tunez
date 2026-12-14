import React from "react";
import { useShowMandala } from "./mandalaStore";
import { DynamicMoodMandala } from "./DynamicMoodMandala";
import { usePlayerStore } from "../../hooks/usePlayerStore";

interface NowPlayingArtworkProps {
  coverUrl: string;
  title: string;
  song?: any;
}

export const NowPlayingArtwork: React.FC<NowPlayingArtworkProps> = ({
  coverUrl,
  title,
  song,
}) => {
  const { showMandala } = useShowMandala();
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const activeSong = song || currentSong || { title };

  return (
    <div
      className="relative w-[240px] h-[240px] mx-auto flex items-center justify-center overflow-hidden rounded-3xl shadow-2xl bg-black/40 border border-white/10"
      style={
        {
          "--spin-dur": "24s",
          "--spin-state": isPlaying ? "running" : "paused",
        } as React.CSSProperties
      }
      data-mandala-host={showMandala ? "true" : "false"}
      data-mandala-hidden={String(!showMandala)}
    >
      {showMandala && (
        <>
          <div className="absolute inset-0 bg-gradient-to-radial from-primary/25 via-transparent to-transparent animate-pulse opacity-90 pointer-events-none" />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none scale-135 opacity-90">
            <DynamicMoodMandala
              track={activeSong}
              isPlaying={isPlaying}
              visible={true}
            />
          </div>
        </>
      )}
      <img
        src={coverUrl}
        alt={title}
        className="relative z-10 w-[176px] h-[176px] rounded-2xl object-cover shadow-[0_22px_54px_rgba(0,0,0,0.9)] border border-white/15"
      />
    </div>
  );
};
