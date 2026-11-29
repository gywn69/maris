import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { GlassSurface } from "@/components/ui/glass-surface";
import { MapLegendItem } from "@/components/ui/map-legend-item";
import { Metric } from "@/components/ui/metric";
import { SourceMetadata } from "@/components/ui/source-metadata";
import { UnavailableDataState } from "@/components/ui/states";
import { DatasetUnavailableError, getDatasetManifest, getPilotSummary } from "@/lib/data/repository";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import type { ScreeningCategory } from "@/lib/schemas";

export default async function RingkasanPage() {
  let manifestData: Awaited<ReturnType<typeof getDatasetManifest>> | null = null;
  let summaryData: Record<string, unknown> | null = null;

  try {
    [manifestData, summaryData] = await Promise.all([
      getDatasetManifest(),
      getPilotSummary(),
    ]);
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  const pilotScope = summaryData?.pilot_scope as
    | {
        villages: Array<{
          desa: string;
          desa_id: string;
          area_ha: number;
          units_by_scale: Record<"150" | "300" | "600", number>;
        }>;
        total_area_ha: number;
      }
    | undefined;

  const baseline = summaryData?.baseline_300m as
    | {
        adequate_units: number;
        insufficient_units: number;
        categories_smr23: Record<ScreeningCategory, number>;
      }
    | undefined;

  const categoriesOrder: ScreeningCategory[] = [
    "ASSET_REVIEW",
    "HABITAT_REVIEW",
    "WEAK_REVIEW",
    "INSUFFICIENT",
    "NO_SIGNAL",
  ];

  return (
    <AppShell>
      <div className="space-y-6 py-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStatus tone="technical_pass" label="QC Teknis Stage 6E: PASS" />
              <EvidenceStatus tone="hold" label="Verifikasi Lapangan: HOLD" />
            </div>
            <h1 className="text-page font-bold text-ink">
              Ringkasan Skrining Dua Desa Pilot
            </h1>
            <p className="max-w-2xl text-body text-ink-secondary">
              Gambaran kuantitatif unit keputusan spasial di Desa Kuala Karang dan Tanjung Bunga pada resolusi pelaporan utama 300 m.
            </p>
          </div>
          <Button variant="primary" size="md" asChild>
            <Link href="/peta">Buka Ruang Kerja Peta</Link>
          </Button>
        </div>

        {!pilotScope || !baseline || !manifestData ? (
          <UnavailableDataState
            layerName="Ringkasan Pilot Teluk Pakedai"
            reason="Data ringkasan belum tersedia pada lingkungan lokal."
            alternativeNote="Jalankan skrip ETL sesuai panduan pada docs/BOOTSTRAP.md."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {pilotScope.villages.map((v) => (
                <GlassSurface key={v.desa_id} variant="opaque" radius="lg" padded className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-panel font-bold text-ink">Desa {v.desa}</h2>
                    <span className="font-mono text-support text-ink-secondary">
                      Kode {v.desa_id}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-1 sm:grid-cols-3">
                    <Metric
                      label="Luas Wilayah"
                      value={formatNumberId(v.area_ha, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      unit="ha"
                    />
                    <Metric
                      label="Grid 300 m"
                      value={formatNumberId(v.units_by_scale["300"])}
                      unit="unit"
                    />
                    <Metric
                      label="Grid 150 m / 600 m"
                      value={`${formatNumberId(v.units_by_scale["150"])} / ${formatNumberId(v.units_by_scale["600"])}`}
                      unit="unit"
                    />
                  </div>
                </GlassSurface>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <GlassSurface variant="opaque" radius="lg" padded className="space-y-3 lg:col-span-7">
                <h2 className="text-panel font-bold text-ink">
                  Distribusi Kategori Baseline 300 m (SMR)
                </h2>
                <p className="text-support text-ink-secondary">
                  Total {formatAreaHa(pilotScope.total_area_ha)} mencakup{" "}
                  <strong className="font-mono text-ink">
                    {formatNumberId(baseline.adequate_units)}
                  </strong>{" "}
                  unit berdata cukup dan{" "}
                  <strong className="font-mono text-ink">
                    {formatNumberId(baseline.insufficient_units)}
                  </strong>{" "}
                  fragmen batas berdata belum cukup. Tidak ada indikasi bukan berarti aman.
                </p>
                <div className="divide-y divide-ocean/10 pt-1">
                  {categoriesOrder.map((cat) => (
                    <MapLegendItem
                      key={cat}
                      category={cat}
                      count={baseline.categories_smr23[cat]}
                    />
                  ))}
                </div>
              </GlassSurface>

              <div className="space-y-4 lg:col-span-5">
                <SourceMetadata
                  datasetVersion={manifestData.dataset_version}
                  releaseDate={manifestData.release_date}
                  defaultOpen
                />
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
