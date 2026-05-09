'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './page.module.css';

export default function Home() {
  const [raceId, setRaceId] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!raceId.trim()) return;
    setLoading(true);
    router.push(`/race/${raceId.trim()}`);
  };

  // Quick access to a known race
  const quickRaces = [
    { id: '13420', label: 'İstanbul - 10 Mayıs 2026' },
  ];

  return (
    <main className={styles.main}>
      <div className={styles.hero}>
        <div className={styles.iconWrapper}>
          <span className={styles.icon}>🏇</span>
        </div>
        <h1 className={styles.title}>Hipodrom Tahmin</h1>
        <p className={styles.subtitle}>
          İstatistiksel analiz ile at yarışı tahmin sistemi
        </p>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.inputWrapper}>
            <input
              type="text"
              placeholder="Yarış ID girin (ör: 13420)"
              value={raceId}
              onChange={(e) => setRaceId(e.target.value)}
              className={styles.input}
              autoFocus
            />
            <button
              type="submit"
              className={styles.button}
              disabled={!raceId.trim() || loading}
            >
              {loading ? (
                <span className={styles.spinner} />
              ) : (
                'Analiz Et'
              )}
            </button>
          </div>
        </form>

        {/* Quick access */}
        <div className={styles.quickAccess}>
          <span className={styles.quickLabel}>Hızlı erişim:</span>
          {quickRaces.map(race => (
            <button
              key={race.id}
              className={styles.quickButton}
              onClick={() => {
                setRaceId(race.id);
                setLoading(true);
                router.push(`/race/${race.id}`);
              }}
            >
              {race.label}
            </button>
          ))}
        </div>

        {/* Features */}
        <div className={styles.features}>
          <FeatureCard
            emoji="📊"
            title="İstatistik Analizi"
            desc="Son koşu performansı, kazanma oranları ve form değerlendirmesi"
          />
          <FeatureCard
            emoji="🏟️"
            title="Zemin & Mesafe Uyumu"
            desc="Çim, sentetik ve kum zeminlerdeki geçmiş başarı analizi"
          />
          <FeatureCard
            emoji="🎯"
            title="Altılı Ganyan"
            desc="Her koşu için en güçlü adayların karşılaştırmalı seçimi"
          />
        </div>

        {/* How it works */}
        <div className={styles.howItWorks}>
          <h2 className={styles.sectionTitle}>Nasıl Çalışır?</h2>
          <div className={styles.steps}>
            <Step num="1" text="Yarış ID'sini girin" />
            <Step num="2" text="Her atın geçmiş koşu verileri çekilir (5sn aralıklarla)" />
            <Step num="3" text="6 farklı metrik üzerinden skorlama yapılır" />
            <Step num="4" text="Atlar sıralanır ve en güçlü adaylar öne çıkar" />
          </div>
        </div>
      </div>
    </main>
  );
}

function FeatureCard({ emoji, title, desc }: { emoji: string; title: string; desc: string }) {
  return (
    <div className={styles.featureCard}>
      <span className={styles.featureEmoji}>{emoji}</span>
      <h3 className={styles.featureTitle}>{title}</h3>
      <p className={styles.featureDesc}>{desc}</p>
    </div>
  );
}

function Step({ num, text }: { num: string; text: string }) {
  return (
    <div className={styles.step}>
      <span className={styles.stepNum}>{num}</span>
      <span className={styles.stepText}>{text}</span>
    </div>
  );
}
