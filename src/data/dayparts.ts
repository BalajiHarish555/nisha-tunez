/**
 * Living dayparts: the Home hero follows the clock. Each slot carries its
 * own sonic character (search queries), visual identity (gradient + glow)
 * and a descriptor line, so the app feels tuned to the time of day.
 */

export interface DaypartDef {
  id: 'morning' | 'afternoon' | 'evening' | 'night';
  /** Inclusive start hour (24h). Wraps past midnight for night. */
  startHour: number;
  endHour: number;
  titleKey:
    | 'moment_morning_title'
    | 'moment_afternoon_title'
    | 'moment_evening_title'
    | 'moment_night_title';
  subKey:
    | 'moment_morning_sub'
    | 'moment_afternoon_sub'
    | 'moment_evening_sub'
    | 'moment_night_sub';
  tagsKey:
    | 'daypart_tags_morning'
    | 'daypart_tags_afternoon'
    | 'daypart_tags_evening'
    | 'daypart_tags_night';
  image: string;
  /** Rotated per tap so repeat visits surface different mixes. */
  queries: [string, string, string];
  /** Overlay gradient over the hero artwork, tuned per slot. */
  gradient: string;
  glow: string;
}

export const DAYPARTS: DaypartDef[] = [
  {
    id: 'morning',
    startHour: 5,
    endHour: 12,
    titleKey: 'moment_morning_title',
    subKey: 'moment_morning_sub',
    tagsKey: 'daypart_tags_morning',
    image:
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&q=80&w=1200',
    queries: [
      'morning acoustic tamil melodies',
      'peaceful morning tamil songs unplugged',
      'morning raga tamil hits',
    ],
    gradient: 'linear-gradient(to right, rgba(120,53,15,0.85), rgba(120,53,15,0.35), transparent)',
    glow: 'rgba(251,191,36,0.25)',
  },
  {
    id: 'afternoon',
    startHour: 12,
    endHour: 17,
    titleKey: 'moment_afternoon_title',
    subKey: 'moment_afternoon_sub',
    tagsKey: 'daypart_tags_afternoon',
    image:
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&q=80&w=1200',
    queries: [
      'afternoon upbeat tamil hits',
      'afternoon groove tamil dance songs',
      'peppy afternoon tamil songs',
    ],
    gradient: 'linear-gradient(to right, rgba(124,45,18,0.85), rgba(124,45,18,0.35), transparent)',
    glow: 'rgba(249,115,22,0.25)',
  },
  {
    id: 'evening',
    startHour: 17,
    endHour: 19,
    titleKey: 'moment_evening_title',
    subKey: 'moment_evening_sub',
    tagsKey: 'daypart_tags_evening',
    image:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&q=80&w=1200',
    queries: [
      'evening chill tamil melodies',
      'mellow evening tamil love songs',
      'sunset tamil acoustic vibes',
    ],
    gradient: 'linear-gradient(to right, rgba(76,29,149,0.88), rgba(76,29,149,0.35), transparent)',
    glow: 'rgba(167,139,250,0.25)',
  },
  {
    id: 'night',
    startHour: 19,
    endHour: 5,
    titleKey: 'moment_night_title',
    subKey: 'moment_night_sub',
    tagsKey: 'daypart_tags_night',
    image:
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&q=80&w=1200',
    queries: [
      'night drive atmospheric tamil songs',
      'deep dark night tamil melodies',
      'midnight lofi tamil vibes',
    ],
    gradient: 'linear-gradient(to right, rgba(30,27,75,0.92), rgba(30,27,75,0.4), transparent)',
    glow: 'rgba(129,140,248,0.22)',
  },
];

export function getDaypart(hour: number): DaypartDef {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  for (const d of DAYPARTS) {
    if (d.startHour <= d.endHour) {
      if (h >= d.startHour && h < d.endHour) return d;
    } else if (h >= d.startHour || h < d.endHour) {
      return d;
    }
  }
  return DAYPARTS[3];
}

export function getDaypartId(hour: number): DaypartDef['id'] {
  return getDaypart(hour).id;
}
