import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { EkonomiView } from "@/components/ekonomi/ekonomi-view";
import { UnavailableDataState } from "@/components/ui/states";
import { loadEkonomiData, type EkonomiPageData } from "@/lib/data/analytical";
import { DatasetUnavailableError } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Kalkulator Ekonomi Sawah Pesisir",
  description:
    "Kalkulator estimasi nilai produksi kotor sawah bersyarat dan titik impas biaya verifikasi lapangan dalam platform MARIS.",
};

export default async function EkonomiPage() {
  let data: EkonomiPageData | null = null;
  try {
    data = await loadEkonomiData();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  return (
    <AppShell>
      {!data ? (
        <div className="py-4">
          <UnavailableDataState
            layerName="Data Kalkulator Ekonomi Sawah Pesisir"
            reason="Dataset konteks ekonomi MARIS sedang disiapkan pada lingkungan lokal."
            alternativeNote="Siapkan berkas snapshot penelitian di public/datasets sebelum membuka halaman ini."
          />
        </div>
      ) : (
        <EkonomiView data={data} />
      )}
    </AppShell>
  );
}
