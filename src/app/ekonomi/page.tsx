import { AppShell } from "@/components/layout/app-shell";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { GlassSurface } from "@/components/ui/glass-surface";
import { Metric } from "@/components/ui/metric";
import { UnavailableDataState } from "@/components/ui/states";
import { DatasetUnavailableError, getEconomyContext } from "@/lib/data/repository";
import { formatCurrencyIdr, formatNumberId } from "@/lib/formatters";

export default async function EkonomiFoundationPage() {
  let economy: Record<string, unknown> | null = null;
  try {
    economy = await getEconomyContext();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  const grossTotals = economy?.conditional_gross_totals_idr as
    | { active_25_pct: number; active_50_pct: number; active_100_pct: number }
    | undefined;
  const totalLbsHa = Number(economy?.total_mapped_lbs_ha ?? 0);

  return (
    <AppShell>
      <div className="space-y-6 py-2">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <EvidenceStatus tone="technical_pass" label="Kontrak Formula Stage 6G Terkunci" />
            <EvidenceStatus tone="hold" label="NPV, BCR & Pendapatan Bersih Lokal: HOLD" />
          </div>
          <h1 className="text-page font-bold text-ink">
            Konteks Ekonomi Bersyarat &amp; Titik Impas Verifikasi
          </h1>
          <p className="max-w-2xl text-body text-ink-secondary">
            Ilustrasi nilai produksi bruto padi setara penggilingan pada Lahan Baku Sawah (LBS) terpetakan di Tanjung Bunga (satu kali panen, proksi regional). Bukan pendapatan bersih petani atau kerugian yang berhasil dihindari.
          </p>
        </div>

        {!grossTotals ? (
          <UnavailableDataState
            layerName="Konteks Ekonomi Stage 6G"
            reason="Dataset ekonomi publik belum tersedia."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <GlassSurface variant="opaque" radius="lg" padded className="space-y-2">
              <Metric
                label="Luas LBS Terpetakan (BIG)"
                value={formatNumberId(totalLbsHa, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
                unit="ha"
                qualifier="Seluruhnya berada di Desa Tanjung Bunga; unit tanpa LBS bernilai null."
              />
            </GlassSurface>
            <GlassSurface variant="opaque" radius="lg" padded className="space-y-2">
              <Metric
                label="Skenario Bruto Padi (Asumsi 50% Aktif)"
                value={formatCurrencyIdr(grossTotals.active_50_pct)}
                qualifier="2.894 kg GKG/ha (2023) × Rp7.831/kg penggilingan (Jan 2026) × 1 panen."
              />
            </GlassSurface>
            <GlassSurface variant="opaque" radius="lg" padded className="space-y-2">
              <Metric
                label="Rentang Skenario 25% hingga 100%"
                value={`${formatCurrencyIdr(grossTotals.active_25_pct)} - ${formatCurrencyIdr(grossTotals.active_100_pct)}`}
                qualifier="Kalkulator interaktif sensitivitas skala & titik impas pemeriksaan dibangun pada Fase 6."
              />
            </GlassSurface>
          </div>
        )}
      </div>
    </AppShell>
  );
}
