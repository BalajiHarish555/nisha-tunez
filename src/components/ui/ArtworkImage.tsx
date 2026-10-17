import React, { useState, useEffect } from 'react';
import { Music } from 'lucide-react';

interface ArtworkImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt?: string;
  className?: string;
  iconSize?: string;
  /** 'cover' fills (crops); 'contain' shows the whole artwork (letterboxed). */
  fit?: 'cover' | 'contain';
  /** Opt-in responsive sources: widths (px) served as WebP via the backend
   *  /tracks/artwork proxy. Pair with the native `sizes` prop. */
  srcSetWidths?: number[];
}

const isRemote = (src?: string): boolean => !!src && /^https?:\/\//i.test(src);

/** Backend-optimized variant: resized + re-encoded to WebP, LRU-cached. */
const proxyUrl = (src: string, w?: number) =>
  `/api/v1/tracks/artwork?url=${encodeURIComponent(src)}${w ? `&w=${w}` : ''}`;

export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  alt = 'Track artwork',
  className = 'w-12 h-12 rounded-xl object-cover shadow',
  iconSize = 'w-6 h-6',
  fit = 'cover',
  srcSetWidths,
  ...props
}) => {
  // Load chain: optimized proxy → direct CDN → placeholder tile. A failure at
  // any rung advances instead of latching (the server being down must not
  // blank every cover in the app).
  const [stage, setStage] = useState<'optimized' | 'direct' | 'error'>(
    isRemote(src) ? 'optimized' : 'direct',
  );

  useEffect(() => {
    setStage(isRemote(src) ? 'optimized' : 'direct');
  }, [src]);

  const remote = isRemote(src);
  const primaryWidth = srcSetWidths && srcSetWidths.length > 0 ? srcSetWidths[Math.min(1, srcSetWidths.length - 1)] : 400;
  const optimized = src ? proxyUrl(src, primaryWidth) : '';
  const shown =
    stage === 'error' ? '' : stage === 'optimized' && remote && src ? optimized : src || '';
  const srcSet =
    stage === 'optimized' && remote && src && srcSetWidths && srcSetWidths.length > 1
      ? srcSetWidths.map((w) => `${proxyUrl(src, w)} ${w}w`).join(', ')
      : undefined;

  const handleError = () => {
    setStage((s) => (s === 'optimized' ? 'direct' : 'error'));
  };

  if (!shown || stage === 'error') {
    return (
      <div className={`${className} bg-gradient-to-br from-zinc-800 via-zinc-900 to-black flex items-center justify-center border border-zinc-700/50 flex-shrink-0 shadow-lg`}>
        <Music className={`${iconSize} text-white/70`} />
      </div>
    );
  }

  return (
    <img
      src={shown}
      srcSet={srcSet}
      alt={alt}
      onError={handleError}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={`${className} ${fit === 'contain' ? 'object-contain' : 'object-cover'} flex-shrink-0 shadow-md`}
      {...props}
    />
  );
};
