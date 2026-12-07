import type { Metadata } from "next";
import { LandingV2Prototype } from "@/components/ux-v2-prototype/landing-v2-prototype";
import "@/components/ux-v2-prototype/prototype-styles.css";
import { loadLandingData } from "@/lib/data/landing";

export const metadata: Metadata = {
  title: "Prototipe Beranda V2 · Memahami Pesisir Teluk Pakedai",
};

export default async function UxV2PrototypeLandingPage() {
  const data = await loadLandingData();
  return <LandingV2Prototype data={data} />;
}
