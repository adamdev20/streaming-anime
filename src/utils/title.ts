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
