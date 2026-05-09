import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hipodrom Tahmin - At Yarışı Analiz Sistemi",
  description: "İstatistiksel analiz ile at yarışı tahminleri. Geçmiş koşu verileri, zemin uyumu, mesafe analizi ve daha fazlası.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
