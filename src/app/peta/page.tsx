import type { Metadata } from "next";
import { preload } from "react-dom";
import { AppShell } from "@/components/layout/app-shell";
import { PetaClientShell } from "@/components/map/peta-client-shell";
import type { ImageryOverlaySpec } from "@/components/map/smr-map-canvas";
import { UnavailableDataState } from "@/components/ui/states";
import {
  DatasetUnavailableError,
  getDatasetManifest,
} from "@/lib/data/repository";
import { ProtocolSchema, ScaleSchema } from "@/lib/schemas";

export const metadata: Metadata = {
  title: "Peta Skrining Spasial",
  description:
    "Ruang kerja peta interaktif MARIS berbasis metodologi Spatial Mangrove Reconciliation (SMR) untuk meninjau 792 petak analisis di Desa Kuala Karang dan Tanjung Bunga.",
};

export default async function PetaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearchParams = await searchParams;

  let manifest: Awaited<ReturnType<typeof getDatasetManifest>> | null = null;
  try {
    manifest = await getDatasetManifest();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) {
      throw err;
    }
  }

  if (!manifest) {
    return (
      <AppShell>
        <div className="mx-auto mt-12 max-w-xl">
          <UnavailableDataState
            layerName="Paket Dataset Spasial Publik"
            reason="Berkas hasil ETL pada public/datasets belum dibuat pada lingkungan ini."
            alternativeNote="Jalankan skrip Python build_public_datasets.py sesuai panduan pada docs/BOOTSTRAP.md."
          />
        </div>
      </AppShell>
    );
  }

  const overlays = manifest.available_layers.imagery_overlays as Record<
    string,
    ImageryOverlaySpec
  >;

  const rawScale = Array.isArray(resolvedSearchParams.scale)
    ? resolvedSearchParams.scale[0]
    : resolvedSearchParams.scale;
  const rawProtocol = Array.isArray(resolvedSearchParams.protocol)
    ? resolvedSearchParams.protocol[0]
    : resolvedSearchParams.protocol;
  const rawImagery = Array.isArray(resolvedSearchParams.imagery)
    ? resolvedSearchParams.imagery[0]
    : resolvedSearchParams.imagery;

  const preloadScale = ScaleSchema.safeParse(rawScale);
  const preloadProtocol = ProtocolSchema.safeParse(rawProtocol);
  const activeScale = preloadScale.success ? preloadScale.data : 300;
  const activeProtocol = preloadProtocol.success ? preloadProtocol.data : "absolute";

  preload(
    `/api/v1/units?scale=${activeScale}&protocol=${activeProtocol}`,
    { as: "fetch", crossOrigin: "anonymous" }
  );
  if (rawImagery === "s2_2026_rgb" && overlays.s2_2026_rgb?.webp_url) {
    preload(overlays.s2_2026_rgb.webp_url, {
      as: "image",
      fetchPriority: "high",
    });
  }

  return (
    <PetaClientShell
      bootstrap={{
        datasetVersion: manifest.dataset_version,
        releaseDate: manifest.release_date,
        imageryOverlays: overlays,
        unavailableLayers: manifest.available_layers.unavailable_layers,
        initialSearchParams: resolvedSearchParams,
      }}
    />
  );
}
