import { Download } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { GlassSurface } from "@/components/ui/glass-surface";
import { Metric } from "@/components/ui/metric";
import { UnavailableDataState } from "@/components/ui/states";
import { DatasetUnavailableError, getVerificationRegister } from "@/lib/data/repository";
import { formatNumberId } from "@/lib/formatters";

export default async function VerifikasiFoundationPage() {
  let register: Awaited<ReturnType<typeof getVerificationRegister>> | null = null;
  try {
    register = await getVerificationRegister();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  return (
    <AppShell>
      <div className="space-y-6 py-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStatus tone="not_authorized" label="792/792 Unit Belum Diizinkan Intervensi" />
              <EvidenceStatus tone="pending" label="44 Pemeriksaan Silang Visual: PENDING Independen" />
            </div>
            <h1 className="text-page font-bold text-ink">
              Prioritas Verifikasi &amp; Pemeriksaan Silang Bukti
            </h1>
            <p className="max-w-2xl text-body text-ink-secondary">
              Pemisahan tegas antara daftar 28 unit prioritas pemeriksaan aset pada baseline 300 m (27 P1 + 1 P1B) dan sampel 44 unit pemeriksaan silang visual komposit Stage 6E.5.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" asChild>
              <a href="/api/v1/export?source=verification_asset28" download>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh CSV 28 Unit Aset</span>
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href="/api/v1/export?source=verification_crosscheck44" download>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh CSV 44 Audit Visual</span>
              </a>
            </Button>
          </div>
        </div>

        {!register ? (
          <UnavailableDataState
            layerName="Register Verifikasi Stage 6E / 6E.5"
            reason="Dataset publik belum tersedia."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <GlassSurface variant="opaque" radius="lg" padded className="space-y-3">
              <span className="text-support font-semibold text-tidal-deep">Antrian 1 · Baseline Stage 6E</span>
              <Metric
                label="Unit Prioritas Pemeriksaan Aset (300 m)"
                value={formatNumberId(register.counts.baseline_asset_review_total)}
                unit="unit"
                qualifier={`${formatNumberId(register.counts.baseline_p1_asset_disagreement)} unit P1 ketidaksepakatan sumber + ${formatNumberId(register.counts.baseline_p1b_asset_consensus)} unit P1B konsensus.`}
              />
            </GlassSurface>

            <GlassSurface variant="opaque" radius="lg" padded className="space-y-3">
              <span className="text-support font-semibold text-tidal-deep">Antrian 2 · Audit Visual Stage 6E.5</span>
              <Metric
                label="Sampel Pemeriksaan Silang Komposit"
                value={formatNumberId(register.counts.visual_crosscheck_total)}
                unit="unit"
                qualifier={`27 unit P1 + 17 pembanding deskriptif lintas strata pada ${formatNumberId(register.counts.atlas_pages)} lembar atlas PNG. Tabel saring & peninjau atlas interaktif penuh dibangun pada Fase 4.`}
              />
            </GlassSurface>
          </div>
        )}
      </div>
    </AppShell>
  );
}
