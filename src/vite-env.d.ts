/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Base URL stream-scraper-api, mis. https://apiv2.adamsnyder.my.id */
  readonly VITE_STREAM_API_URL?: string;
  /** Fallback untuk tooling yang memakai prefix NEXT_PUBLIC_. */
  readonly NEXT_PUBLIC_STREAM_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
