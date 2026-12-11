/**
 * Home editorial shelves (Phase 4).
 *
 * Curated Tamil shelves rendered with Phase 1's ArchCard set. Tapping a
 * shelf searches its rotating queries and plays the results — the same
 * resolve-through-search pattern as the starter pack, so IDs stay fresh.
 */

export interface EditorialShelf {
  id: string;
  title: string;
  tamilName: string;
  subtitle: string;
  image: string;
  /** Rotated per tap so repeat visits surface different tracks. */
  queries: [string, string, string];
  gradient: string;
}

export const EDITORIAL_SHELVES: EditorialShelf[] = [
  {
    id: 'sangam-classics',
    title: 'Sangam Classics',
    tamilName: 'சங்கம்',
    subtitle: 'MSV · KVM · 60s gold',
    image:
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&q=80&w=600',
    queries: [
      'MSV KVM 60s tamil classics',
      'tamil golden oldies evergreen',
      'kannadasan MSV melodies',
    ],
    gradient: 'linear-gradient(160deg, rgba(227,160,8,0.16), rgba(20,16,10,0.5))',
  },
  {
    id: 'kuthu-nights',
    title: 'Kuthu Nights',
    tamilName: 'குத்து',
    subtitle: 'Deva · Anirudh fire',
    image:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&q=80&w=600',
    queries: [
      'tamil kuthu dance hits',
      'anirudh mass kuthu songs',
      'deva gaana kuthu hits',
    ],
    gradient: 'linear-gradient(160deg, rgba(52,199,123,0.16), rgba(6,24,16,0.5))',
  },
  {
    id: 'monsoon-melodies',
    title: 'Monsoon Melodies',
    tamilName: 'மழை',
    subtitle: 'Raja sir rain magic',
    image:
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&q=80&w=600',
    queries: [
      'ilaiyaraaja rain melodies',
      'tamil rain songs unplugged',
      'monsoon tamil acoustic hits',
    ],
    gradient: 'linear-gradient(160deg, rgba(56,189,248,0.16), rgba(30,27,75,0.4))',
  },
  {
    id: 'kadhal-classics',
    title: 'Kadhal Classics',
    tamilName: 'காதல்',
    subtitle: 'Rahman · Harris love',
    image:
      'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&q=80&w=600',
    queries: [
      'AR Rahman tamil love songs',
      'harris jayaraj romantic hits',
      'tamil melody love songs 2000s',
    ],
    gradient: 'linear-gradient(160deg, rgba(244,63,94,0.16), rgba(60,10,20,0.5))',
  },
];

export function editorialById(id: string): EditorialShelf | undefined {
  return EDITORIAL_SHELVES.find((s) => s.id === id);
}
