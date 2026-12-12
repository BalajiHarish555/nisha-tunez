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
      className="cover-mandala-stage"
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
        <div className="mandala-ring">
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
        className="album-cover"
      />
    </div>
  );
};
