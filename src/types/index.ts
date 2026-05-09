// ===== Race API Types =====

export interface RaceResponse {
  success: boolean;
  data: RaceData;
}

export interface RaceData {
  id: number;
  dt: number; // timestamp
  st: number; // start timestamp
  et: number; // end timestamp
  hpd: Hippodrome;
  run: Run[];
}

export interface Hippodrome {
  id: number;
  ky: string;
  n: string; // full name
  c: string; // city
  isf: boolean;
}

export interface Run {
  rui: number; // run unique id
  no: number; // run number (1-9)
  gr: string; // group description
  t: string; // time (e.g. "14:00")
  l: number; // distance in meters
  tc: string; // track condition (Çim/Sentetik/Kum)
  in: string; // info
  inf: string; // info short
  gs: string; // group level (Maiden, G1, G2, G3, Şartlı...)
  gac: string; // group abbreviation
  h: Horse[]; // horses
  bd: string[]; // bet types
  pr: Prize[]; // prizes
}

export interface Horse {
  id: number; // horse id (for horse detail API)
  no: number; // forma no (used for stats API)
  str: number; // start position
  ky: string; // key
  n: string; // name
  a: string; // age/gender (e.g. "6y d a")
  w: number; // weight (kg)
  jk: string; // jockey
  ow: string; // owner
  tn: string; // trainer
  ls: string; // last starts
  hc: string; // handicap
  lt: string; // unknown
  m: string; // mother
  f: string; // father
  mf: string; // mother's father
  un: string; // uniform image url
  kg: string; // kilo info
  bsr?: string; // best time
  bri?: string; // best time info
  ap?: boolean; // apprentice jockey
  gv?: string; // training video url
  sm?: number; // unknown
  isr: boolean;
}

export interface Prize {
  id: number;
  v: number; // value
}

// ===== Horse Stats API Types =====

export interface PastRace {
  KosuId: number;
  Tarih: string; // "03/05/26"
  Sehir: string;
  MesafePist: string; // "2100 SENTETİK Nor"
  KosuBilgi: string;
  KosuIkramiyeTL: string;
  Finish: string; // "9/12" -> finished 9th out of 12
  BitirisDerece: string; // "2:23.42"
  Ganyan: string;
  GanyanSira: string; // "(11)"
  Jokey: string;
  Kilo: string;
  JokeyId: number;
  SehirFiltre: string;
  MesafeFiltre: number;
  PistFilter: string; // ÇİM / KUM / SENTETİK
  PistDurumName: string; // NORMAL / YUMUŞAK / NEMLİ / B.AĞIR
  AGF: string | null;
  AGFSira: string | null;
  KosuVideo: string;
  KosuFoto: string;
  Taki: string;
  Handikap: number;
}

// ===== Internal Analysis Types =====

export interface HorseAnalysis {
  horse: Horse;
  pastRaces: PastRace[];
  score: number; // 0-100
  metrics: AnalysisMetrics;
  rank: number; // rank in this run
  bestTime: string | null; // best time at same distance+surface (display)
  avgTime: string | null; // average time at same surface (display)
}

export interface AnalysisMetrics {
  timeComparison: number; // 0-100 — PRIMARY metric: race time comparison
  recentForm: number; // 0-100
  surfaceAffinity: number; // 0-100
  distanceAffinity: number; // 0-100
  winRate: number; // 0-100
  top3Rate: number; // 0-100
  trackFamiliarity: number; // 0-100
  agf: number; // 0-100 — minor metric based on AGF values
  // V2 metrics (optional — only present in Algorithm 2)
  jockeyPerformance?: number; // 0-100 — jockey success with this horse
  weightChange?: number; // 0-100 — weight advantage/disadvantage
  restPeriod?: number; // 0-100 — days since last race (optimal rest scoring)
}

export interface RunAnalysis {
  run: Run;
  horses: HorseAnalysis[];
  surprise: SurpriseHorse | null;
}

export interface SurpriseHorse {
  horse: HorseAnalysis;
  reason: string; // Turkish explanation of why this horse could surprise
  factors: SurpriseFactor[];
}

export interface SurpriseFactor {
  label: string;
  value: string;
  emoji: string;
}

export interface AltiliGanyan {
  label: string; // "1. Altılı" or "2. Altılı"
  runs: RunAnalysis[];
}

// ===== Loading State =====

export interface LoadingState {
  phase: 'idle' | 'fetching-race' | 'fetching-stats' | 'analyzing' | 'done' | 'error';
  totalHorses: number;
  loadedHorses: number;
  currentHorse: string;
  error?: string;
}
