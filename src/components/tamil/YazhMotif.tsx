import React from 'react';

interface YazhMotifProps {
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Yazh (யாழ்) line-art motif — the ancient Tamil boat-harp this app is
 * named after. Single-color (currentColor) so it adapts to any surface:
 * gold on dark, ink on light. Use for logo, empty states and splash.
 */
export function YazhMotif({ size = 32, className, title = 'Yazh' }: YazhMotifProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      {/* boat-hull resonator */}
      <path d="M6 44 C 18 54, 40 56, 54 44" />
      <path d="M10 38 C 22 46, 40 47, 50 38" strokeWidth={1.6} opacity={0.7} />
      {/* curved neck */}
      <path d="M50 38 C 54 28, 54 16, 46 6" />
      {/* fanned strings */}
      <path d="M44 12 L16 40" strokeWidth={1.8} />
      <path d="M47 18 L26 43" strokeWidth={1.8} />
      <path d="M49 24 L36 44" strokeWidth={1.8} />
      <path d="M50.5 30 L44.5 41.5" strokeWidth={1.8} />
      {/* tuning pegs */}
      <circle cx="44" cy="12" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="47" cy="18" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="49" cy="24" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="50.5" cy="30" r="1.8" fill="currentColor" stroke="none" />
      {/* sound hole */}
      <circle cx="29" cy="48.5" r="2.4" strokeWidth={1.8} />
    </svg>
  );
}

export default YazhMotif;
