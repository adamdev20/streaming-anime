/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL upstream katalog/media SnyderAPI. */
  readonly VITE_SNYDER_API_BASE_URL?: string;
  /** Alias lama untuk base URL yang sama (dipertahankan agar kompatibel). */
  readonly VITE_STREAM_API_URL?: string;
  /** Opsional: API key SnyderAPI untuk kuota lebih tinggi. */
  readonly VITE_STREAM_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
