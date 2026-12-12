import React, { useEffect, useMemo, useState } from 'react';
import { lookupPoster } from '../services/posterLookup';

export const FALLBACK_POSTER =
  'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=600&q=80';

const BLANK =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/**
 * Urutan percobaan untuk satu poster:
 *   1. URL asli tanpa Referer
 *   2. Proxy sendiri (/api/img, mengirim Referer sumber)
 *   3. Proxy publik wsrv.nl
 *   4. Cari poster lewat judul (AniList)
 *   5. Gambar fallback
 *
 * Per host diingat langkah yang berhasil (hostStart) dan host yang gagal total
 * (failedHosts), supaya gambar berikutnya tidak membuang waktu di langkah yang pasti gagal.
 */
const hostStart = new Map<string, number>();
const failedHosts = new Map<string, number>();

function hostOf(u: string): string {
  try {
    return new URL(u).hostname;
  } catch {
    return '';
  }
}

function buildChain(src?: string): string[] {
  if (!src) return [];
  if (!/^https?:\/\//i.test(src)) return [src];
  const host = hostOf(src);
  if (!hostStart.has(host) && (failedHosts.get(host) || 0) >= 3) return [];
  const all = [
    src,
    `/api/img?url=${encodeURIComponent(src)}`,
    `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=600&output=webp`,
  ];
  return all.slice(hostStart.get(host) || 0);
}

interface PosterImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string;
  /** Judul untuk mencari poster pengganti bila gambar asli gagal dimuat. */
  lookupTitle?: string;
}

type Phase = 'chain' | 'lookup' | 'found' | 'fallback';

const PosterImageInner: React.FC<PosterImageProps> = ({
  src,
  lookupTitle,
  alt = '',
  onError,
  onLoad,
  ...rest
}) => {
  const host = src ? hostOf(src) : '';
  // offset dibekukan saat mount agar indeks langkah tetap konsisten.
  const { chain, offset } = useMemo(
    () => ({ chain: buildChain(src), offset: hostStart.get(host) || 0 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [src]
  );
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<Phase>(chain.length ? 'chain' : 'lookup');
  const [found, setFound] = useState('');

  useEffect(() => {
    if (phase !== 'lookup') return;
    if (!lookupTitle) {
      setPhase('fallback');
      return;
    }
    let alive = true;
    lookupPoster(lookupTitle, { cn: /anichin/i.test(src || '') }).then((url) => {
      if (!alive) return;
      if (url) {
        setFound(url);
        setPhase('found');
      } else {
        setPhase('fallback');
      }
    });
    return () => {
      alive = false;
    };
  }, [phase, lookupTitle, src]);

  const current =
    phase === 'chain'
      ? chain[step]
      : phase === 'found'
      ? found
      : phase === 'lookup'
      ? BLANK
      : FALLBACK_POSTER;

  const handleError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    // Abaikan event error milik src lama (race saat src berganti).
    if (e.currentTarget.getAttribute('src') !== current) return;

    if (phase === 'chain') {
      if (step < chain.length - 1) {
        setStep(step + 1);
      } else {
        if (host) failedHosts.set(host, (failedHosts.get(host) || 0) + 1);
        setPhase('lookup');
      }
    } else if (phase === 'found') {
      setPhase('fallback');
    }
    onError?.(e);
  };

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (phase === 'chain' && host && e.currentTarget.getAttribute('src') === current) {
      hostStart.set(host, offset + step);
      failedHosts.delete(host);
    }
    onLoad?.(e);
  };

  return (
    <img
      {...rest}
      src={current}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={handleError}
      onLoad={handleLoad}
    />
  );
};

// key={src} -> state internal di-reset sinkron saat poster berganti
// (mis. pindah tab Anime <-> Donghua), tanpa sempat menampilkan poster lama/fallback.
export const PosterImage: React.FC<PosterImageProps> = (props) => (
  <PosterImageInner key={`${props.src || 'none'}|${props.lookupTitle || ''}`} {...props} />
);
