import React from "react";
import { useShowMandala } from "./mandalaStore";

export const MandalaSettingsControl: React.FC = () => {
  const { showMandala, setShowMandala } = useShowMandala();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={showMandala}
      onClick={() => setShowMandala((prev) => !prev)}
      style={{
        padding: "6px 14px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: 600,
        cursor: "pointer",
        background: showMandala ? "#f59e0b" : "#27272a",
        color: showMandala ? "#09090b" : "#e4e4e7",
        border: "1px solid rgba(255,255,255,0.15)",
      }}
    >
      {showMandala ? "On" : "Off"}
    </button>
  );
};
