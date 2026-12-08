import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BasemapCompareHarness } from "@/components/ux-v2-prototype/basemap-compare-harness";
import "@/components/ux-v2-prototype/prototype-styles.css";
import { getDatasetManifest } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Evaluasi Peta Dasar Esri · Teluk Pakedai",
};

export default async function UxV2BasemapComparePage() {
  if (process.env.NEXT_PUBLIC_SMR_DISABLE_PROTOTYPES === "1") {
    notFound();
  }
  const manifest = await getDatasetManifest();
  return <BasemapCompareHarness datasetVersion={manifest.dataset_version} />;
}
