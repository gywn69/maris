import { AppShell } from "@/components/layout/app-shell";
import { AnalisisView } from "@/components/analisis/analisis-view";
import { UnavailableDataState } from "@/components/ui/states";
import { loadAnalisisData, type AnalisisPageData } from "@/lib/data/analytical";
import { DatasetUnavailableError } from "@/lib/data/repository";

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
            layerName="Analisis Perbandingan Model Stage 6D & 6F.1"
            reason="Dataset publik belum tersedia pada lingkungan lokal."
            alternativeNote="Jalankan skrip ETL sesuai panduan pada docs/BOOTSTRAP.md."
          />
        </div>
      ) : (
        <AnalisisView data={data} />
      )}
    </AppShell>
  );
}
