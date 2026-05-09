/**
 * ALGORITHM V2 — Enhanced Analysis Engine
 * 
 * Includes all V1 metrics PLUS:
 * - Jockey Performance: How well does this jockey perform with this horse?
 * - Weight Change: Is today's weight an advantage or disadvantage?
 * - Rest Period: Is the horse optimally rested?
 * 
 * Weight Distribution:
 *   timeComparison:     25%  (was 35%)
 *   recentForm:         10%  (was 15%)
 *   jockeyPerformance:  12%  (NEW)
 *   weightChange:       10%  (NEW)
 *   restPeriod:          8%  (NEW)
 *   surfaceAffinity:     8%  (was 10%)
 *   distanceAffinity:    8%  (was 10%)
 *   winRate:             7%  (was 10%)
 *   agf:                 5%  (was 10%)
 *   top3Rate:            3%  (was 5%)
 *   trackFamiliarity:    4%  (was 5%)
 */

import {
  PastRace, HorseAnalysis, AnalysisMetrics, Horse, Run, RunAnalysis,
  SurpriseHorse, SurpriseFactor
} from '@/types';

import {
  parseFinish, normalizeSurface, parseTimeToSeconds,
  secondsToTimeStr, finishToScore
} from './analysis';

// ========================================================
// TIME COMPARISON (reused from V1 logic)
// ========================================================

interface HorseTimeData {
  horseNo: number;
  bestTimeSeconds: number | null;
  avgTimeSeconds: number | null;
  bestTimeStr: string | null;
  avgTimeStr: string | null;
}

function getHorseTimeData(pastRaces: PastRace[], targetDistance: number, targetSurface: string): HorseTimeData {
  const ns = normalizeSurface(targetSurface);

  const exact = pastRaces.filter(r => normalizeSurface(r.PistFilter) === ns && r.MesafeFiltre === targetDistance);
  if (exact.length > 0) {
    const times = exact.map(r => parseTimeToSeconds(r.BitirisDerece)).filter((t): t is number => t !== null);
    if (times.length > 0) {
      const best = Math.min(...times);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      return { horseNo: 0, bestTimeSeconds: best, avgTimeSeconds: avg, bestTimeStr: secondsToTimeStr(best), avgTimeStr: secondsToTimeStr(avg) };
    }
  }

  const similar = pastRaces.filter(r => normalizeSurface(r.PistFilter) === ns && Math.abs(r.MesafeFiltre - targetDistance) <= 300);
  if (similar.length > 0) {
    const nt: number[] = [];
    for (const r of similar) {
      const t = parseTimeToSeconds(r.BitirisDerece);
      if (t !== null) nt.push(t * (targetDistance / r.MesafeFiltre));
    }
    if (nt.length > 0) {
      const best = Math.min(...nt);
      const avg = nt.reduce((a, b) => a + b, 0) / nt.length;
      return { horseNo: 0, bestTimeSeconds: best, avgTimeSeconds: avg, bestTimeStr: secondsToTimeStr(best), avgTimeStr: secondsToTimeStr(avg) };
    }
  }

  return { horseNo: 0, bestTimeSeconds: null, avgTimeSeconds: null, bestTimeStr: null, avgTimeStr: null };
}

function calcTimeComparisonScores(data: Map<number, HorseTimeData>): Map<number, number> {
  const scores = new Map<number, number>();
  const valid: { no: number; t: number }[] = [];
  for (const [no, d] of data) { if (d.bestTimeSeconds !== null) valid.push({ no, t: d.bestTimeSeconds }); }
  if (valid.length === 0) { for (const [no] of data) scores.set(no, 40); return scores; }
  const fastest = Math.min(...valid.map(v => v.t));
  const slowest = Math.max(...valid.map(v => v.t));
  const range = slowest - fastest;
  for (const [no, d] of data) {
    if (d.bestTimeSeconds === null) { scores.set(no, 20); continue; }
    if (range === 0) { scores.set(no, 70); continue; }
    scores.set(no, Math.round(30 + (1 - (d.bestTimeSeconds - fastest) / range) * 70));
  }
  return scores;
}

// ========================================================
// V1 METRICS (reused)
// ========================================================

function calcRecentForm(pastRaces: PastRace[]): number {
  const recent = pastRaces.slice(0, 5);
  if (recent.length === 0) return 50;
  let total = 0, count = 0;
  for (const r of recent) { const f = parseFinish(r.Finish); if (!f) continue; total += finishToScore(f.position, f.total); count++; }
  return count > 0 ? Math.round(total / count) : 50;
}

function calcSurfaceAffinity(pastRaces: PastRace[], surface: string): number {
  const ns = normalizeSurface(surface);
  const sr = pastRaces.filter(r => normalizeSurface(r.PistFilter) === ns);
  if (sr.length === 0) return 30;
  let total = 0, count = 0;
  for (const r of sr.slice(0, 10)) { const f = parseFinish(r.Finish); if (!f) continue; total += finishToScore(f.position, f.total); count++; }
  return count > 0 ? Math.round(total / count) : 30;
}

function calcDistanceAffinity(pastRaces: PastRace[], dist: number): number {
  const dr = pastRaces.filter(r => Math.abs(r.MesafeFiltre - dist) <= 200);
  if (dr.length === 0) return 30;
  let total = 0, count = 0;
  for (const r of dr.slice(0, 10)) { const f = parseFinish(r.Finish); if (!f) continue; total += finishToScore(f.position, f.total); count++; }
  return count > 0 ? Math.round(total / count) : 30;
}

function calcWinRate(pastRaces: PastRace[]): number {
  if (pastRaces.length === 0) return 0;
  let wins = 0, count = 0;
  for (const r of pastRaces) { const f = parseFinish(r.Finish); if (!f) continue; if (f.position === 1) wins++; count++; }
  return count > 0 ? Math.round((wins / count) * 100) : 0;
}

function calcTop3Rate(pastRaces: PastRace[]): number {
  if (pastRaces.length === 0) return 0;
  let top3 = 0, count = 0;
  for (const r of pastRaces) { const f = parseFinish(r.Finish); if (!f) continue; if (f.position <= 3) top3++; count++; }
  return count > 0 ? Math.round((top3 / count) * 100) : 0;
}

function calcTrackFamiliarity(pastRaces: PastRace[], city: string): number {
  const nc = city.toUpperCase().trim();
  const tr = pastRaces.filter(r => r.SehirFiltre.toUpperCase().trim() === nc);
  if (tr.length === 0) return 20;
  let total = 0, count = 0;
  for (const r of tr.slice(0, 10)) { const f = parseFinish(r.Finish); if (!f) continue; total += finishToScore(f.position, f.total); count++; }
  const bonus = Math.min(tr.length * 2, 10);
  return Math.min(100, Math.round((count > 0 ? total / count : 20) + bonus));
}

function calcAGFScore(pastRaces: PastRace[]): number {
  const vals = pastRaces.slice(0, 10).map(r => r.AGF ? parseFloat(r.AGF) : null).filter((v): v is number => v !== null && !isNaN(v));
  if (vals.length === 0) return 40;
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return Math.max(0, Math.min(100, Math.round((avg / 25) * 100)));
}

// ========================================================
// NEW V2 METRICS
// ========================================================

/**
 * Jockey Performance (0-100)
 * Compares performance WITH current jockey vs WITHOUT
 * Also checks if jockey recently changed (new jockey signal)
 */
function calcJockeyPerformance(pastRaces: PastRace[], currentJockey: string): number {
  if (pastRaces.length === 0) return 50;

  const jockeyNorm = currentJockey.toUpperCase().trim();

  // Races with this jockey
  const withJockey = pastRaces.filter(r => r.Jokey.toUpperCase().trim() === jockeyNorm);
  // Races without this jockey
  const withoutJockey = pastRaces.filter(r => r.Jokey.toUpperCase().trim() !== jockeyNorm);

  if (withJockey.length === 0) {
    // New jockey — never rode this horse before
    // Slightly negative (unknown combination), but check if top jockey based on recent races
    const lastJockey = pastRaces[0]?.Jokey?.toUpperCase().trim();
    if (lastJockey && lastJockey !== jockeyNorm) {
      // Jockey change detected — could be positive or negative
      // Give neutral-slightly-positive score (new jockey might be an upgrade)
      return 55;
    }
    return 45;
  }

  // Calculate avg finish score with this jockey
  let withScore = 0, withCount = 0;
  for (const r of withJockey.slice(0, 10)) {
    const f = parseFinish(r.Finish);
    if (!f) continue;
    withScore += finishToScore(f.position, f.total);
    withCount++;
  }

  if (withCount === 0) return 50;
  const avgWith = withScore / withCount;

  // If we also have data without this jockey, compare
  if (withoutJockey.length > 0) {
    let withoutScore = 0, withoutCount = 0;
    for (const r of withoutJockey.slice(0, 10)) {
      const f = parseFinish(r.Finish);
      if (!f) continue;
      withoutScore += finishToScore(f.position, f.total);
      withoutCount++;
    }
    if (withoutCount > 0) {
      const avgWithout = withoutScore / withoutCount;
      // If performs better with this jockey → bonus
      const diff = avgWith - avgWithout;
      // Combine: base performance + comparison bonus
      return Math.min(100, Math.max(0, Math.round(avgWith + diff * 0.3)));
    }
  }

  return Math.round(avgWith);
}

/**
 * Weight Change Score (0-100)
 * Compares today's weight with past winning/placing weights
 * Lighter than historical winning weight = advantage
 */
function calcWeightChange(pastRaces: PastRace[], todayWeight: number): number {
  if (pastRaces.length === 0 || todayWeight === 0) return 50;

  // Get weights from winning races (or top-3 races)
  const goodRaces = pastRaces.filter(r => {
    const f = parseFinish(r.Finish);
    return f && f.position <= 3;
  });

  const pastWeights = (goodRaces.length > 0 ? goodRaces : pastRaces.slice(0, 10))
    .map(r => parseFloat(r.Kilo))
    .filter(w => !isNaN(w) && w > 0);

  if (pastWeights.length === 0) return 50;

  const avgPastWeight = pastWeights.reduce((a, b) => a + b, 0) / pastWeights.length;
  const diff = todayWeight - avgPastWeight;

  // diff < 0: lighter today → advantage (up to +20 score from baseline)
  // diff > 0: heavier today → disadvantage (down to -20 from baseline)
  // Each kg difference = ~5 points impact
  const impact = -diff * 5;
  const score = 50 + Math.max(-30, Math.min(30, impact));

  return Math.round(Math.max(0, Math.min(100, score)));
}

/**
 * Rest Period Score (0-100)
 * Evaluates days since last race:
 * - < 7 days: Too short (tired) → low score
 * - 7-14 days: Slightly short but acceptable
 * - 14-35 days: Optimal → high score
 * - 35-60 days: Acceptable but declining
 * - > 60 days: Too long (rust/injury) → low score
 */
function calcRestPeriod(pastRaces: PastRace[], raceDate: number): number {
  if (pastRaces.length === 0) return 40;

  const lastRaceDateStr = pastRaces[0].Tarih; // "03/05/26"
  if (!lastRaceDateStr) return 40;

  const parts = lastRaceDateStr.split('/');
  if (parts.length !== 3) return 40;

  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  let year = parseInt(parts[2], 10);
  if (year < 100) year += 2000;

  const lastDate = new Date(year, month - 1, day);
  const todayDate = new Date(raceDate);

  const diffMs = todayDate.getTime() - lastDate.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return 40; // invalid data

  // Scoring curve
  if (diffDays <= 6) return 25;           // too short — fatigued
  if (diffDays <= 10) return 50;          // short but manageable
  if (diffDays <= 14) return 75;          // good
  if (diffDays <= 28) return 90;          // optimal
  if (diffDays <= 35) return 80;          // still good
  if (diffDays <= 45) return 65;          // acceptable
  if (diffDays <= 60) return 50;          // getting rusty
  if (diffDays <= 90) return 35;          // long break
  return 20;                               // very long absence
}

// ========================================================
// V2 OVERALL SCORE
// ========================================================

function calcOverallScoreV2(metrics: AnalysisMetrics): number {
  const w = {
    timeComparison:     0.25,
    recentForm:         0.10,
    jockeyPerformance:  0.12,
    weightChange:       0.10,
    restPeriod:         0.08,
    surfaceAffinity:    0.08,
    distanceAffinity:   0.08,
    winRate:            0.07,
    agf:                0.05,
    top3Rate:           0.03,
    trackFamiliarity:   0.04,
  };

  return Math.round(
    metrics.timeComparison * w.timeComparison +
    metrics.recentForm * w.recentForm +
    (metrics.jockeyPerformance || 50) * w.jockeyPerformance +
    (metrics.weightChange || 50) * w.weightChange +
    (metrics.restPeriod || 40) * w.restPeriod +
    metrics.surfaceAffinity * w.surfaceAffinity +
    metrics.distanceAffinity * w.distanceAffinity +
    metrics.winRate * w.winRate +
    metrics.agf * w.agf +
    metrics.top3Rate * w.top3Rate +
    metrics.trackFamiliarity * w.trackFamiliarity
  );
}

// ========================================================
// SURPRISE HORSE (reused from V1 with minor adaptations)
// ========================================================

function findSurpriseHorse(rankedHorses: HorseAnalysis[], run: Run, city: string): SurpriseHorse | null {
  const candidates = rankedHorses.filter(h => h.rank > 3);
  if (candidates.length === 0) return null;

  const ns = normalizeSurface(run.tc);
  let best: { horse: HorseAnalysis; score: number; factors: SurpriseFactor[]; reason: string } | null = null;

  for (const c of candidates) {
    if (c.pastRaces.length < 2) continue;
    let s = 0;
    const factors: SurpriseFactor[] = [];

    // Form trend
    if (c.pastRaces.length >= 4) {
      const r3 = c.pastRaces.slice(0, 3), p3 = c.pastRaces.slice(3, 6);
      const rAvg = avgFS(r3), pAvg = avgFS(p3);
      if (rAvg !== null && pAvg !== null && rAvg - pAvg > 0) {
        const trend = Math.min(1, (rAvg - pAvg) / 20);
        s += trend * 30;
        factors.push({ label: 'Form Trendi', value: trend > 0.5 ? 'Güçlü yükseliş' : 'Yükselişte', emoji: '📈' });
      }
    }

    // Exact wins
    const ew = c.pastRaces.filter(r => normalizeSurface(r.PistFilter) === ns && r.MesafeFiltre === run.l && r.Finish.startsWith('1/'));
    if (ew.length > 0) { s += 25; factors.push({ label: 'Bu Mesafe+Zeminde Kazanmış', value: `${ew.length} kez 1.`, emoji: '🏆' }); }

    // City wins
    const cw = c.pastRaces.filter(r => r.SehirFiltre.toUpperCase().trim() === city.toUpperCase().trim() && r.Finish.startsWith('1/'));
    if (cw.length > 0) { s += 15; factors.push({ label: `${city} Kazanma`, value: `${cw.length} galibiyet`, emoji: '🏟️' }); }

    // Jockey advantage (V2 specific)
    if (c.metrics.jockeyPerformance && c.metrics.jockeyPerformance >= 65) {
      s += 15;
      factors.push({ label: 'Jokey Uyumu', value: 'Güçlü kombinasyon', emoji: '🏇' });
    }

    // Weight advantage (V2 specific)
    if (c.metrics.weightChange && c.metrics.weightChange >= 65) {
      s += 10;
      factors.push({ label: 'Kilo Avantajı', value: 'Geçmişe göre hafif', emoji: '⚖️' });
    }

    if (factors.length >= 2 && s > (best?.score || 0)) {
      const parts = factors.map(f => {
        if (f.emoji === '📈') return 'son koşularda form yükselişi gösteriyor';
        if (f.emoji === '🏆') return `${run.l}m ${run.tc} zemininde kazanmış`;
        if (f.emoji === '🏟️') return 'bu hipodromda galibiyet tecrübesi var';
        if (f.emoji === '🏇') return 'mevcut jokeyiyle güçlü bir uyum sergiliyor';
        if (f.emoji === '⚖️') return 'bugün taşıyacağı kilo avantaj sağlıyor';
        return '';
      }).filter(Boolean);
      best = { horse: c, score: s, factors, reason: `${c.horse.n}; ${parts.join(', ')}.` };
    }
  }

  if (!best && candidates.length > 0) {
    const fb = candidates[0];
    best = { horse: fb, score: 0, factors: [{ label: 'En İyi 4.', value: `${fb.score} puan`, emoji: '🔍' }], reason: `${fb.horse.n} genel skoruyla ilk 3'ün hemen ardında.` };
  }

  return best ? { horse: best.horse, reason: best.reason, factors: best.factors } : null;
}

function avgFS(races: PastRace[]): number | null {
  let t = 0, c = 0;
  for (const r of races) { const f = parseFinish(r.Finish); if (!f) continue; t += finishToScore(f.position, f.total); c++; }
  return c > 0 ? t / c : null;
}

// ========================================================
// PUBLIC API — V2 analyzeRun
// ========================================================

export function analyzeRunV2(
  run: Run,
  horsesData: Map<number, PastRace[]>,
  city: string,
  raceTimestamp: number
): RunAnalysis {
  // Step 1: Time data
  const htd = new Map<number, HorseTimeData>();
  for (const h of run.h) {
    const pr = horsesData.get(h.no) || [];
    const td = getHorseTimeData(pr, run.l, run.tc);
    td.horseNo = h.no;
    htd.set(h.no, td);
  }

  // Step 2: Time comparison scores
  const ts = calcTimeComparisonScores(htd);

  // Step 3: All metrics per horse (V1 + V2)
  const horses: HorseAnalysis[] = run.h.map(horse => {
    const pastRaces = horsesData.get(horse.no) || [];
    const timeData = htd.get(horse.no)!;

    const metrics: AnalysisMetrics = {
      timeComparison: ts.get(horse.no) || 40,
      recentForm: calcRecentForm(pastRaces),
      surfaceAffinity: calcSurfaceAffinity(pastRaces, run.tc),
      distanceAffinity: calcDistanceAffinity(pastRaces, run.l),
      winRate: calcWinRate(pastRaces),
      top3Rate: calcTop3Rate(pastRaces),
      trackFamiliarity: calcTrackFamiliarity(pastRaces, city),
      agf: calcAGFScore(pastRaces),
      // V2 metrics
      jockeyPerformance: calcJockeyPerformance(pastRaces, horse.jk),
      weightChange: calcWeightChange(pastRaces, horse.w),
      restPeriod: calcRestPeriod(pastRaces, raceTimestamp),
    };

    return {
      horse, pastRaces,
      score: calcOverallScoreV2(metrics),
      metrics, rank: 0,
      bestTime: timeData.bestTimeStr,
      avgTime: timeData.avgTimeStr,
    };
  });

  // Step 4: Sort & rank
  horses.sort((a, b) => b.score - a.score);
  horses.forEach((h, i) => { h.rank = i + 1; });

  // Step 5: Surprise
  const surprise = findSurpriseHorse(horses, run, city);

  return { run, horses, surprise };
}
