/**
 * Tamil starter pack: evergreen hits for fresh installs. One tap on Home
 * resolves each pick through backend search (always fresh IDs) and plays
 * the results as a queue. Kept Tamil-only by the test in starterPack.test.
 */
export interface StarterPick {
  title: string;
  artist: string;
  movie: string;
}

export const TAMIL_STARTER_PACK: StarterPick[] = [
  { title: 'Vaathi Coming', artist: 'Anirudh Ravichander', movie: 'Master' },
  { title: 'Rowdy Baby', artist: 'Yuvan Shankar Raja', movie: 'Maari 2' },
  { title: 'Arabic Kuthu', artist: 'Anirudh Ravichander', movie: 'Beast' },
  { title: 'Ennodu Nee Irundhaal', artist: 'A.R. Rahman', movie: 'I' },
  { title: 'Munbe Vaa', artist: 'A.R. Rahman', movie: 'Sillunu Oru Kaadhal' },
  { title: 'New York Nagaram', artist: 'A.R. Rahman', movie: 'Sillunu Oru Kaadhal' },
  { title: 'Thalli Pogathey', artist: 'A.R. Rahman', movie: 'Achcham Yenbadhu Madamaiyada' },
  { title: 'Vaseegara', artist: 'Harris Jayaraj', movie: 'Minnale' },
  { title: 'Uyire', artist: 'A.R. Rahman', movie: 'Bombay' },
  { title: 'Kaattrae En Vaasal', artist: 'A.R. Rahman', movie: 'Rhythm' },
  { title: 'Thendral Vanthu', artist: 'Ilaiyaraaja', movie: 'Avatharam' },
  { title: 'Malargal Kaettaen', artist: 'A.R. Rahman', movie: 'O Kadhal Kanmani' },
];
