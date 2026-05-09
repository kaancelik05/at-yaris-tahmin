'use client';

import { useState } from 'react';
import { RunAnalysis, HorseAnalysis } from '@/types';
import { getScoreColor, getScoreLabel } from '@/lib/analysis';
import PredictionBadge from './PredictionBadge';
import HorseDetail from './HorseDetail';
import styles from './HorseTable.module.css';

interface Props {
  analysis: RunAnalysis;
  isV2?: boolean;
}

export default function HorseTable({ analysis, isV2 }: Props) {
  const [expandedHorse, setExpandedHorse] = useState<number | null>(null);

  const toggleExpand = (horseNo: number) => {
    setExpandedHorse(prev => prev === horseNo ? null : horseNo);
  };

  return (
    <div className={styles.container}>
      {/* Run info header */}
      <div className={styles.runInfo}>
        <div className={styles.runMeta}>
          <span className={styles.runNo}>{analysis.run.no}. Koşu</span>
          <span className={styles.runTime}>{analysis.run.t}</span>
        </div>
        <h3 className={styles.runTitle}>{analysis.run.inf || analysis.run.gr}</h3>
        <div className={styles.runDetails}>
          <span className={styles.pill}>{analysis.run.l}m</span>
          <span className={styles.pill}>{analysis.run.tc}</span>
          <span className={styles.pill}>{analysis.run.gs}</span>
          <span className={styles.pill}>{analysis.run.h.length} at</span>
        </div>
      </div>

      {/* Horses */}
      <div className={styles.horses}>
        {analysis.horses.map((ha: HorseAnalysis) => {
          const isExpanded = expandedHorse === ha.horse.no;
          const scoreColor = getScoreColor(ha.score);
          const label = getScoreLabel(ha.score);

          return (
            <div key={ha.horse.id} className={styles.horseWrapper}>
              <div
                className={`${styles.horseRow} ${ha.rank <= 3 ? styles.topRank : ''} ${isExpanded ? styles.expanded : ''}`}
                onClick={() => toggleExpand(ha.horse.no)}
                style={{ borderLeftColor: ha.rank <= 3 ? scoreColor : 'transparent' }}
              >
                <div className={styles.horseLeft}>
                  <div className={styles.formaWrapper}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ha.horse.un}
                      alt={ha.horse.n}
                      className={styles.forma}
                      width={36}
                      height={36}
                    />
                    <span className={styles.horseNo}>{ha.horse.no}</span>
                  </div>
                  <div className={styles.horseInfo}>
                    <span className={styles.horseName}>{ha.horse.n}</span>
                    <span className={styles.horseDetails}>
                      {ha.horse.jk} · {ha.horse.w}kg · {ha.horse.a}
                      {ha.bestTime && <span className={styles.bestTime}> · ⏱ {ha.bestTime}</span>}
                    </span>
                  </div>
                </div>

                <div className={styles.horseRight}>
                  <span className={styles.label} style={{ color: scoreColor }}>{label}</span>
                  <PredictionBadge score={ha.score} rank={ha.rank} />
                </div>
              </div>

              {/* Metrics mini bar */}
              <div className={styles.metricsBar}>
                <MetricMini label="⏱ Süre" value={ha.metrics.timeComparison} primary />
                <MetricMini label="Form" value={ha.metrics.recentForm} />
                {isV2 && ha.metrics.jockeyPerformance !== undefined && (
                  <MetricMini label="🏇 Jokey" value={ha.metrics.jockeyPerformance} />
                )}
                {isV2 && ha.metrics.weightChange !== undefined && (
                  <MetricMini label="⚖️ Kilo" value={ha.metrics.weightChange} />
                )}
                {isV2 && ha.metrics.restPeriod !== undefined && (
                  <MetricMini label="📅 Dinlenme" value={ha.metrics.restPeriod} />
                )}
                <MetricMini label="Zemin" value={ha.metrics.surfaceAffinity} />
                <MetricMini label="Mesafe" value={ha.metrics.distanceAffinity} />
                <MetricMini label="Kazanma" value={ha.metrics.winRate} />
                <MetricMini label="Top3" value={ha.metrics.top3Rate} />
                <MetricMini label="Pist" value={ha.metrics.trackFamiliarity} />
                <MetricMini label="AGF" value={ha.metrics.agf} />
              </div>

              {/* Expanded detail */}
              {isExpanded && (
                <HorseDetail
                  analysis={ha}
                  runDistance={analysis.run.l}
                  runSurface={analysis.run.tc}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MetricMini({ label, value, primary }: { label: string; value: number; primary?: boolean }) {
  const color = getScoreColor(value);
  return (
    <div className={`${styles.metricMini} ${primary ? styles.metricPrimary : ''}`}>
      <span className={styles.metricLabel}>{label}</span>
      <div className={styles.metricBarOuter} style={primary ? { height: '5px' } : undefined}>
        <div
          className={styles.metricBarInner}
          style={{ width: `${value}%`, backgroundColor: color }}
        />
      </div>
      <span className={styles.metricValue} style={{ color }}>{value}</span>
    </div>
  );
}
