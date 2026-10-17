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
