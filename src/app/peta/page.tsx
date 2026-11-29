import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { PetaClientShell } from "@/components/map/peta-client-shell";
import type { ImageryOverlaySpec } from "@/components/map/smr-map-canvas";
import { UnavailableDataState } from "@/components/ui/states";
import {
  DatasetUnavailableError,
  getDatasetManifest,
} from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Peta Interaktif",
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
