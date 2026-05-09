import { RaceData, PastRace, LoadingState } from '@/types';

const RATE_LIMIT_MS = 5000; // 5 seconds between requests
const CACHE_VERSION = 'v1'; // bump to invalidate cache

// ========================================================
// LOCALSTORAGE CACHE
// ========================================================

function getCacheKey(type: string, ...parts: (string | number)[]): string {
  return `hipodrom_${CACHE_VERSION}_${type}_${parts.join('_')}`;
}

function getFromCache<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const item = localStorage.getItem(key);
    if (!item) return null;
    return JSON.parse(item) as T;
  } catch {
    return null;
  }
}

function setToCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    // localStorage full — clear old entries and retry
    console.warn('localStorage full, clearing old cache entries');
    clearOldCache();
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      console.warn('Still cannot write to localStorage', e);
    }
  }
}

function clearOldCache(): void {
  if (typeof window === 'undefined') return;
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('hipodrom_') && !key.startsWith(`hipodrom_${CACHE_VERSION}_`)) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach(k => localStorage.removeItem(k));
}

// ========================================================
// SLEEP UTILITY
// ========================================================

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ========================================================
// API FUNCTIONS
// ========================================================

/**
 * Fetch race data — with localStorage cache
 */
export async function fetchRace(raceId: string): Promise<RaceData> {
  const cacheKey = getCacheKey('race', raceId);
  const cached = getFromCache<RaceData>(cacheKey);
  if (cached) {
    console.log(`[Cache HIT] Race ${raceId}`);
    return cached;
  }

  console.log(`[Cache MISS] Fetching race ${raceId} from API`);
  const res = await fetch(`/api/race/${raceId}`);
  if (!res.ok) {
    throw new Error(`Yarış verisi alınamadı: ${res.status}`);
  }
  const data = await res.json();
  if (!data.success) {
    throw new Error('Yarış verisi bulunamadı');
  }

  setToCache(cacheKey, data.data);
  return data.data;
}

/**
 * Fetch horse stats — with localStorage cache
 */
async function fetchHorseStats(
  tarih: string,
  sehir: string,
  kosNo: number,
  formaNo: number
): Promise<PastRace[]> {
  const cacheKey = getCacheKey('stats', tarih, sehir, kosNo, formaNo);
  const cached = getFromCache<PastRace[]>(cacheKey);
  if (cached) {
    return cached;
  }

  const params = new URLSearchParams({
    tarih,
    sehir,
    kosNo: kosNo.toString(),
    formaNo: formaNo.toString(),
  });

  const res = await fetch(`/api/horse-stats?${params}`);
  if (!res.ok) {
    console.warn(`Stats alınamadı: KosNo=${kosNo}, FormaNo=${formaNo}`);
    return [];
  }

  const data = await res.json();
  const result = Array.isArray(data) ? data : [];

  setToCache(cacheKey, result);
  return result;
}

/**
 * Format date from timestamp to YYYY-MM-DD
 */
function formatDate(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Check how many horse stats are already cached for a race
 */
function countCachedStats(raceData: RaceData): { cached: number; total: number } {
  const tarih = formatDate(raceData.dt);
  const sehir = raceData.hpd.c;
  let cached = 0;
  let total = 0;

  for (const run of raceData.run) {
    for (const horse of run.h) {
      total++;
      const cacheKey = getCacheKey('stats', tarih, sehir, run.no, horse.no);
      if (getFromCache(cacheKey) !== null) {
        cached++;
      }
    }
  }

  return { cached, total };
}

/**
 * Fetch all horse stats for all runs with rate limiting + cache
 * Returns a Map: runNo -> Map<formaNo, PastRace[]>
 */
export async function fetchAllHorseStats(
  raceData: RaceData,
  onProgress: (state: LoadingState) => void
): Promise<Map<number, Map<number, PastRace[]>>> {
  const tarih = formatDate(raceData.dt);
  const sehir = raceData.hpd.c;

  // Count total and cached
  const { cached: cachedCount, total: totalHorses } = countCachedStats(raceData);

  const result = new Map<number, Map<number, PastRace[]>>();
  let loadedHorses = 0;
  let apiCallsMade = 0;

  for (const run of raceData.run) {
    const runMap = new Map<number, PastRace[]>();

    for (const horse of run.h) {
      onProgress({
        phase: 'fetching-stats',
        totalHorses,
        loadedHorses,
        currentHorse: `${run.no}. Koşu - ${horse.n}${cachedCount > 0 ? ` (${cachedCount} önbellekten)` : ''}`,
      });

      // Check cache first — no need to rate-limit cached reads
      const cacheKey = getCacheKey('stats', tarih, sehir, run.no, horse.no);
      const cached = getFromCache<PastRace[]>(cacheKey);

      if (cached) {
        runMap.set(horse.no, cached);
        loadedHorses++;
        continue; // Skip rate limit for cached data
      }

      // Need to fetch from API
      try {
        const stats = await fetchHorseStats(tarih, sehir, run.no, horse.no);
        runMap.set(horse.no, stats);
      } catch (err) {
        console.warn(`Stats hatası: ${horse.n}`, err);
        runMap.set(horse.no, []);
      }

      loadedHorses++;
      apiCallsMade++;

      // Rate limit — only wait after actual API calls (not cached reads)
      if (loadedHorses < totalHorses) {
        // Check if next horse is cached
        const nextNeedsApi = checkNextNeedsApi(raceData, run.no, horse.no, tarih, sehir);
        if (nextNeedsApi) {
          await sleep(RATE_LIMIT_MS);
        }
      }
    }

    result.set(run.no, runMap);
  }

  console.log(`Fetch complete: ${apiCallsMade} API calls, ${cachedCount} from cache`);
  return result;
}

/**
 * Check if the next horse in sequence needs an API call
 */
function checkNextNeedsApi(
  raceData: RaceData,
  currentRunNo: number,
  currentHorseNo: number,
  tarih: string,
  sehir: string
): boolean {
  let foundCurrent = false;

  for (const run of raceData.run) {
    for (const horse of run.h) {
      if (run.no === currentRunNo && horse.no === currentHorseNo) {
        foundCurrent = true;
        continue;
      }
      if (foundCurrent) {
        const cacheKey = getCacheKey('stats', tarih, sehir, run.no, horse.no);
        return getFromCache(cacheKey) === null;
      }
    }
  }

  return false;
}
