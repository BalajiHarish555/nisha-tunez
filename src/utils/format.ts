export function formatArtistNames(raw: string): string {
  if (!raw) return '';

  // Split by comma, ampersand, or bullet to get individual artist names
  const rawParts = raw.split(/,|\s*&\s*|\s*•\s*/).map(p => p.trim()).filter(Boolean);
  const cleaned = Array.from(new Set(rawParts));

  if (cleaned.length === 0) return '';
  if (cleaned.length === 1) return cleaned[0];
  if (cleaned.length === 2) return `${cleaned[0]} & ${cleaned[1]}`;

  const lastArtist = cleaned.pop();
  return `${cleaned.join(', ')} & ${lastArtist}`;
}

export function formatArtist(raw: string): string {
  if (!raw) return '';
  if (raw.includes('•')) {
    return raw
      .split('•')
      .map(part => formatArtistNames(part))
      .filter(Boolean)
      .join(' • ');
  }
  return formatArtistNames(raw);
}

export function formatCompactArtist(raw: string): string {
  if (!raw) return '';
  const parts = raw.split(/,|\s*&\s*|\s*•\s*/).map(p => p.trim()).filter(Boolean);
  const cleaned = Array.from(new Set(parts));
  if (cleaned.length <= 2) return formatArtistNames(raw);
  return `${cleaned.length > 0 ? cleaned[0] : ''}${cleaned.length > 1 ? `, ${cleaned[1]}` : ''}\u00A0+${cleaned.length - 2}`;
}

export function cleanSongTitle(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\.(mp3|wav|flac|m4a|aac|ogg|wma)$/i, '')
    .replace(/\s*\(Non\s+Stop\)/gi, '')
    .replace(/\s*\(From\s+[^)]+\)/gi, '')
    .replace(/\s*\(.*?\)/g, '')
    .replace(/\s*\[.*?\]/g, '')
    .replace(/["')\]]/g, '')
    .replace(/[_-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CompactArtistResult {
  text: string;
  badge?: string;
}

export function parseCompactArtist(raw: string): CompactArtistResult {
  if (!raw) return { text: '' };
  const parts = raw.split(/,|\s*&\s*|\s*•\s*/).map(p => p.trim()).filter(Boolean);
  const cleaned = Array.from(new Set(parts));
  if (cleaned.length <= 1) return { text: formatArtistNames(raw) };
  if (cleaned.length === 2) return { text: `${cleaned[0]} & ${cleaned[1]}` };
  return {
    text: cleaned[0],
    badge: `+${cleaned.length - 1}`,
  };
}

