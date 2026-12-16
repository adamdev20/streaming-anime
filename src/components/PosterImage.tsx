import React, { useState } from 'react';

export const FALLBACK_POSTER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 2 3'%3E%3Crect width='2' height='3' fill='%231e2235'/%3E%3C/svg%3E";

/** Urutan: URL asli, lalu proxy SnyderAPI (khusus donghive), lalu kotak kosong. */
function buildChain(src?: string): string[] {
  if (!src) return [FALLBACK_POSTER];
  const proxied = /^https:\/\/donghive\.vip\//i.test(src)
    ? [`https://api.adamsnyder.my.id/api/stream/donghua/image?url=${encodeURIComponent(src)}`]
    : [];
  return [src, ...proxied, FALLBACK_POSTER];
}

interface PosterImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string;
  /** Judul untuk mencari poster pengganti bila gambar asli gagal dimuat. */
  lookupTitle?: string;
}

const PosterImageInner: React.FC<PosterImageProps> = ({
  src,
  lookupTitle: _lookupTitle,
  alt = '',
  onError,
  ...rest
}) => {
  const chain = buildChain(src);
  const [step, setStep] = useState(0);

  return (
    <img
      {...rest}
      src={chain[step]}
      decoding="async"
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
export const PosterImage: React.FC<PosterImageProps> = (props) => (
  <PosterImageInner key={`${props.src || 'none'}|${props.lookupTitle || ''}`} {...props} />
);
