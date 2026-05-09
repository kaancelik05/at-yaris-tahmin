'use client';

import { RaceData } from '@/types';
import styles from './RaceHeader.module.css';

interface Props {
  race: RaceData;
}

export default function RaceHeader({ race }: Props) {
  const date = new Date(race.dt);
  const formattedDate = date.toLocaleDateString('tr-TR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const totalHorses = race.run.reduce((sum, run) => sum + run.h.length, 0);

  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <span className={styles.badge}>🏇 CANLI ANALİZ</span>
      </div>
      <h1 className={styles.title}>{race.hpd.n}</h1>
      <p className={styles.date}>{formattedDate}</p>
      <div className={styles.statsRow}>
        <div className={styles.stat}>
          <span className={styles.statValue}>{race.run.length}</span>
          <span className={styles.statLabel}>Koşu</span>
        </div>
        <div className={styles.divider} />
        <div className={styles.stat}>
          <span className={styles.statValue}>{totalHorses}</span>
          <span className={styles.statLabel}>At</span>
        </div>
        <div className={styles.divider} />
        <div className={styles.stat}>
          <span className={styles.statValue}>{race.hpd.c}</span>
          <span className={styles.statLabel}>Şehir</span>
        </div>
      </div>
    </header>
  );
}
