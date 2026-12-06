import { preload } from "react-dom";
import { AppShell } from "@/components/layout/app-shell";
import { LandingExperience } from "@/components/landing/landing-experience";
import { UnavailableDataState } from "@/components/ui/states";
import { loadLandingData, type LandingPageData } from "@/lib/data/landing";
import { DatasetUnavailableError } from "@/lib/data/repository";

export default async function HomePage() {
  let data: LandingPageData | null = null;
  try {
    data = await loadLandingData();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  if (data?.imagery2026RgbUrl) {
    preload(data.imagery2026RgbUrl, {
      as: "image",
      imageSrcSet: `${data.imagery2026RgbMobileUrl} 360w, ${data.imagery2026RgbUrl} 776w`,
      imageSizes: "(max-width: 640px) 260px, 340px",
      fetchPriority: "high",
    });
  }

  return (
    <AppShell fullWidthContent>
      {!data ? (
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-28 pb-12">
          <UnavailableDataState
            layerName="Ringkasan Dataset Pilot Teluk Pakedai"
            reason="Dataset publik belum tersedia pada direktori public/datasets."
            alternativeNote="Ikuti langkah pada docs/BOOTSTRAP.md atau jalankan ETL untuk menghasilkan snapshot terverifikasi."
          />
        </div>
      ) : (
        <LandingExperience data={data} />
      )}
    </AppShell>
  );
}
