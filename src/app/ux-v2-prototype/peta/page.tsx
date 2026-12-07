import type { Metadata } from "next";
import { WebgisV2Prototype } from "@/components/ux-v2-prototype/webgis-v2-prototype";
import "@/components/ux-v2-prototype/prototype-styles.css";
import { getDatasetManifest } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Prototipe Peta V2 · Teluk Pakedai",
};

export default async function UxV2PrototypePetaPage() {
  const manifest = await getDatasetManifest();

  return (
    <WebgisV2Prototype
      datasetVersion={manifest.dataset_version}
      imageryOverlays={manifest.available_layers.imagery_overlays}
    />
  );
}
