export type MandalaMotif = "petals" | "lotus" | "starburst";

export interface SongVisualTheme {
  id: string;
  motif: MandalaMotif;
  mandalaColor: string;    // Stroke & accent color (replaces flat white)
  glowPrimaryRgb: string;  // Upper radial glow ("R, G, B")
  glowSecondaryRgb: string;// Lower radial glow ("R, G, B")
  baseSpeedDeg: number;    // Base rotation speed in deg/sec
  maxHueShiftDeg: number;  // Beat-reactive hue shift range
}

export const VISUAL_PRESETS: Record<string, Omit<SongVisualTheme, "id">> = {
  romance: {
    motif: "petals",
    mandalaColor: "#fb7185",
    glowPrimaryRgb: "225, 29, 72",
    glowSecondaryRgb: "124, 58, 237",
    baseSpeedDeg: 14,
    maxHueShiftDeg: 14,
  },
  festive: {
    motif: "lotus",
    mandalaColor: "#fbbf24",
    glowPrimaryRgb: "217, 119, 6",
    glowSecondaryRgb: "146, 64, 14",
    baseSpeedDeg: 18,
    maxHueShiftDeg: 12,
  },
  mass: {
    motif: "starburst",
    mandalaColor: "#fb923c",
    glowPrimaryRgb: "220, 38, 38",
    glowSecondaryRgb: "154, 52, 18",
    baseSpeedDeg: 24,
    maxHueShiftDeg: 18,
  },
  retro: {
    motif: "lotus",
    mandalaColor: "#f59e0b",
    glowPrimaryRgb: "180, 83, 9",
    glowSecondaryRgb: "120, 53, 15",
    baseSpeedDeg: 15,
    maxHueShiftDeg: 10,
  },
};

// Optional exact overrides for specific songs by ID or normalized title
export const SONG_THEME_OVERRIDES: Record<string, Omit<SongVisualTheme, "id">> = {
  "kan-irandil": {
    motif: "petals",
    mandalaColor: "#f472b6",
    glowPrimaryRgb: "219, 39, 119",
    glowSecondaryRgb: "120, 53, 15",
    baseSpeedDeg: 15,
    maxHueShiftDeg: 13,
  },
  "kalyana-virundhu": {
    motif: "lotus",
    mandalaColor: "#fbbf24",
    glowPrimaryRgb: "202, 138, 4",
    glowSecondaryRgb: "146, 64, 14",
    baseSpeedDeg: 20,
    maxHueShiftDeg: 14,
  },
  "ammi-mithichachi": {
    motif: "lotus",
    mandalaColor: "#fbbf24",
    glowPrimaryRgb: "217, 119, 6",
    glowSecondaryRgb: "120, 53, 15",
    baseSpeedDeg: 16,
    maxHueShiftDeg: 14,
  },
  "kanaa-kaangiren": {
    motif: "petals",
    mandalaColor: "#fb7185",
    glowPrimaryRgb: "225, 29, 72",
    glowSecondaryRgb: "120, 53, 15",
    baseSpeedDeg: 14,
    maxHueShiftDeg: 14,
  },
};

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export interface SongLike {
  id?: string;
  title?: string;
  mood?: string | string[];
  genre?: string;
  era?: string;
  album?: string;
  artist?: string;
  visualTheme?: Partial<Omit<SongVisualTheme, "id">>;
}

export function resolveSongVisualTheme(song: SongLike): SongVisualTheme {
  const rawId = song.id || song.title || "default";
  const key = String(rawId)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-");

  // 1. Direct override on song object or lookup table
  if (song.visualTheme?.motif && song.visualTheme?.mandalaColor) {
    const base = VISUAL_PRESETS.festive;
    return {
      id: key,
      motif: song.visualTheme.motif,
      mandalaColor: song.visualTheme.mandalaColor,
      glowPrimaryRgb: song.visualTheme.glowPrimaryRgb ?? base.glowPrimaryRgb,
      glowSecondaryRgb: song.visualTheme.glowSecondaryRgb ?? base.glowSecondaryRgb,
      baseSpeedDeg: song.visualTheme.baseSpeedDeg ?? base.baseSpeedDeg,
      maxHueShiftDeg: song.visualTheme.maxHueShiftDeg ?? base.maxHueShiftDeg,
    };
  }

  if (SONG_THEME_OVERRIDES[key]) {
    return { id: key, ...SONG_THEME_OVERRIDES[key] };
  }

  const moodStr = Array.isArray(song.mood) ? song.mood.join(" ") : (song.mood ?? "");
  const tags = `${moodStr} ${song.genre ?? ""} ${song.era ?? ""} ${song.title ?? ""}`.toLowerCase();
  
  if (tags.match(/mass|dance|party|kuthu|energy|action|workout|fa fa fa|karuppa/)) {
    return { id: key, ...VISUAL_PRESETS.mass };
  }
  if (tags.match(/romance|love|melody|soft|dreamy|pathos|kadhal|chudithar|poovellam|vaa kannamma|kan irandil|kanaa/)) {
    return { id: key, ...VISUAL_PRESETS.romance };
  }
  if (tags.match(/festive|wedding|celebration|happy|joy|kalyana|ammi|thirumana/)) {
    return { id: key, ...VISUAL_PRESETS.festive };
  }
  if (tags.match(/80s|90s|retro|classic|old|ilaiyaraaja|spb|megam karukkuthu/)) {
    return { id: key, ...VISUAL_PRESETS.retro };
  }

  // 3. Deterministic fallback so every song still gets a consistent preset
  const presetKeys = Object.keys(VISUAL_PRESETS);
  const pickedKey = presetKeys[hashString(key) % presetKeys.length];
  return { id: key, ...VISUAL_PRESETS[pickedKey] };
}
