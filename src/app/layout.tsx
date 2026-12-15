import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import "@/styles/globals.css";

const CRITICAL_FONTS = [
  "/fonts/plus-jakarta-sans-latin-400-normal.woff2",
  "/fonts/plus-jakarta-sans-latin-600-normal.woff2",
  "/fonts/plus-jakarta-sans-latin-700-normal.woff2",
  "/fonts/plus-jakarta-sans-latin-800-normal.woff2",
  "/fonts/ibm-plex-mono-latin-400-normal.woff2",
  "/fonts/ibm-plex-mono-latin-500-normal.woff2",
] as const;

export const metadata: Metadata = {
  title: {
    default: "SMR · Skrining Keputusan Pesisir Teluk Pakedai",
    template: "%s · SMR Teluk Pakedai",
  },
  description:
    "Prototipe penelitian GEOSAC 2027 untuk skrining prioritas pemeriksaan mangrove, aset penghidupan pesisir, dan sensitivitas multi-skala di Desa Kuala Karang dan Tanjung Bunga, Kecamatan Teluk Pakedai.",
  icons: {
    icon: "/brand/favicon-maris.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#176B70",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  for (const href of CRITICAL_FONTS) {
    preload(href, {
      as: "font",
      type: "font/woff2",
      crossOrigin: "anonymous",
    });
  }

  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
