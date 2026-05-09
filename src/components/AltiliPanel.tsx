'use client';

import { RunAnalysis } from '@/types';
import { getScoreColor } from '@/lib/analysis';
import styles from './AltiliPanel.module.css';

interface Props {
  analyses: RunAnalysis[];
  totalRuns: number;
}

export default function AltiliPanel({ analyses, totalRuns }: Props) {
  const altili1Runs = analyses.filter(a => a.run.no <= 6);
  const altili2Start = totalRuns - 5;
  const altili2Runs = analyses.filter(a => a.run.no >= altili2Start);

  if (totalRuns < 6) return null;

  return (
    <div className={styles.container}>
      <h2 className={styles.title}>🎯 Altılı Ganyan Tahminleri</h2>
      <div className={styles.panels}>
        <AltiliGroup label="1. Altılı" runs={altili1Runs} />
        {totalRuns > 6 && <AltiliGroup label="2. Altılı" runs={altili2Runs} />}
      </div>
    </div>
  );
}

function AltiliGroup({ label, runs }: { label: string; runs: RunAnalysis[] }) {
  return (
    <div className={styles.group}>
      <h3 className={styles.groupTitle}>{label}</h3>
      <div className={styles.grid}>
        {runs.map(analysis => {
          const top3 = analysis.horses.slice(0, 3);
          const surprise = analysis.surprise;

          return (
            <div key={analysis.run.no} className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.cardNo}>{analysis.run.no}</span>
                <span className={styles.cardInfo}>
                  {analysis.run.l}m · {analysis.run.tc}
                </span>
                <span className={styles.cardTime}>{analysis.run.t}</span>
              </div>

              {/* Top 3 picks */}
              <div className={styles.picks}>
                {top3.map((ha, i) => (
                  <div key={ha.horse.id} className={styles.pick}>
                    <span className={styles.pickRank} style={{ color: getScoreColor(ha.score) }}>
                      {i + 1}.
                    </span>
                    <span className={styles.pickNo}>[{ha.horse.no}]</span>
                    <span className={styles.pickName}>{ha.horse.n}</span>
                    <span className={styles.pickScore} style={{ color: getScoreColor(ha.score) }}>
                      {ha.score}
                    </span>
                  </div>
                ))}
              </div>

              {/* Surprise horse */}
              {surprise && (
                <div className={styles.surpriseSection}>
                  <div className={styles.surpriseDivider} />
                  <div className={styles.surpriseHeader}>
                    <span className={styles.surpriseLabel}>🎲 Sürpriz</span>
                  </div>
                  <div className={styles.surprisePick}>
                    <span className={styles.surpriseNo}>[{surprise.horse.horse.no}]</span>
                    <span className={styles.surpriseName}>{surprise.horse.horse.n}</span>
                    <span className={styles.surpriseScore}>
                      {surprise.horse.score}
                    </span>
                  </div>
                  <div className={styles.surpriseFactors}>
                    {surprise.factors.map((f, i) => (
                      <span key={i} className={styles.factorTag}>
                        {f.emoji} {f.label}
                      </span>
                    ))}
                  </div>
                  <p className={styles.surpriseReason}>{surprise.reason}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
