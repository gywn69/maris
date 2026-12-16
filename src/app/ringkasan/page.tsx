import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { RingkasanView } from "@/components/ringkasan/ringkasan-view";
import { UnavailableDataState } from "@/components/ui/states";
import { loadRingkasanData, type RingkasanPageData } from "@/lib/data/analytical";
import { DatasetUnavailableError } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Ringkasan Eksekutif",
  description:
    "Ringkasan hasil skrining spasial SMR pada 792 petak analisis seluas 6.181,68 ha di Teluk Pakedai melalui platform MARIS.",
};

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
            reason="Data ringkasan sedang disiapkan pada lingkungan lokal."
            alternativeNote="Siapkan berkas snapshot penelitian pada public/datasets untuk melihat ringkasan penuh."
          />
        </div>
      ) : (
        <RingkasanView data={data} />
      )}
    </AppShell>
  );
}
