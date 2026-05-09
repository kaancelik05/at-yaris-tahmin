'use client';

import { getScoreColor } from '@/lib/analysis';
import styles from './PredictionBadge.module.css';

interface Props {
  score: number;
  rank: number;
  showRank?: boolean;
}

export default function PredictionBadge({ score, rank, showRank = true }: Props) {
  const color = getScoreColor(score);

  return (
    <div className={styles.badge} style={{ borderColor: color }}>
      {showRank && (
        <span
          className={styles.rank}
          style={{ backgroundColor: rank <= 3 ? color : 'transparent', color: rank <= 3 ? '#000' : color }}
        >
          {rank}.
        </span>
      )}
      <span className={styles.score} style={{ color }}>
        {score}
      </span>
      <span className={styles.label}>puan</span>
    </div>
  );
}
