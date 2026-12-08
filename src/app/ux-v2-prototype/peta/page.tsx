import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WebgisV2Prototype } from "@/components/ux-v2-prototype/webgis-v2-prototype";
import "@/components/ux-v2-prototype/prototype-styles.css";
import { getDatasetManifest } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Prototipe Peta V2 · Teluk Pakedai",
};

export default async function UxV2PrototypePetaPage() {
  if (process.env.NEXT_PUBLIC_SMR_DISABLE_PROTOTYPES === "1") {
    notFound();
  }
  const manifest = await getDatasetManifest();

  return (
    <WebgisV2Prototype
      datasetVersion={manifest.dataset_version}
      imageryOverlays={manifest.available_layers.imagery_overlays}
    />
  );
}
