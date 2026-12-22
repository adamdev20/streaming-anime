import type { AnimeSource } from './types';

// Jadwal hanya berisi judul + id, jadi poster diambil dari detail (maks. 3 sekaligus).
const posterCache = new Map<string, Promise<string>>();
const posterQueue: (() => void)[] = [];
let posterActive = 0;

function nextPoster() {
  while (posterActive < 3 && posterQueue.length) posterQueue.shift()?.();
}

/**
 * Ambil poster sebuah judul lewat detail (dibatasi 3 request bersamaan).
 * `loadDetail` disuntikkan oleh pemanggil agar modul ini tidak bergantung
 * pada API detail (menghindari import melingkar).
 */
export function createPosterFetcher(
  loadDetail: (animeId: string, source: AnimeSource) => Promise<{ poster: string }>
) {
  return function fetchPoster(animeId: string, source: AnimeSource): Promise<string> {
    const key = `${source}:${animeId}`;
    let job = posterCache.get(key);
    if (!job) {
      job = new Promise<string>((resolve) => {
        posterQueue.push(() => {
          posterActive++;
          loadDetail(animeId, source)
            .then((d) => resolve(d.poster || ''))
            .catch(() => {
              posterCache.delete(key);
              resolve('');
            })
            .finally(() => {
              posterActive--;
              nextPoster();
            });
        });
        nextPoster();
      });
      posterCache.set(key, job);
    }
    return job;
  };
}
