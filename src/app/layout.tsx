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
    default: "MARIS · Sistem Informasi Penilaian & Rekonsiliasi Mangrove Teluk Pakedai",
    template: "%s · MARIS Teluk Pakedai",
  },
  description:
    "MARIS (Mangrove Assessment and Reconciliation Information System) adalah platform WebGIS berbasis metodologi Spatial Mangrove Reconciliation (SMR) untuk memprioritaskan pemeriksaan lapangan mangrove dan lahan produktif pesisir di Desa Kuala Karang dan Tanjung Bunga, Teluk Pakedai.",
  icons: {
    icon: "/brand/favicon-maris.png",
    apple: "/brand/favicon-maris.png",
  },
  openGraph: {
    title: "MARIS · Penilaian & Rekonsiliasi Mangrove Pesisir Teluk Pakedai",
    description:
      "Platform WebGIS berbasis metodologi Spatial Mangrove Reconciliation (SMR) untuk menyusun prioritas pemeriksaan lapangan yang transparan di Teluk Pakedai.",
    type: "website",
    locale: "id_ID",
    siteName: "MARIS Teluk Pakedai",
    images: [
      {
        url: "/brand/logo-maris-full.png",
        width: 1024,
        height: 500,
        alt: "MARIS · Mangrove Assessment and Reconciliation Information System",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MARIS · Penilaian & Rekonsiliasi Mangrove Teluk Pakedai",
    description:
      "Platform WebGIS berbasis metodologi Spatial Mangrove Reconciliation (SMR) di Teluk Pakedai, Kalimantan Barat.",
    images: ["/brand/logo-maris-full.png"],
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
