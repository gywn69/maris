import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { AnalisisView } from "@/components/analisis/analisis-view";
import { UnavailableDataState } from "@/components/ui/states";
import { loadAnalisisData, type AnalisisPageData } from "@/lib/data/analytical";
import { DatasetUnavailableError } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Analisis Model & Uji Sensitivitas",
  description:
    "Perbandingan GMW 2023, CGMD 2023, dan SMR, 243 kombinasi uji sensitivitas, serta pengaruh ukuran petak analisis (150/300/600 m) pada MARIS.",
};

export default async function AnalisisPage() {
  let data: AnalisisPageData | null = null;
  try {
    data = await loadAnalisisData();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  return (
    <AppShell>
      {!data ? (
        <div className="py-4">
          <UnavailableDataState
            layerName="Data Analisis Model & Sensitivitas"
            reason="Dataset analisis MARIS sedang disiapkan pada lingkungan lokal."
            alternativeNote="Siapkan berkas snapshot penelitian di public/datasets sebelum membuka halaman ini."
          />
        </div>
      ) : (
        <AnalisisView data={data} />
      )}
    </AppShell>
  );
}
