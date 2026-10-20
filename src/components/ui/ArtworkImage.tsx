import React, { useState, useEffect, useRef } from 'react';
import { Music, RotateCcw } from 'lucide-react';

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
  /** Render an in-place retry button on the placeholder tile (used by the
   *  Reels card so a failed cover never looks like a dead end). */
  retryable?: boolean;
  /** Label for the retry button (pass a translated string). */
  retryLabel?: string;
}

const isRemote = (src?: string): boolean => !!src && /^https?:\/\//i.test(src);

/** A stalling proxy/CDN (neither load nor error ever fires) must not leave
 *  an empty frame forever — advance the chain after this. */
const HANG_TIMEOUT_MS = 8000;

export type ArtStage = 'optimized' | 'direct' | 'error';

/** Where the load chain starts for a given source (remote = proxy-first). */
export const stageForSrc = (src?: string): ArtStage => (isRemote(src) ? 'optimized' : 'direct');

/** One failure advances the chain: optimized -> direct -> placeholder. */
export const advanceStage = (s: ArtStage): ArtStage => (s === 'optimized' ? 'direct' : 'error');

/** Backend-optimized variant: resized + re-encoded to WebP, LRU-cached. */
export const proxyUrl = (src: string, w?: number) =>
  `/api/v1/tracks/artwork?url=${encodeURIComponent(src)}${w ? `&w=${w}` : ''}`;

export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  alt = 'Track artwork',
  className = 'w-12 h-12 rounded-xl object-cover shadow',
  iconSize = 'w-6 h-6',
  fit = 'cover',
  srcSetWidths,
  retryable = false,
  retryLabel = 'Retry',
  onLoad,
  ...props
}) => {
  // Load chain: optimized proxy -> direct CDN -> placeholder tile. A failure at
  // any rung advances instead of latching (the server being down must not
  // blank every cover in the app).
  const [stage, setStage] = useState<ArtStage>(stageForSrc(src));
  const loadedRef = useRef(false);

  useEffect(() => {
    loadedRef.current = false;
    setStage(stageForSrc(src));
  }, [src]);

  // Hang protection: a request that never resolves (flaky network, dead
  // bucket) would otherwise show an empty/skeleton frame indefinitely --
  // advance the chain instead. Cleared as soon as onLoad fires.
  useEffect(() => {
    if (stage === 'error') return;
    const timer = setTimeout(() => {
      if (loadedRef.current) return;
      setStage(advanceStage);
    }, HANG_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [stage, src]);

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
    setStage(advanceStage);
  };

  const handleLoad: React.ReactEventHandler<HTMLImageElement> = (e) => {
    loadedRef.current = true;
    onLoad?.(e);
  };

  const retry = (e: React.MouseEvent) => {
    e.stopPropagation(); // card body treats taps as play
    loadedRef.current = false;
    setStage(stageForSrc(src));
  };

  if (!shown || stage === 'error') {
    return (
      <div className={`${className} relative bg-gradient-to-br from-zinc-800 via-zinc-900 to-black flex items-center justify-center border border-zinc-700/50 flex-shrink-0 shadow-lg`}>
        <Music className={`${iconSize} text-white/70`} />
        {retryable && (
          <button
            type="button"
            onClick={retry}
            aria-label={retryLabel}
            title={retryLabel}
            className="pointer-events-auto absolute bottom-2 right-2 w-8 h-8 rounded-full flex items-center justify-center bg-black/60 border border-white/20 text-white/80 hover:bg-black/85 hover:text-white transition-all active:scale-95"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <img
      src={shown}
      srcSet={srcSet}
      alt={alt}
      onLoad={handleLoad}
      onError={handleError}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={`${className} ${fit === 'contain' ? 'object-contain' : 'object-cover'} flex-shrink-0 shadow-md`}
      {...props}
    />
  );
};

