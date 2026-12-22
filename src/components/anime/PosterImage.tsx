import { type FC, type ImgHTMLAttributes, useState } from 'react';
import { toProxyUrl } from '@/services/streamClient';

export const FALLBACK_POSTER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 2 3'%3E%3Crect width='2' height='3' fill='%231e2235'/%3E%3C/svg%3E";

/**
 * Urutan: URL proxy API (hindari hotlink/CORS), lalu URL asli, lalu kotak kosong.
 * Proxy tetap punya fallback ke URL asli supaya poster tetap tampil bila host
 * belum masuk allowlist Worker.
 */
function buildChain(src?: string): string[] {
  if (!src) return [FALLBACK_POSTER];
  const proxied = toProxyUrl(src);
  return Array.from(new Set([proxied, src, FALLBACK_POSTER].filter(Boolean)));
}

interface PosterImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string;
}

const PosterImageInner: FC<PosterImageProps> = ({
  src,
  alt = '',
  onError,
  loading = 'lazy',
  fetchPriority,
  ...rest
}) => {
  const chain = buildChain(src);
  const [step, setStep] = useState(0);

  return (
    <img
      {...rest}
      {...(fetchPriority ? ({ fetchpriority: fetchPriority } as Record<string, string>) : {})}
      src={chain[step]}
      decoding="async"
      loading={loading}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={(e) => {
        if (step < chain.length - 1) setStep(step + 1);
        onError?.(e);
      }}
    />
  );
};

// key={src} -> state internal di-reset sinkron saat poster berganti
// (mis. pindah tab Anime <-> Donghua), tanpa sempat menampilkan poster lama/fallback.
export const PosterImage: FC<PosterImageProps> = (props) => (
  <PosterImageInner key={props.src || 'none'} {...props} />
);
