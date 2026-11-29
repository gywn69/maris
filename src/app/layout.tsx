import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: {
    default: "SMR · Skrining Keputusan Pesisir Teluk Pakedai",
    template: "%s · SMR Teluk Pakedai",
  },
  description:
    "Prototipe penelitian GEOSAC 2027 untuk skrining prioritas pemeriksaan mangrove, aset penghidupan pesisir, dan sensitivitas multi-skala di Desa Kuala Karang dan Tanjung Bunga, Kecamatan Teluk Pakedai.",
  icons: {
    icon: "/brand/Logo_SMR.png",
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
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
