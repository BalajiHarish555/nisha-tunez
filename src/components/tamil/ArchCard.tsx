import React from 'react';
import { Play } from 'lucide-react';
import { cn } from '../../utils/cn';

interface ArchCardProps {
  image: string;
  title: string;
  subtitle?: string;
  /** Tamil pill tag over the artwork, e.g. 'குத்து' */
  tamilTag?: string;
  small?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Temple-arch media card: gopuram-arch artwork top with a Tamil tag pill
 * and a hover play button. For playlists, journeys and editorial rails.
 */
export function ArchCard({ image, title, subtitle, tamilTag, small, onClick, className }: ArchCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'arch-card group relative w-full text-left transition-transform duration-200 hover:-translate-y-1',
        small && 'arch-card--sm',
        className,
      )}
    >
      <div className="arch-frame relative aspect-[4/5] bg-elevated">
        <img
          src={image}
          alt={title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        {tamilTag && (
          <span className="tamil-chip absolute left-1/2 top-4 -translate-x-1/2">{tamilTag}</span>
        )}
        <span className="bg-primary absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full opacity-0 shadow-lg transition-opacity duration-200 group-hover:opacity-100">
          <Play className="h-4 w-4 fill-current" />
        </span>
      </div>
      <div className="px-4 pb-4 pt-3">
        <p className="card-title font-tamil text-[0.95rem] font-bold text-zinc-50">{title}</p>
        {subtitle && <p className="mt-0.5 truncate text-xs text-secondary">{subtitle}</p>}
      </div>
    </button>
  );
}

export default ArchCard;
