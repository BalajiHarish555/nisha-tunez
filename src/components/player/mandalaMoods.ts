export type MandalaMoodKey =
  | "kuthu"
  | "romantic"
  | "devotional"
  | "melody"
  | "sad";

export type MandalaPatternStyle =
  | "sunburst"
  | "lotus"
  | "yantra"
  | "waves"
  | "crescent";

export interface MandalaMoodTheme {
  key: MandalaMoodKey;
  label: string;
  pattern: MandalaPatternStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fillTint: string;
  spinDurationSec: number;
}

export const MANDALA_MOOD_THEMES: Record<MandalaMoodKey, MandalaMoodTheme> = {
  kuthu: {
    key: "kuthu",
    label: "Kuthu / Dance",
    pattern: "sunburst",
    primaryColor: "#fb923c",
    secondaryColor: "#ef4444",
    accentColor: "#fde047",
    fillTint: "rgba(251, 146, 60, 0.12)",
    spinDurationSec: 16,
  },
  romantic: {
    key: "romantic",
    label: "Romantic / Love",
    pattern: "lotus",
    primaryColor: "#f472b6",
    secondaryColor: "#fb7185",
    accentColor: "#fbcfe8",
    fillTint: "rgba(244, 114, 182, 0.12)",
    spinDurationSec: 28,
  },
  devotional: {
    key: "devotional",
    label: "Devotional / Bhakthi",
    pattern: "yantra",
    primaryColor: "#f59e0b",
    secondaryColor: "#d97706",
    accentColor: "#fef08a",
    fillTint: "rgba(245, 158, 11, 0.14)",
    spinDurationSec: 36,
  },
  melody: {
    key: "melody",
    label: "Melody / Feel-Good",
    pattern: "waves",
    primaryColor: "#38bdf8",
    secondaryColor: "#818cf8",
    accentColor: "#bae6fd",
    fillTint: "rgba(56, 189, 248, 0.11)",
    spinDurationSec: 26,
  },
  sad: {
    key: "sad",
    label: "Emotional / Sad",
    pattern: "crescent",
    primaryColor: "#94a3b8",
    secondaryColor: "#6366f1",
    accentColor: "#cbd5e1",
    fillTint: "rgba(148, 163, 184, 0.10)",
    spinDurationSec: 40,
  },
};

export function resolveMandalaMood(track: {
  mood?: string | string[];
  genre?: string;
  title?: string;
  album?: string;
  artist?: string;
}): MandalaMoodKey {
  const moodStr = Array.isArray(track.mood) ? track.mood.join(" ") : (track.mood ?? "");
  const raw = `${moodStr} ${track.genre ?? ""} ${track.title ?? ""} ${track.album ?? ""} ${track.artist ?? ""}`.toLowerCase();

  if (
    raw.includes("kuthu") ||
    raw.includes("manmatha") ||
    raw.includes("dance") ||
    raw.includes("party") ||
    raw.includes("mass") ||
    raw.includes("energy") ||
    raw.includes("beat")
  ) {
    return "kuthu";
  }
  if (
    raw.includes("devotional") ||
    raw.includes("bhakthi") ||
    raw.includes("kavacham") ||
    raw.includes("ganapathy") ||
    raw.includes("saranam") ||
    raw.includes("temple")
  ) {
    return "devotional";
  }
  if (
    raw.includes("romantic") ||
    raw.includes("love") ||
    raw.includes("kadhal") ||
    raw.includes("kaadhal") ||
    raw.includes("melody") ||
    raw.includes("duet")
  ) {
    return "romantic";
  }
  if (
    raw.includes("sad") ||
    raw.includes("pain") ||
    raw.includes("heartbreak") ||
    raw.includes("maragudhe") ||
    raw.includes("emotional") ||
    raw.includes("pathos")
  ) {
    return "sad";
  }
  return "melody";
}
