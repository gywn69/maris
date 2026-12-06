import { AppShell } from "@/components/layout/app-shell";
import { RingkasanView } from "@/components/ringkasan/ringkasan-view";
import { UnavailableDataState } from "@/components/ui/states";
import { loadRingkasanData, type RingkasanPageData } from "@/lib/data/analytical";
import { DatasetUnavailableError } from "@/lib/data/repository";

export default async function RingkasanPage() {
  let data: RingkasanPageData | null = null;
  try {
    data = await loadRingkasanData();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  return (
    <AppShell>
      {!data ? (
        <div className="py-4">
          <UnavailableDataState
            layerName="Ringkasan Pilot Teluk Pakedai"
            reason="Data ringkasan belum tersedia pada lingkungan lokal."
            alternativeNote="Jalankan skrip ETL sesuai panduan pada docs/BOOTSTRAP.md."
          />
        </div>
      ) : (
        <RingkasanView data={data} />
      )}
    </AppShell>
  );
}
