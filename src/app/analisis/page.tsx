import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { GlassSurface } from "@/components/ui/glass-surface";
import { Metric } from "@/components/ui/metric";
import { UnavailableDataState } from "@/components/ui/states";
import { DatasetUnavailableError, getPilotSummary } from "@/lib/data/repository";
import { formatNumberId, formatPercentId } from "@/lib/formatters";

export default async function AnalisisFoundationPage() {
  let summary: Record<string, unknown> | null = null;
  try {
    summary = await getPilotSummary();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  const f1 = summary?.stage6f1_benchmark as
    | {
        common_adequate_756_comparisons: {
          GMW23_vs_SMR23: { changed_units: number; changed_unit_pct: number };
          CGMD23_vs_SMR23: { changed_units: number; changed_unit_pct: number };
          GMW23_vs_CGMD23: { changed_units: number; changed_unit_pct: number };
        };
      }
    | undefined;

  const f2 = summary?.stage6f2_sensitivity as
    | {
        total_scenarios: number;
        effective_combinations: number;
        fixed_adequate_units: number;
        invariant_units: number;
        invariant_unit_pct: number;
      }
    | undefined;

  const f3 = summary?.stage6f3_multiscale as
    | {
        absolute_all_scales_adequate: {
          denominator_ha: number;
          smr23_stable_pct: number;
        };
      }
    | undefined;

  return (
    <AppShell>
      <div className="space-y-6 py-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStatus tone="technical_pass" label="Kontrak API Stage 6F.1 - 6F.3 Aktif" />
              <EvidenceStatus tone="hold" label="Akurasi Ekologis Independen: HOLD" />
            </div>
            <h1 className="text-page font-bold text-ink">Analisis Spasial &amp; Ketahanan Skala</h1>
            <p className="max-w-2xl text-body text-ink-secondary">
              Fondasi data perbandingan model (GMW 2023, CGMD 2023, SMR), sensitivitas 243 kombinasi ambang, dan evaluasi efek skala (150 m, 300 m, 600 m). Semua model berbagi gerbang temporal GMW 2025 tingkat unit.
            </p>
          </div>
          <Button variant="outline" size="md" asChild>
            <Link href="/peta">Tinjau di Ruang Kerja Peta</Link>
          </Button>
        </div>

        {!f1 || !f2 || !f3 ? (
          <UnavailableDataState
            layerName="Data Analisis Stage 6F"
            reason="Dataset publik belum tersedia."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <GlassSurface variant="opaque" radius="lg" padded className="space-y-3">
              <span className="text-support font-semibold text-tidal-deep">Stage 6F.1 · Benchmark Model</span>
              <Metric
                label="Perbedaan Model GMW vs CGMD (Data Cukup)"
                value={`${formatNumberId(f1.common_adequate_756_comparisons.GMW23_vs_CGMD23.changed_units)} / 756`}
                unit="unit"
                qualifier={`${formatPercentId(f1.common_adequate_756_comparisons.GMW23_vs_CGMD23.changed_unit_pct)} unit berbeda kategori; panel geser sinkron dibangun pada Fase 4.`}
              />
            </GlassSurface>

            <GlassSurface variant="opaque" radius="lg" padded className="space-y-3">
              <span className="text-support font-semibold text-tidal-deep">Stage 6F.2 · Sensitivitas Ambang</span>
              <Metric
                label="Stabilitas pada Dukungan Tetap (Fixed Adequate)"
                value={`${formatNumberId(f2.invariant_units)} / ${formatNumberId(f2.fixed_adequate_units)}`}
                unit="unit"
                qualifier={`${formatPercentId(f2.invariant_unit_pct)} tidak berubah pada ${formatNumberId(f2.total_scenarios)} skenario (${formatNumberId(f2.effective_combinations)} kombinasi efektif). Penjelajah skenario penuh pada Fase 6.`}
              />
            </GlassSurface>

            <GlassSurface variant="opaque" radius="lg" padded className="space-y-3">
              <span className="text-support font-semibold text-tidal-deep">Stage 6F.3 · Ketahanan Multi-Skala</span>
              <Metric
                label="Luas Stabil Lintas 150 / 300 / 600 m"
                value={formatPercentId(f3.absolute_all_scales_adequate.smr23_stable_pct)}
                qualifier={`Pada cakupan memadai bersama ${formatNumberId(f3.absolute_all_scales_adequate.denominator_ha)} ha (protokol absolut).`}
              />
            </GlassSurface>
          </div>
        )}
      </div>
    </AppShell>
  );
}
