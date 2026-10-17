import React, { useState, useEffect, useRef } from 'react';
import { Music } from 'lucide-react';

interface ArtworkImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt?: string;
  className?: string;
  iconSize?: string;
  /** 'cover' fills (crops); 'contain' shows the whole artwork (letterboxed). */
  fit?: 'cover' | 'contain';
}

export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  alt = 'Track artwork',
  className = 'w-12 h-12 rounded-xl object-cover shadow',
  iconSize = 'w-6 h-6',
  fit = 'cover',
  ...props
}) => {
  const [error, setError] = useState(false);
  const [proxied, setProxied] = useState(false);
  const retries = useRef(0);
  const probeRef = useRef<HTMLImageElement | null>(null);

  const dropProbe = () => {
    const probe = probeRef.current;
    if (probe) {
      probe.onload = null;
      probe.onerror = null;
      probeRef.current = null;
    }
  };

  // A failed load used to latch permanently: the player reuses this same
  // instance across tracks, so one broken image hid every later cover too.
  useEffect(() => {
    retries.current = 0;
    setProxied(false);
    setError(false);
    dropProbe();
    return dropProbe;
  }, [src]);

  const proxiedSrc =
    proxied && src ? `/api/v1/tracks/artwork?url=${encodeURIComponent(src)}` : src;

  // Stages: direct CDN load → same-origin proxy retry (dodges hotlink
  // guards, adblockers, flaky edges) → placeholder tile.
  const handleError = () => {
    if (!proxied && src && /^https?:\/\//i.test(src)) {
      setProxied(true);
      retries.current = 0;
      return;
    }
    if (retries.current < 1 && proxiedSrc) {
      retries.current += 1;
      dropProbe();
      const img = new Image();
      probeRef.current = img;
      img.onload = () => setError(false);
      img.onerror = () => setError(true);
      img.src = proxiedSrc;
    } else {
      setError(true);
    }
  };

  if (!proxiedSrc || error) {
    return (
      <div className={`${className} bg-gradient-to-br from-zinc-800 via-zinc-900 to-black flex items-center justify-center border border-zinc-700/50 flex-shrink-0 shadow-lg`}>
        <Music className={`${iconSize} text-white/70`} />
      </div>
    );
  }

  return (
    <img
      src={proxiedSrc}
      alt={alt}
      onError={handleError}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={`${className} ${fit === 'contain' ? 'object-contain' : 'object-cover'} flex-shrink-0 shadow-md`}
      {...props}
    />
  );
};
