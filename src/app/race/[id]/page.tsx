'use client';

import { useState, useEffect, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import { RaceData, RunAnalysis, LoadingState } from '@/types';
import { fetchRace, fetchAllHorseStats } from '@/lib/api';
import { analyzeRun } from '@/lib/analysis';
import { analyzeRunV2 } from '@/lib/analysis-v2';
import LoadingProgress from '@/components/LoadingProgress';
import RaceHeader from '@/components/RaceHeader';
import RunTabs from '@/components/RunTabs';
import HorseTable from '@/components/HorseTable';
import AltiliPanel from '@/components/AltiliPanel';
import styles from './page.module.css';

interface Props {
  params: Promise<{ id: string }>;
}

export default function RacePage({ params }: Props) {
  const { id } = use(params);
  const router = useRouter();
  const [raceData, setRaceData] = useState<RaceData | null>(null);
  const [analysesV1, setAnalysesV1] = useState<RunAnalysis[]>([]);
  const [analysesV2, setAnalysesV2] = useState<RunAnalysis[]>([]);
  const [activeRun, setActiveRun] = useState(1);
  const [activeAlgo, setActiveAlgo] = useState<1 | 2>(1);
  const [loadingState, setLoadingState] = useState<LoadingState>({
    phase: 'idle',
    totalHorses: 0,
    loadedHorses: 0,
    currentHorse: '',
  });
  const [showAltili, setShowAltili] = useState(true);

  const loadData = useCallback(async () => {
    try {
      setLoadingState({
        phase: 'fetching-race',
        totalHorses: 0,
        loadedHorses: 0,
        currentHorse: '',
      });

      const race = await fetchRace(id);
      setRaceData(race);

      const allStats = await fetchAllHorseStats(race, setLoadingState);

      setLoadingState(prev => ({ ...prev, phase: 'analyzing' }));

      // Run BOTH algorithms on same data
      const v1: RunAnalysis[] = race.run.map(run => {
        const runStats = allStats.get(run.no) || new Map();
        return analyzeRun(run, runStats, race.hpd.c);
      });

      const v2: RunAnalysis[] = race.run.map(run => {
        const runStats = allStats.get(run.no) || new Map();
        return analyzeRunV2(run, runStats, race.hpd.c, race.dt);
      });

      setAnalysesV1(v1);
      setAnalysesV2(v2);
      setLoadingState(prev => ({ ...prev, phase: 'done' }));
    } catch (error) {
      console.error('Data load error:', error);
      setLoadingState({
        phase: 'error',
        totalHorses: 0,
        loadedHorses: 0,
        currentHorse: '',
        error: error instanceof Error ? error.message : 'Bilinmeyen hata',
      });
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const analyses = activeAlgo === 1 ? analysesV1 : analysesV2;
  const activeAnalysis = analyses.find(a => a.run.no === activeRun);

  return (
    <div className={styles.page}>
      <LoadingProgress state={loadingState} />

      {/* Top nav */}
      <nav className={styles.nav}>
        <button className={styles.backBtn} onClick={() => router.push('/')}>
          ← Ana Sayfa
        </button>
        <span className={styles.navTitle}>Yarış #{id}</span>
        <div className={styles.navActions}>
          {loadingState.phase === 'done' && (
            <button
              className={`${styles.toggleBtn} ${showAltili ? styles.active : ''}`}
              onClick={() => setShowAltili(!showAltili)}
            >
              🎯 Altılı
            </button>
          )}
        </div>
      </nav>

      {loadingState.phase === 'done' && raceData && (
        <main className={styles.main}>
          <RaceHeader race={raceData} />

          {/* Algorithm Tabs */}
          <div className={styles.algoTabs}>
            <button
              className={`${styles.algoTab} ${activeAlgo === 1 ? styles.algoActive : ''}`}
              onClick={() => setActiveAlgo(1)}
            >
              <span className={styles.algoIcon}>📊</span>
              <span className={styles.algoLabel}>Algoritma 1</span>
              <span className={styles.algoDesc}>Temel Analiz</span>
            </button>
            <button
              className={`${styles.algoTab} ${activeAlgo === 2 ? styles.algoActive : ''}`}
              onClick={() => setActiveAlgo(2)}
            >
              <span className={styles.algoIcon}>🧬</span>
              <span className={styles.algoLabel}>Algoritma 2</span>
              <span className={styles.algoDesc}>Gelişmiş Analiz</span>
            </button>
          </div>

          {/* Altılı Panel */}
          {showAltili && analyses.length > 0 && (
            <AltiliPanel analyses={analyses} totalRuns={raceData.run.length} />
          )}

          {/* Run Tabs */}
          <RunTabs
            runs={raceData.run}
            analyses={analyses}
            activeRun={activeRun}
            onSelectRun={setActiveRun}
          />

          {/* Active run analysis */}
          {activeAnalysis && (
            <HorseTable analysis={activeAnalysis} isV2={activeAlgo === 2} />
          )}
        </main>
      )}

      {loadingState.phase === 'error' && (
        <div className={styles.errorContainer}>
          <h2>❌ Hata Oluştu</h2>
          <p>{loadingState.error}</p>
          <button className={styles.retryBtn} onClick={loadData}>
            Tekrar Dene
          </button>
          <button className={styles.backBtnAlt} onClick={() => router.push('/')}>
            Ana Sayfaya Dön
          </button>
        </div>
      )}
    </div>
  );
}
