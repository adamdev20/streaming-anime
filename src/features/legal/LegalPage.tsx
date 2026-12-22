import type React from 'react';

const PRIVACY: Array<{ heading: string; body: string }> = [
  {
    heading: 'Data yang disimpan',
    body: 'Akun (email, username, hash password), sesi login, profil (avatar, XP, level, streak), watchlist, riwayat tontonan, daftar kustom, klaim XP, dan komentar episode. Password disimpan sebagai hash PBKDF2, bukan teks asli.',
  },
  {
    heading: 'Cookie',
    body: 'Satu cookie sesi bernama ss_session (HttpOnly, SameSite=Lax) dipakai agar kamu tetap login. Tidak ada cookie iklan atau pelacak pihak ketiga.',
  },
  {
    heading: 'Layanan lain',
    body: 'Katalog dan media diambil dari API SnyderAPI (api.adamsnyder.my.id). Poster dapat dimuat lewat proxy API tersebut. Server dan jenis data yang diproses di sana mengikuti kebijakan pemilik API.',
  },
  {
    heading: 'Hak kamu',
    body: 'Kamu dapat mengubah username dan avatar dari halaman profil, serta menghapus komentar milikmu sendiri. Data lokal (katalog terakhir, riwayat perangkat) bisa dibersihkan dari pengaturan browser.',
  },
];

const TERMS: Array<{ heading: string; body: string }> = [
  {
    heading: 'Penggunaan layanan',
    body: 'SnyderStream menyediakan antarmuka untuk menonton anime dan donghua. Gunakan layanan secara wajar: jangan menyalahgunakan API, membanjiri komentar, atau mencoba mengakses akun orang lain.',
  },
  {
    heading: 'Konten',
    body: 'Video dan metadata berasal dari sumber pihak ketiga lewat API eksternal. Hak cipta tetap milik pemiliknya. SnyderStream tidak meng-host berkas video dan dapat menghentikan penyajian bila sumber tidak tersedia.',
  },
  {
    heading: 'Akun',
    body: 'Satu akun per orang. Kamu bertanggung jawab menjaga password. Komentar wajib menghormati orang lain; komentar yang melanggar dapat dihapus.',
  },
  {
    heading: 'Tanpa jaminan',
    body: 'Layanan disediakan apa adanya tanpa jaminan ketersediaan. Data sumber bisa berubah atau tidak tersedia sewaktu-waktu.',
  },
];

/** Halaman legal statis ringan (/privacy, /terms). */
export const LegalPage: React.FC<{ kind: 'privacy' | 'terms' }> = ({ kind }) => {
  const isPrivacy = kind === 'privacy';
  const sections = isPrivacy ? PRIVACY : TERMS;
  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-24 sm:px-6 sm:pt-28 lg:pb-16">
      <h1 className="font-display text-xl font-extrabold text-content sm:text-2xl">
        {isPrivacy ? 'Kebijakan Privasi' : 'Ketentuan Penggunaan'}
      </h1>
      <p className="mt-1 text-xs text-muted">Terakhir diperbarui: 21 Desember 2026</p>
      <div className="mt-5 space-y-3">
        {sections.map((section) => (
          <section
            key={section.heading}
            className="rounded-lg border border-hairline bg-surface p-4 sm:p-5"
          >
            <h2 className="text-sm font-bold text-content">{section.heading}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">{section.body}</p>
          </section>
        ))}
        {isPrivacy && (
          <p className="text-[11px] text-muted">
            Ringkasan ini menjelaskan praktik data aplikasi; untuk pertanyaan lebih lanjut kunjungi
            adamsnyder.my.id.
          </p>
        )}
      </div>
    </div>
  );
};
