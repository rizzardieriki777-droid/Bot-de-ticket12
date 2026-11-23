import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ZENNVY — Fitness, nutrição e performance com IA", template: "%s · ZENNVY" },
  description: "Acompanhe corpo, alimentação, hidratação e treinos com GPS. Zennvy AI entende seu histórico e suas metas.",
  applicationName: "ZENNVY",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "ZENNVY", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = {
  themeColor: [{ color: "#0a0a0a" }],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
