/**
 * Judul seri tanpa sufiks episode.
 *
 * Donghive memberi judul seperti "Renegade Immortal Episode 172 Subtitle
 * Indonesia", sedangkan otakudesu kadang "Judul Episode 12 Sub Indo". Kartu
 * (Lanjutkan Menonton, riwayat) sebaiknya menampilkan nama seri saja; nomor
 * episode sudah ditampilkan terpisah.
 */
export function seriesTitle(raw: string | null | undefined): string {
  const value = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!value) return '';
  const stripped = value
    .replace(/\s+(?:episode|eps?\.?)\s*\d+(?:\.\d+)?\b.*$/i, '')
    .replace(/\s+sub(?:title)?\s+indo(?:nesia)?\b.*$/i, '')
    .trim();
  return stripped || value;
}

/** Label pendek untuk riwayat, mis. "Episode 172". Server membatasi 50 karakter. */
export function episodeNumberLabel(title: string): string {
  const match = title.match(/\b(?:episode|eps?)\.?\s*(\d+(?:\.\d+)?)/i);
  return match ? `Episode ${match[1]}` : title.slice(0, 50).trim() || 'Episode';
}
