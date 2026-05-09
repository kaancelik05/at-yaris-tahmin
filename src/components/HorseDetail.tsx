'use client';

import { HorseAnalysis } from '@/types';
import { getScoreColor } from '@/lib/analysis';
import styles from './HorseDetail.module.css';

interface Props {
  analysis: HorseAnalysis;
  runDistance: number;
  runSurface: string;
}

export default function HorseDetail({ analysis, runDistance, runSurface }: Props) {
  const { horse, pastRaces } = analysis;

  // Show last 15 races max
  const displayRaces = pastRaces.slice(0, 15);

  return (
    <div className={styles.container}>
      {/* Horse details */}
      <div className={styles.infoGrid}>
        <InfoItem label="Jokey" value={horse.jk} />
        <InfoItem label="Sahip" value={horse.ow} />
        <InfoItem label="Antrenör" value={horse.tn} />
        <InfoItem label="Baba" value={horse.f} />
        <InfoItem label="Anne" value={horse.m} />
        <InfoItem label="Anne Babası" value={horse.mf} />
        {horse.bsr && <InfoItem label="En İyi Süre" value={horse.bsr} highlight />}
        <InfoItem label="Handikap" value={horse.hc || '-'} />
      </div>

      {/* Past races table */}
      {displayRaces.length > 0 ? (
        <>
          <h4 className={styles.sectionTitle}>
            Son {displayRaces.length} Koşu
            <span className={styles.sectionHint}>
              (bugün: {runDistance}m {runSurface})
            </span>
          </h4>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Şehir</th>
                  <th>Sonuç</th>
                  <th>Mesafe</th>
                  <th>Pist</th>
                  <th>Derece</th>
                  <th>Jokey</th>
                  <th>Kilo</th>
                  <th>Ganyan</th>
                </tr>
              </thead>
              <tbody>
                {displayRaces.map((race, i) => {
                  const finishParts = race.Finish.split('/');
                  const position = parseInt(finishParts[0], 10);
                  const isWin = position === 1;
                  const isTop3 = position <= 3;
                  const isMatchingSurface = runSurface.toUpperCase().includes(race.PistFilter.trim());
                  const distanceDiff = Math.abs(race.MesafeFiltre - runDistance);
                  const isMatchingDistance = distanceDiff <= 200;

                  return (
                    <tr key={i} className={isWin ? styles.winRow : isTop3 ? styles.top3Row : ''}>
                      <td>{race.Tarih}</td>
                      <td>{race.SehirFiltre}</td>
                      <td>
                        <span className={`${styles.finish} ${isWin ? styles.win : isTop3 ? styles.top3 : ''}`}>
                          {race.Finish}
                        </span>
                      </td>
                      <td className={isMatchingDistance ? styles.matchHighlight : ''}>
                        {race.MesafeFiltre}m
                      </td>
                      <td className={isMatchingSurface ? styles.matchHighlight : ''}>
                        {race.PistFilter}
                      </td>
                      <td>{race.BitirisDerece}</td>
                      <td>{race.Jokey}</td>
                      <td>{race.Kilo}</td>
                      <td>{race.Ganyan}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className={styles.noData}>Geçmiş koşu verisi bulunamadı</p>
      )}

      {/* Stats summary */}
      <div className={styles.statsSummary}>
        <StatBox
          label="Toplam Koşu"
          value={pastRaces.length.toString()}
        />
        <StatBox
          label="1. Oluş"
          value={pastRaces.filter(r => r.Finish.startsWith('1/')).length.toString()}
          color="#00e676"
        />
        <StatBox
          label="İlk 3"
          value={pastRaces.filter(r => {
            const p = parseInt(r.Finish.split('/')[0], 10);
            return p <= 3;
          }).length.toString()}
          color="#ffc107"
        />
        <StatBox
          label={`${runSurface} Koşu`}
          value={pastRaces.filter(r =>
            runSurface.toUpperCase().includes(r.PistFilter.trim())
          ).length.toString()}
          color="#8b8bcd"
        />
      </div>
    </div>
  );
}

function InfoItem({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={styles.infoItem}>
      <span className={styles.infoLabel}>{label}</span>
      <span className={`${styles.infoValue} ${highlight ? styles.highlighted : ''}`}>{value}</span>
    </div>
  );
}

function StatBox({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className={styles.statBox}>
      <span className={styles.statValue} style={color ? { color } : undefined}>{value}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}
