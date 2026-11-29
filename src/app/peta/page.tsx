import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { CoastalGlassShowcase } from "@/components/layout/coastal-glass-showcase";
import { UnavailableDataState } from "@/components/ui/states";
import { loadShowcaseData } from "@/lib/data/showcase";

export const metadata: Metadata = {
  title: "Peta Interaktif",
};

export default async function PetaFoundationPage() {
  const data = await loadShowcaseData();

  return (
    <AppShell spatialBackdrop>
      <h1 className="sr-only">
        Peta Interaktif dan Fondasi Ruang Kerja Skrining Pesisir SMR
      </h1>
      {data ? (
        <CoastalGlassShowcase data={data} />
      ) : (
        <div className="mx-auto mt-12 max-w-xl">
          <UnavailableDataState
            layerName="Paket Dataset Spasial Publik"
            reason="Berkas hasil ETL pada public/datasets belum dibuat pada lingkungan ini."
            alternativeNote="Jalankan skrip Python build_public_datasets.py sesuai panduan pada docs/BOOTSTRAP.md."
          />
        </div>
      )}
    </AppShell>
  );
}
