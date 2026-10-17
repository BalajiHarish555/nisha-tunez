/** Prefer the track's own artwork; fall back to YouTube's guaranteed
 *  thumbnail for bare video ids (hqdefault always exists); else empty
 *  (ArtworkImage renders its placeholder tile). */
export function coverFor(song: { id?: string; albumArt?: string }): string {
  if (song?.albumArt) return song.albumArt;
  const id = song?.id || '';
  if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
    return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  }
  return '';
}
