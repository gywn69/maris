import { AppShell } from "@/components/layout/app-shell";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { GlassSurface } from "@/components/ui/glass-surface";
import { SourceMetadata } from "@/components/ui/source-metadata";
import { UnavailableDataState } from "@/components/ui/states";
import { DatasetUnavailableError, getDatasetManifest } from "@/lib/data/repository";

export default async function TentangPage() {
  let manifest: Awaited<ReturnType<typeof getDatasetManifest>> | null = null;
  try {
    manifest = await getDatasetManifest();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  return (
    <AppShell>
      <div className="space-y-6 py-2">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <EvidenceStatus tone="technical_pass" label="Aturan 6E-v0.1-screening" />
            <EvidenceStatus tone="hold" label="Validasi Tematik Lapangan: HOLD" />
          </div>
          <h1 className="text-page font-bold text-ink">
            Tentang SMR, Metodologi &amp; Batasan Ilmiah
          </h1>
          <p className="max-w-3xl text-body text-ink-secondary">
            Spatial Mangrove Reconciliation (SMR) adalah kerangka pendukung prioritas pemeriksaan berbasis audit ketidakpastian untuk solusi berbasis alam dan ketahanan pesisir di Kecamatan Teluk Pakedai, Kabupaten Kubu Raya.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <GlassSurface variant="opaque" radius="lg" padded className="space-y-4 lg:col-span-7">
            <h2 className="text-panel font-bold text-ink">
              Prinsip Metodologi &amp; Kejujuran Bukti
            </h2>
            <ul className="list-disc space-y-2.5 pl-5 text-body leading-relaxed text-ink-secondary">
              <li>
                <strong className="text-ink">Bukan peta bahaya atau kelayakan otomatis:</strong> Kategori mengarahkan urutan verifikasi lapangan, bukan memberi izin restorasi, perubahan fungsi lahan, atau klaim keamanan.
              </li>
              <li>
                <strong className="text-ink">Gerbang kualitas data eksplisit:</strong> Baseline 300 m mensyaratkan minimal 10 pusat piksel 30 m valid pada masker bersama 2023 dan GMW 2025 serta cakupan minimal 80%.
              </li>
              <li>
                <strong className="text-ink">Dukungan temporal bersama:</strong> Label Model GMW 2023 dan Model CGMD 2023 membandingkan pilihan sumber tahun 2023 dengan tetap memakai gerbang keberadaan GMW 2025 pada tingkat unit.
              </li>
              <li>
                <strong className="text-ink">Pemisahan semantik luasan &amp; nilai null:</strong> Luas unit terpotong dihitung planar pada <span className="font-mono text-ink">EPSG:32749</span>; irisan raster 30 m dicatat sebagai luas nominal; ketiadaan data disimpan sebagai <span className="font-mono text-ink">null</span>, bukan nol.
              </li>
            </ul>
          </GlassSurface>

          <div className="space-y-4 lg:col-span-5">
            {manifest ? (
              <>
                <SourceMetadata
                  datasetVersion={manifest.dataset_version}
                  releaseDate={manifest.release_date}
                  defaultOpen
                />
                {manifest.available_layers.unavailable_layers.map((u) => (
                  <UnavailableDataState
                    key={u.id}
                    layerName={u.label_id}
                    reason={u.reason_id}
                  />
                ))}
              </>
            ) : (
              <UnavailableDataState
                layerName="Manifes Dataset"
                reason="Manifes dataset publik belum tersedia."
              />
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
