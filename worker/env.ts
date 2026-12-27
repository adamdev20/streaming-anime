export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ENVIRONMENT?: string;
  /** Service binding ke Worker stream-scraper-api. */
  SCRAPER?: Fetcher;
  /** Override alamat scraper (dev lokal). Menang atas binding. */
  SCRAPER_URL?: string;
}
