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
      className="relative w-[230px] h-[230px] mx-auto flex items-center justify-center overflow-hidden rounded-3xl"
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
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none scale-125 opacity-75">
          <DynamicMoodMandala
            track={activeSong}
            isPlaying={isPlaying}
            visible={true}
          />
        </div>
      )}
      <img
        src={coverUrl}
        alt={title}
        className="relative z-10 w-[176px] h-[176px] rounded-2xl object-cover shadow-[0_20px_50px_rgba(0,0,0,0.85)] border border-white/10"
      />
    </div>
  );
};
