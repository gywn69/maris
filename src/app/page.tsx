import Link from "next/link";
import { ArrowRight, Compass, Layers } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { loadShowcaseData } from "@/lib/data/showcase";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { GlassSurface } from "@/components/ui/glass-surface";
import { Metric } from "@/components/ui/metric";
import { SourceMetadata } from "@/components/ui/source-metadata";
import { UnavailableDataState } from "@/components/ui/states";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";

export default async function HomePage() {
  const data = await loadShowcaseData();

  return (
    <AppShell spatialBackdrop>
      <div className="my-auto grid grid-cols-1 items-center gap-6 py-6 lg:grid-cols-12">
        <GlassSurface
          as="section"
          variant="inspector"
          radius="lg"
          className="space-y-5 p-6 sm:p-8 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center gap-2">
            <EvidenceStatus
              tone="technical_pass"
              label="Pilot Dua Desa · Teluk Pakedai"
            />
            <EvidenceStatus
              tone="hold"
              label="Validasi Lapangan Independen: HOLD"
            />
          </div>

          <div className="space-y-3">
            <h1 className="font-sans text-display font-bold text-ink">
              Memahami pesisir. Menjaga masa depan.
            </h1>
            <p className="max-w-xl text-section font-normal leading-relaxed text-ink-secondary">
              SMR memetakan ketidakpastian sumber data mangrove, referensi lahan produktif masyarakat, dan sensitivitas skala untuk menentukan urutan pemeriksaan lapangan yang jujur di Desa Kuala Karang dan Tanjung Bunga.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button variant="primary" size="lg" asChild>
              <Link href="/peta">
                <span>Jelajahi Peta Skrining</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button variant="secondary" size="lg" asChild>
              <Link href="/ringkasan">
                <Layers className="h-4 w-4 text-tidal" aria-hidden="true" />
                <span>Lihat Ringkasan Bukti</span>
              </Link>
            </Button>
            <Button variant="outline" size="md" asChild>
              <Link href="/peta?tour=1">
                <Compass className="h-4 w-4 text-tidal" aria-hidden="true" />
                <span>Panduan 5 Langkah</span>
              </Link>
            </Button>
          </div>

          {data ? (
            <div className="grid grid-cols-1 gap-4 border-t border-ocean/12 pt-5 sm:grid-cols-3">
              <Metric
                label="Wilayah Kajian Pilot"
                value="2"
                unit="desa"
                qualifier="Kuala Karang & Tanjung Bunga"
              />
              <Metric
                label="Luas Kajian Otoritatif"
                value={formatNumberId(data.totalAreaHa, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
                unit="ha"
                qualifier="Planar EPSG:32749"
              />
              <Metric
                label="Unit Keputusan 300 m"
                value={formatNumberId(data.unitsByScale["300"])}
                unit="unit"
                qualifier="28 unit prioritas periksa aset"
              />
            </div>
          ) : (
            <UnavailableDataState
              layerName="Ringkasan Dataset Pilot"
              reason="Dataset publik belum dihasilkan pada direktori public/datasets."
              alternativeNote="Ikuti langkah pada docs/BOOTSTRAP.md untuk menghasilkan paket data terverifikasi."
            />
          )}
        </GlassSurface>

        <div className="space-y-4 lg:col-span-5">
          <GlassSurface variant="panel" radius="lg" padded className="space-y-3">
            <span className="text-support font-semibold text-tidal-deep">
              Cakupan Fungsional &amp; Batas Klaim
            </span>
            <h2 className="text-panel font-bold text-ink">
              Skrining Pemeriksaan, Bukan Persetujuan Intervensi
            </h2>
            <p className="text-body leading-relaxed text-ink-secondary">
              Perbedaan antara GMW 2023 dan CGMD 2023 mengubah kategori pada{" "}
              <strong className="font-mono text-ink">148 dari 756</strong> unit berdata cukup. SMR menyatukan bukti tersebut agar pemeriksaan aset masyarakat dan habitat pesisir tidak terlewat sebelum keputusan diambil.
            </p>
            <p className="rounded-sm bg-white/75 p-3 text-support text-ink-secondary">
              <strong className="text-ink">Catatan Fase 2:</strong> Halaman ini menyediakan akses langsung ke ruang kerja komponen <em>Coastal Glass</em> dan kontrak API baca-saja (<span className="font-mono">/api/v1/*</span>). Narasi 5 babak <em>scrollytelling</em> penuh dijadwalkan pada Fase 5 sesuai rencana bertahap.
            </p>
            {data ? (
              <SourceMetadata
                datasetVersion={data.datasetVersion}
                releaseDate={data.releaseDate}
                sources={[
                  {
                    label: "Cakupan",
                    value: `${formatAreaHa(data.totalAreaHa)} pada 2 desa pesisir Kecamatan Teluk Pakedai`,
                  },
                  {
                    label: "Status intervensi",
                    value: "792/792 unit NOT_AUTHORIZED (menunggu verifikasi lapangan)",
                  },
                ]}
              />
            ) : null}
          </GlassSurface>
        </div>
      </div>
    </AppShell>
  );
}
