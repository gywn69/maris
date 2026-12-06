import { AppShell } from "@/components/layout/app-shell";
import { EkonomiView } from "@/components/ekonomi/ekonomi-view";
import { UnavailableDataState } from "@/components/ui/states";
import { loadEkonomiData, type EkonomiPageData } from "@/lib/data/analytical";
import { DatasetUnavailableError } from "@/lib/data/repository";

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
            layerName="Konteks Ekonomi Bersyarat Stage 6G"
            reason="Dataset ekonomi publik belum tersedia pada lingkungan lokal."
            alternativeNote="Jalankan skrip ETL sesuai panduan pada docs/BOOTSTRAP.md."
          />
        </div>
      ) : (
        <EkonomiView data={data} />
      )}
    </AppShell>
  );
}
