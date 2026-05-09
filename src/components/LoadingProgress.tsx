'use client';

import { LoadingState } from '@/types';
import styles from './LoadingProgress.module.css';

interface Props {
  state: LoadingState;
}

export default function LoadingProgress({ state }: Props) {
  if (state.phase === 'idle' || state.phase === 'done') return null;

  const percentage = state.totalHorses > 0
    ? Math.round((state.loadedHorses / state.totalHorses) * 100)
    : 0;

  const remainingHorses = state.totalHorses - state.loadedHorses;
  const estimatedSeconds = remainingHorses * 5; // 5s per horse
  const estimatedMinutes = Math.floor(estimatedSeconds / 60);
  const estimatedSecs = estimatedSeconds % 60;

  return (
    <div className={styles.overlay}>
      <div className={styles.container}>
        <div className={styles.icon}>🏇</div>
        
        <h2 className={styles.title}>
          {state.phase === 'fetching-race' && 'Yarış verisi yükleniyor...'}
          {state.phase === 'fetching-stats' && 'At istatistikleri çekiliyor...'}
          {state.phase === 'analyzing' && 'Analiz yapılıyor...'}
          {state.phase === 'error' && 'Hata oluştu'}
        </h2>

        {state.phase === 'fetching-stats' && (
          <>
            <div className={styles.progressBar}>
              <div
                className={styles.progressFill}
                style={{ width: `${percentage}%` }}
              />
            </div>

            <div className={styles.stats}>
              <span className={styles.count}>
                {state.loadedHorses} / {state.totalHorses} at
              </span>
              <span className={styles.percentage}>{percentage}%</span>
            </div>

            <p className={styles.currentHorse}>{state.currentHorse}</p>

            {estimatedSeconds > 0 && (
              <p className={styles.estimate}>
                Tahmini kalan süre: {estimatedMinutes > 0 ? `${estimatedMinutes}dk ` : ''}{estimatedSecs}sn
              </p>
            )}

            <p className={styles.note}>
              API&apos;ye aşırı yüklenmemek için 5 saniye aralıklarla veri çekiliyor
            </p>
          </>
        )}

        {state.phase === 'error' && (
          <p className={styles.error}>{state.error}</p>
        )}
      </div>
    </div>
  );
}
