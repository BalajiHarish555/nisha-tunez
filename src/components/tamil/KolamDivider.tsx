import React from 'react';
import { cn } from '../../utils/cn';

export type KolamVariant = 'dots' | 'double' | 'medal';

interface KolamDividerProps {
  /** dots: single pulli row · double: staggered band · medal: dots + diamond */
  variant?: KolamVariant;
  className?: string;
  /** Accessible label, e.g. t('divider_section') */
  label?: string;
}

/**
 * Pulli-kolam section divider. Dots follow the active accent via the
 * `.kolam-divider` engine in index.css — no color props needed.
 */
export function KolamDivider({ variant = 'dots', className, label }: KolamDividerProps) {
  return (
    <div
      role="separator"
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        'kolam-divider',
        variant === 'double' && 'kolam-divider--double',
        variant === 'medal' && 'kolam-divider--medal',
        className,
      )}
    />
  );
}

export default KolamDivider;
