'use client';

import { Run, RunAnalysis } from '@/types';
import styles from './RunTabs.module.css';

interface Props {
  runs: Run[];
  analyses: RunAnalysis[];
  activeRun: number;
  onSelectRun: (runNo: number) => void;
}

export default function RunTabs({ runs, analyses, activeRun, onSelectRun }: Props) {
  // Determine altılı groups
  const totalRuns = runs.length;
  const altili1 = runs.slice(0, 6);
  const altili2 = totalRuns > 6 ? runs.slice(totalRuns - 6) : [];

  return (
    <div className={styles.container}>
      {/* Altılı indicators */}
      <div className={styles.altiliRow}>
        {altili1.length === 6 && (
          <div className={styles.altiliBadge}>
            <span className={styles.altiliLabel}>1. Altılı</span>
            <span className={styles.altiliRuns}>
              {altili1.map(r => r.no).join(', ')}. koşular
            </span>
          </div>
        )}
        {altili2.length === 6 && (
          <div className={styles.altiliBadge}>
            <span className={styles.altiliLabel}>2. Altılı</span>
            <span className={styles.altiliRuns}>
              {altili2.map(r => r.no).join(', ')}. koşular
            </span>
          </div>
        )}
      </div>

      {/* Run tabs */}
      <div className={styles.tabs}>
        {runs.map(run => {
          const analysis = analyses.find(a => a.run.no === run.no);
          const topHorse = analysis?.horses[0];
          const isActive = activeRun === run.no;

          return (
            <button
              key={run.no}
              className={`${styles.tab} ${isActive ? styles.active : ''}`}
              onClick={() => onSelectRun(run.no)}
            >
              <span className={styles.tabNo}>{run.no}</span>
              <span className={styles.tabTime}>{run.t}</span>
              <span className={styles.tabInfo}>
                {run.l}m · {run.tc}
              </span>
              {topHorse && (
                <span className={styles.tabFav} title={topHorse.horse.n}>
                  ⭐ {topHorse.score}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
