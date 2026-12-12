import React, { useEffect, useState } from 'react';

export const FALLBACK_POSTER =
  'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=600&q=80';

/**
 * Sumber donghua (anichin) sering memblokir hotlink dari domain lain
 * (cek Referer). Urutan percobaan:
 *   1. URL asli tanpa Referer (referrerPolicy="no-referrer")
 *   2. Proxy sendiri (/api/img, mengirim Referer sumber)
 *   3. Proxy publik wsrv.nl
 *   4. Gambar fallback
 */
function buildSources(src?: string): string[] {
  if (!src) return [FALLBACK_POSTER];
  const list = [src];
  if (/^https?:\/\//i.test(src) && !/wsrv\.nl|unsplash\.com/i.test(src)) {
    list.push(`/api/img?url=${encodeURIComponent(src)}`);
    list.push(
      `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=600&output=webp`
    );
  }
  list.push(FALLBACK_POSTER);
  return list;
}

interface PosterImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string;
}

export const PosterImage: React.FC<PosterImageProps> = ({
  src,
  alt = '',
  onError,
  ...rest
}) => {
  const [sources, setSources] = useState(() => buildSources(src));
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setSources(buildSources(src));
    setIdx(0);
  }, [src]);

  return (
    <img
      {...rest}
      src={sources[idx]}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={(e) => {
        if (idx < sources.length - 1) setIdx(idx + 1);
        onError?.(e);
      }}
    />
  );
};
