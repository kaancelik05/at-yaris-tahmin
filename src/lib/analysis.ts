import { PastRace, HorseAnalysis, AnalysisMetrics, Horse, Run, RunAnalysis, SurpriseHorse, SurpriseFactor } from '@/types';

// ========================================================
// UTILITY FUNCTIONS (exported for reuse by analysis-v2)
// ========================================================

export function parseFinish(finish: string): { position: number; total: number } | null {
  const parts = finish.split('/');
  if (parts.length !== 2) return null;
  const position = parseInt(parts[0], 10);
  const total = parseInt(parts[1], 10);
  if (isNaN(position) || isNaN(total) || total === 0) return null;
  return { position, total };
}

export function normalizeSurface(surface: string): string {
  const s = surface.toUpperCase().trim();
  if (s.includes('ÇİM')) return 'ÇİM';
  if (s.includes('SENTETİK')) return 'SENTETİK';
  if (s.includes('KUM')) return 'KUM';
  return s;
}

export function parseTimeToSeconds(timeStr: string): number | null {
  if (!timeStr || timeStr.trim() === '') return null;
  const cleaned = timeStr.trim();
  const match = cleaned.match(/^(\d+):(\d+)\.(\d+)$/);
  if (!match) return null;
  const minutes = parseInt(match[1], 10);
  const seconds = parseInt(match[2], 10);
  const centiseconds = parseInt(match[3], 10);
  if (isNaN(minutes) || isNaN(seconds) || isNaN(centiseconds)) return null;
  return minutes * 60 + seconds + centiseconds / 100;
}

export function secondsToTimeStr(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const secs = Math.floor(seconds);
  const centis = Math.round((seconds - secs) * 100);
  return `${minutes}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function finishToScore(position: number, total: number): number {
  if (total <= 1) return 100;
  return 100 * (1 - (position - 1) / (total - 1));
}

// ========================================================
// TIME COMPARISON — PRIMARY METRIC (35%)
// ========================================================

/**
 * Represents a horse's time data for comparison
 */
interface HorseTimeData {
  horseNo: number;
  bestTimeSeconds: number | null; // best time at exact distance+surface
  avgTimeSeconds: number | null;  // average time at same surface (fallback)
  bestTimeStr: string | null;
  avgTimeStr: string | null;
  matchType: 'exact' | 'surface' | 'none'; // quality of match
}

/**
 * Extract best time for a horse at exact distance + surface match
 * Falls back to same surface average if no exact match
 * NEVER compares across different surfaces
 */
function getHorseTimeData(
  pastRaces: PastRace[],
  targetDistance: number,
  targetSurface: string
): HorseTimeData {
  const normalizedSurface = normalizeSurface(targetSurface);

  // Step 1: Find exact distance + surface matches
  const exactMatches = pastRaces.filter(r =>
    normalizeSurface(r.PistFilter) === normalizedSurface &&
    r.MesafeFiltre === targetDistance
  );

  if (exactMatches.length > 0) {
    const times = exactMatches
      .map(r => parseTimeToSeconds(r.BitirisDerece))
      .filter((t): t is number => t !== null);

    if (times.length > 0) {
      const bestTime = Math.min(...times);
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      return {
        horseNo: 0,
        bestTimeSeconds: bestTime,
        avgTimeSeconds: avgTime,
        bestTimeStr: secondsToTimeStr(bestTime),
        avgTimeStr: secondsToTimeStr(avgTime),
        matchType: 'exact',
      };
    }
  }

  // Step 2: Fallback — same surface, similar distance (±300m)
  // Normalize time to target distance using ratio
  const sameSurfaceRaces = pastRaces.filter(r =>
    normalizeSurface(r.PistFilter) === normalizedSurface &&
    Math.abs(r.MesafeFiltre - targetDistance) <= 300
  );

  if (sameSurfaceRaces.length > 0) {
    const normalizedTimes: number[] = [];

    for (const race of sameSurfaceRaces) {
      const time = parseTimeToSeconds(race.BitirisDerece);
      if (time === null) continue;

      // Normalize: if race was at different distance, scale proportionally
      // Speed ≈ distance / time → normalized_time = time × (targetDistance / raceDistance)
      const ratio = targetDistance / race.MesafeFiltre;
      const normalizedTime = time * ratio;
      normalizedTimes.push(normalizedTime);
    }

    if (normalizedTimes.length > 0) {
      const bestTime = Math.min(...normalizedTimes);
      const avgTime = normalizedTimes.reduce((a, b) => a + b, 0) / normalizedTimes.length;
      return {
        horseNo: 0,
        bestTimeSeconds: bestTime,
        avgTimeSeconds: avgTime,
        bestTimeStr: secondsToTimeStr(bestTime),
        avgTimeStr: secondsToTimeStr(avgTime),
        matchType: 'surface',
      };
    }
  }

  // Step 3: No usable data on this surface
  return {
    horseNo: 0,
    bestTimeSeconds: null,
    avgTimeSeconds: null,
    bestTimeStr: null,
    avgTimeStr: null,
    matchType: 'none',
  };
}

/**
 * Compare times across all horses in a run
 * Returns a score 0-100 for each horse: fastest = 100, slowest = 0
 */
function calcTimeComparisonScores(
  horsesTimeData: Map<number, HorseTimeData>
): Map<number, number> {
  const scores = new Map<number, number>();

  // Use bestTimeSeconds for comparison (prefer exact, then surface-normalized)
  const validTimes: { horseNo: number; time: number }[] = [];

  for (const [horseNo, data] of horsesTimeData) {
    const time = data.bestTimeSeconds;
    if (time !== null) {
      validTimes.push({ horseNo, time });
    }
  }

  if (validTimes.length === 0) {
    // No time data at all — give neutral score
    for (const [horseNo] of horsesTimeData) {
      scores.set(horseNo, 40);
    }
    return scores;
  }

  // Find fastest and slowest times
  const fastest = Math.min(...validTimes.map(v => v.time));
  const slowest = Math.max(...validTimes.map(v => v.time));
  const range = slowest - fastest;

  for (const [horseNo, data] of horsesTimeData) {
    const time = data.bestTimeSeconds;
    if (time === null) {
      // No comparable time → penalty
      scores.set(horseNo, 20);
      continue;
    }

    if (range === 0) {
      // All horses have same time
      scores.set(horseNo, 70);
      continue;
    }

    // Linear scale: fastest = 100, slowest = 30 (not 0, because even slowest has data)
    const normalized = 1 - (time - fastest) / range;
    const score = 30 + normalized * 70; // range: 30-100
    scores.set(horseNo, Math.round(score));
  }

  return scores;
}

// ========================================================
// AGF METRIC — MINOR (5%)
// ========================================================

/**
 * Calculate AGF-based form score (0-100)
 * Higher AGF = better form. Uses average of last 5 races' AGF values.
 */
function calcAGFScore(pastRaces: PastRace[]): number {
  const recentWithAGF = pastRaces
    .slice(0, 10)
    .map(r => r.AGF ? parseFloat(r.AGF) : null)
    .filter((v): v is number => v !== null && !isNaN(v));

  if (recentWithAGF.length === 0) return 40; // no data → neutral-low

  const avgAGF = recentWithAGF.reduce((a, b) => a + b, 0) / recentWithAGF.length;

  // AGF ranges roughly 0-30+. Typical good AGF is 10-25.
  // Scale: 0 → 0, 10 → 50, 20 → 80, 30+ → 100
  const score = Math.min(100, Math.round((avgAGF / 25) * 100));
  return Math.max(0, score);
}

// ========================================================
// OTHER METRICS (kept but reweighted)
// ========================================================

/**
 * Calculate recent form score (0-100)
 * Based on last 5 races finish positions
 */
function calcRecentForm(pastRaces: PastRace[]): number {
  const recent = pastRaces.slice(0, 5);
  if (recent.length === 0) return 50;

  let totalScore = 0;
  let count = 0;

  for (const race of recent) {
    const finish = parseFinish(race.Finish);
    if (!finish) continue;
    totalScore += finishToScore(finish.position, finish.total);
    count++;
  }

  return count > 0 ? Math.round(totalScore / count) : 50;
}

/**
 * Calculate surface affinity score (0-100)
 */
function calcSurfaceAffinity(pastRaces: PastRace[], todaySurface: string): number {
  const normalized = normalizeSurface(todaySurface);
  const surfaceRaces = pastRaces.filter(r => normalizeSurface(r.PistFilter) === normalized);

  if (surfaceRaces.length === 0) return 30;

  let totalScore = 0;
  let count = 0;

  for (const race of surfaceRaces.slice(0, 10)) {
    const finish = parseFinish(race.Finish);
    if (!finish) continue;
    totalScore += finishToScore(finish.position, finish.total);
    count++;
  }

  return count > 0 ? Math.round(totalScore / count) : 30;
}

/**
 * Calculate distance affinity score (0-100)
 */
function calcDistanceAffinity(pastRaces: PastRace[], todayDistance: number): number {
  const tolerance = 200;
  const distanceRaces = pastRaces.filter(
    r => Math.abs(r.MesafeFiltre - todayDistance) <= tolerance
  );

  if (distanceRaces.length === 0) return 30;

  let totalScore = 0;
  let count = 0;

  for (const race of distanceRaces.slice(0, 10)) {
    const finish = parseFinish(race.Finish);
    if (!finish) continue;
    totalScore += finishToScore(finish.position, finish.total);
    count++;
  }

  return count > 0 ? Math.round(totalScore / count) : 30;
}

/**
 * Calculate overall win rate (0-100)
 */
function calcWinRate(pastRaces: PastRace[]): number {
  if (pastRaces.length === 0) return 0;
  let wins = 0;
  let count = 0;
  for (const race of pastRaces) {
    const finish = parseFinish(race.Finish);
    if (!finish) continue;
    if (finish.position === 1) wins++;
    count++;
  }
  return count > 0 ? Math.round((wins / count) * 100) : 0;
}

/**
 * Calculate top 3 finish rate (0-100)
 */
function calcTop3Rate(pastRaces: PastRace[]): number {
  if (pastRaces.length === 0) return 0;
  let top3 = 0;
  let count = 0;
  for (const race of pastRaces) {
    const finish = parseFinish(race.Finish);
    if (!finish) continue;
    if (finish.position <= 3) top3++;
    count++;
  }
  return count > 0 ? Math.round((top3 / count) * 100) : 0;
}

/**
 * Calculate track familiarity (0-100)
 */
function calcTrackFamiliarity(pastRaces: PastRace[], city: string): number {
  const normalizedCity = city.toUpperCase().trim();
  const trackRaces = pastRaces.filter(
    r => r.SehirFiltre.toUpperCase().trim() === normalizedCity
  );

  if (trackRaces.length === 0) return 20;

  let totalScore = 0;
  let count = 0;
  for (const race of trackRaces.slice(0, 10)) {
    const finish = parseFinish(race.Finish);
    if (!finish) continue;
    totalScore += finishToScore(finish.position, finish.total);
    count++;
  }

  const familiarityBonus = Math.min(trackRaces.length * 2, 10);
  const baseScore = count > 0 ? totalScore / count : 20;
  return Math.min(100, Math.round(baseScore + familiarityBonus));
}

// ========================================================
// OVERALL SCORE CALCULATION — New weight distribution
// ========================================================

/**
 * Calculate overall score with new weights:
 * Time Comparison is the PRIMARY factor (35%)
 */
function calcOverallScore(metrics: AnalysisMetrics): number {
  const weights = {
    timeComparison:   0.35,  // PRIMARY — race time comparison
    recentForm:       0.15,
    surfaceAffinity:  0.10,
    distanceAffinity: 0.10,
    winRate:          0.10,
    top3Rate:         0.05,
    trackFamiliarity: 0.05,
    agf:              0.10,
  };

  const score =
    metrics.timeComparison * weights.timeComparison +
    metrics.recentForm * weights.recentForm +
    metrics.surfaceAffinity * weights.surfaceAffinity +
    metrics.distanceAffinity * weights.distanceAffinity +
    metrics.winRate * weights.winRate +
    metrics.top3Rate * weights.top3Rate +
    metrics.trackFamiliarity * weights.trackFamiliarity +
    metrics.agf * weights.agf;

  return Math.round(score);
}

// ========================================================
// PUBLIC API
// ========================================================

/**
 * Analyze all horses in a run and rank them.
 * This is the main entry point — it handles time comparison across horses.
 */
export function analyzeRun(
  run: Run,
  horsesData: Map<number, PastRace[]>,
  city: string
): RunAnalysis {
  // Step 1: Gather time data for ALL horses in this run (for cross-comparison)
  const horsesTimeData = new Map<number, HorseTimeData>();
  for (const horse of run.h) {
    const pastRaces = horsesData.get(horse.no) || [];
    const timeData = getHorseTimeData(pastRaces, run.l, run.tc);
    timeData.horseNo = horse.no;
    horsesTimeData.set(horse.no, timeData);
  }

  // Step 2: Calculate time comparison scores (relative to each other)
  const timeScores = calcTimeComparisonScores(horsesTimeData);

  // Step 3: Calculate all metrics per horse
  const horses: HorseAnalysis[] = run.h.map(horse => {
    const pastRaces = horsesData.get(horse.no) || [];
    const timeData = horsesTimeData.get(horse.no)!;

    const metrics: AnalysisMetrics = {
      timeComparison: timeScores.get(horse.no) || 40,
      recentForm: calcRecentForm(pastRaces),
      surfaceAffinity: calcSurfaceAffinity(pastRaces, run.tc),
      distanceAffinity: calcDistanceAffinity(pastRaces, run.l),
      winRate: calcWinRate(pastRaces),
      top3Rate: calcTop3Rate(pastRaces),
      trackFamiliarity: calcTrackFamiliarity(pastRaces, city),
      agf: calcAGFScore(pastRaces),
    };

    return {
      horse,
      pastRaces,
      score: calcOverallScore(metrics),
      metrics,
      rank: 0,
      bestTime: timeData.bestTimeStr,
      avgTime: timeData.avgTimeStr,
    };
  });

  // Step 4: Sort by score descending and assign ranks
  horses.sort((a, b) => b.score - a.score);
  horses.forEach((h, i) => {
    h.rank = i + 1;
  });

  // Step 5: Find surprise horse (from outside top 3)
  const surprise = findSurpriseHorse(horses, run, city);

  return { run, horses, surprise };
}

// ========================================================
// SURPRISE HORSE ALGORITHM
// ========================================================



/**
 * Find a surprise horse that could upset the top 3.
 * Uses completely different evaluation criteria than main scoring:
 * 
 * 1. Form Trend — Is the horse IMPROVING? (last 3 vs previous 3)
 * 2. Track/Surface Win — Has won at exact distance+surface before
 * 3. Peak Speed — Best single race time is competitive  
 * 4. Ganyan Value — High ganyan = market undervalues, more upset potential
 * 5. Class Drop — Previously competed in higher classes
 */
function findSurpriseHorse(
  rankedHorses: HorseAnalysis[],
  run: Run,
  city: string
): SurpriseHorse | null {
  // Only consider horses ranked 4th and below
  const candidates = rankedHorses.filter(h => h.rank > 3);
  if (candidates.length === 0) return null;

  const normalizedSurface = normalizeSurface(run.tc);

  let bestCandidate: {
    horse: HorseAnalysis;
    surpriseScore: number;
    factors: SurpriseFactor[];
    reason: string;
  } | null = null;

  for (const candidate of candidates) {
    const { pastRaces } = candidate;
    if (pastRaces.length < 2) continue; // need some history

    let surpriseScore = 0;
    const factors: SurpriseFactor[] = [];

    // --- Factor 1: Form Trend (is the horse improving?) ---
    const formTrend = calcFormTrend(pastRaces);
    if (formTrend > 0) {
      surpriseScore += formTrend * 30; // up to 30 points
      const trendLabel = formTrend > 0.5 ? 'Güçlü yükseliş' : 'Yükselişte';
      factors.push({
        label: 'Form Trendi',
        value: trendLabel,
        emoji: '📈',
      });
    }

    // --- Factor 2: Track/Surface/Distance Win ---
    const exactWins = pastRaces.filter(r =>
      normalizeSurface(r.PistFilter) === normalizedSurface &&
      r.MesafeFiltre === run.l &&
      r.Finish.startsWith('1/')
    );
    if (exactWins.length > 0) {
      surpriseScore += 25;
      factors.push({
        label: 'Bu Mesafe+Zeminde Kazanmış',
        value: `${exactWins.length} kez 1.`,
        emoji: '🏆',
      });
    }

    // --- Factor 3: Same city wins ---
    const cityWins = pastRaces.filter(r =>
      r.SehirFiltre.toUpperCase().trim() === city.toUpperCase().trim() &&
      r.Finish.startsWith('1/')
    );
    if (cityWins.length > 0) {
      surpriseScore += 15;
      factors.push({
        label: `${city} Kazanma`,
        value: `${cityWins.length} galibiyet`,
        emoji: '🏟️',
      });
    }

    // --- Factor 4: Peak Speed (best single time vs top 3 average) ---
    const top3Horses = rankedHorses.slice(0, 3);
    const peakSpeedFactor = calcPeakSpeedFactor(candidate, top3Horses, run);
    if (peakSpeedFactor.competitive) {
      surpriseScore += 20;
      factors.push({
        label: 'Zirve Hız',
        value: peakSpeedFactor.description,
        emoji: '⚡',
      });
    }

    // --- Factor 5: High Ganyan (market undervaluation) ---
    const ganyanFactor = calcGanyanFactor(pastRaces);
    if (ganyanFactor.hasValue) {
      surpriseScore += ganyanFactor.score;
      factors.push({
        label: 'Ganyan Değeri',
        value: ganyanFactor.description,
        emoji: '💰',
      });
    }

    // --- Factor 6: Recent improved finish position ---
    const recentJump = calcRecentJump(pastRaces);
    if (recentJump > 0) {
      surpriseScore += recentJump * 10;
      factors.push({
        label: 'Son Koşu Sıçraması',
        value: `${recentJump} sıra yükseliş`,
        emoji: '🚀',
      });
    }

    // Only consider if horse has at least 2 surprise factors
    if (factors.length >= 2 && surpriseScore > (bestCandidate?.surpriseScore || 0)) {
      const reason = buildSurpriseReason(candidate, factors, run);
      bestCandidate = { horse: candidate, surpriseScore, factors, reason };
    }
  }

  // Fallback: if no strong surprise candidate, pick the best from remaining
  if (!bestCandidate && candidates.length > 0) {
    const fallback = candidates[0]; // highest scored outside top 3
    const factors: SurpriseFactor[] = [{
      label: 'En İyi 4.',
      value: `${fallback.score} puan`,
      emoji: '🔍',
    }];
    bestCandidate = {
      horse: fallback,
      surpriseScore: 0,
      factors,
      reason: `${fallback.horse.n} genel skoruyla ilk 3'ün hemen ardında ve sürpriz yapma potansiyeli taşıyor.`,
    };
  }

  if (!bestCandidate) return null;

  return {
    horse: bestCandidate.horse,
    reason: bestCandidate.reason,
    factors: bestCandidate.factors,
  };
}

/**
 * Calculate form trend: compare last 3 races vs previous 3 races
 * Returns 0-1 (0 = declining/flat, 1 = strong improvement)
 */
function calcFormTrend(pastRaces: PastRace[]): number {
  if (pastRaces.length < 4) return 0;

  const recent3 = pastRaces.slice(0, 3);
  const prev3 = pastRaces.slice(3, 6);

  if (prev3.length === 0) return 0;

  const recentAvg = avgFinishScore(recent3);
  const prevAvg = avgFinishScore(prev3);

  if (recentAvg === null || prevAvg === null) return 0;

  // Improvement = how much better recent is vs previous
  const improvement = recentAvg - prevAvg;
  if (improvement <= 0) return 0;

  // Normalize: 20+ points improvement = 1.0
  return Math.min(1, improvement / 20);
}

function avgFinishScore(races: PastRace[]): number | null {
  let total = 0;
  let count = 0;
  for (const r of races) {
    const f = parseFinish(r.Finish);
    if (!f) continue;
    total += finishToScore(f.position, f.total);
    count++;
  }
  return count > 0 ? total / count : null;
}

/**
 * Compare candidate's best time against top 3 average time
 */
function calcPeakSpeedFactor(
  candidate: HorseAnalysis,
  top3: HorseAnalysis[],
  run: Run
): { competitive: boolean; description: string } {
  const normalizedSurface = normalizeSurface(run.tc);

  // Get candidate's best time at same surface
  const candidateTimes = candidate.pastRaces
    .filter(r => normalizeSurface(r.PistFilter) === normalizedSurface)
    .map(r => ({ time: parseTimeToSeconds(r.BitirisDerece), distance: r.MesafeFiltre }))
    .filter((t): t is { time: number; distance: number } => t.time !== null);

  if (candidateTimes.length === 0) {
    return { competitive: false, description: '' };
  }

  // Normalize times to target distance
  const normalizedCandidateTimes = candidateTimes.map(t => t.time * (run.l / t.distance));
  const candidateBest = Math.min(...normalizedCandidateTimes);

  // Get top 3 average best time
  const top3BestTimes: number[] = [];
  for (const h of top3) {
    const times = h.pastRaces
      .filter(r => normalizeSurface(r.PistFilter) === normalizedSurface)
      .map(r => ({ time: parseTimeToSeconds(r.BitirisDerece), distance: r.MesafeFiltre }))
      .filter((t): t is { time: number; distance: number } => t.time !== null);

    if (times.length > 0) {
      const normalized = times.map(t => t.time * (run.l / t.distance));
      top3BestTimes.push(Math.min(...normalized));
    }
  }

  if (top3BestTimes.length === 0) {
    return { competitive: true, description: 'Rakiplerde süre verisi yok' };
  }

  const top3Avg = top3BestTimes.reduce((a, b) => a + b, 0) / top3BestTimes.length;
  const diff = candidateBest - top3Avg;
  const diffPercent = (diff / top3Avg) * 100;

  // Competitive if within 2% of top 3 average
  if (diffPercent <= 2) {
    const desc = diffPercent <= 0
      ? `En iyi süresi rakiplerden daha hızlı!`
      : `En iyi süresi rakiplere çok yakın (%${Math.abs(diffPercent).toFixed(1)} fark)`;
    return { competitive: true, description: desc };
  }

  return { competitive: false, description: '' };
}

/**
 * Analyze ganyan history for upset potential
 * Horses that have won/placed with high ganyan = can surprise again
 */
function calcGanyanFactor(pastRaces: PastRace[]): { hasValue: boolean; score: number; description: string } {
  // Look for wins or top-3 finishes where ganyan was high (>5.0)
  const upsetRaces = pastRaces.filter(r => {
    const f = parseFinish(r.Finish);
    if (!f || f.position > 3) return false;
    const ganyan = parseFloat(r.Ganyan);
    return !isNaN(ganyan) && ganyan >= 5.0;
  });

  if (upsetRaces.length === 0) {
    return { hasValue: false, score: 0, description: '' };
  }

  const bestUpset = upsetRaces.reduce((best, r) => {
    const g = parseFloat(r.Ganyan);
    return g > best ? g : best;
  }, 0);

  return {
    hasValue: true,
    score: Math.min(15, upsetRaces.length * 5),
    description: `${upsetRaces.length} kez yüksek ganyanda (${bestUpset.toFixed(1)}₺) derece yaptı`,
  };
}

/**
 * Calculate recent position jump (last race vs previous)
 * Returns number of positions improved (0 if no improvement)
 */
function calcRecentJump(pastRaces: PastRace[]): number {
  if (pastRaces.length < 2) return 0;

  const last = parseFinish(pastRaces[0].Finish);
  const prev = parseFinish(pastRaces[1].Finish);

  if (!last || !prev) return 0;

  // Normalize to same scale
  const lastPct = last.position / last.total;
  const prevPct = prev.position / prev.total;

  // If last race is significantly better than previous
  const improvement = prevPct - lastPct;
  if (improvement <= 0.1) return 0;

  // Convert to approximate position improvement
  return Math.round(improvement * 10);
}

/**
 * Build a human-readable Turkish surprise reason
 */
function buildSurpriseReason(
  candidate: HorseAnalysis,
  factors: SurpriseFactor[],
  run: Run
): string {
  const parts: string[] = [];

  for (const f of factors) {
    switch (f.emoji) {
      case '📈':
        parts.push('son koşularda belirgin bir form yükselişi gösteriyor');
        break;
      case '🏆':
        parts.push(`${run.l}m ${run.tc} zemininde daha önce kazanmış`);
        break;
      case '🏟️':
        parts.push('bu hipodromda galibiyet tecrübesi var');
        break;
      case '⚡':
        parts.push('en iyi süresi ilk 3 adayla rekabet edebilecek düzeyde');
        break;
      case '💰':
        parts.push('daha önce yüksek ganyanlarda sürpriz yapmış');
        break;
      case '🚀':
        parts.push('son koşusunda önemli bir sıra yükselişi yakaladı');
        break;
    }
  }

  const name = candidate.horse.n;
  if (parts.length === 0) {
    return `${name} sürpriz yapma potansiyeli taşıyor.`;
  }

  return `${name}; ${parts.join(', ')}.`;
}

// ========================================================
// DISPLAY HELPERS
// ========================================================

/**
 * Get score color based on score value
 */
export function getScoreColor(score: number): string {
  if (score >= 70) return '#00e676';
  if (score >= 50) return '#ffc107';
  if (score >= 30) return '#ff9800';
  return '#f44336';
}

/**
 * Get score label
 */
export function getScoreLabel(score: number): string {
  if (score >= 70) return 'Güçlü Aday';
  if (score >= 50) return 'İddia Edebilir';
  if (score >= 30) return 'Zayıf';
  return 'Şansı Az';
}

/**
 * Parse horse age info like "6y d a"
 */
export function parseHorseInfo(info: string): { age: string; color: string; gender: string } {
  const parts = info.split(' ');
  return { age: parts[0] || '', color: parts[1] || '', gender: parts[2] || '' };
}

export function getGenderName(code: string): string {
  const map: Record<string, string> = { 'a': 'Aygır', 'e': 'Erkek', 'k': 'Kısrak', 'd': 'Dişi', 'g': 'İğdiş' };
  return map[code] || code;
}

export function getColorName(code: string): string {
  const map: Record<string, string> = { 'd': 'Doru', 'k': 'Kır', 'a': 'Al', 'y': 'Yağız' };
  return map[code] || code;
}
