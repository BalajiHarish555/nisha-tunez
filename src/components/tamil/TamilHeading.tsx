import React from 'react';
import { cn } from '../../utils/cn';

interface TamilHeadingProps {
  /** Primary Tamil line, e.g. 'காலை மெல்லிசை' */
  tamil: string;
  /** Secondary English line, e.g. 'Morning Raga' */
  english?: string;
  /** Small eyebrow above the heading, e.g. 'யாழ் இசை' */
  kicker?: string;
  align?: 'left' | 'center';
  className?: string;
}

/**
 * Tamil-first section heading: Tamil display line first, English
 * subtitle second. Honors the active accent via `.tamil-kicker`.
 */
export function TamilHeading({ tamil, english, kicker, align = 'left', className }: TamilHeadingProps) {
  return (
    <div className={cn(align === 'center' && 'text-center', className)}>
      {kicker && <p className="tamil-kicker mb-1">{kicker}</p>}
      <h3 className="tamil-display text-2xl leading-snug text-zinc-50">{tamil}</h3>
      {english && <p className="text-sm font-medium text-secondary mt-0.5">{english}</p>}
    </div>
  );
}

export default TamilHeading;
