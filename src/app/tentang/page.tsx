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
          <div className="space-y-4 lg:col-span-7">
            <GlassSurface variant="opaque" radius="lg" padded className="space-y-4">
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

            <GlassSurface variant="opaque" radius="lg" padded className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-panel font-bold text-ink">
                  Matriks 9 Batas Tafsir Ilmiah SMR
                </h2>
                <span className="font-mono text-[12px] font-bold text-[#732424]">
                  792 / 792 unit: NOT_AUTHORIZED
                </span>
              </div>
              <dl className="divide-y divide-ocean/12 text-support">
                {[
                  [
                    "1. Skrining vs Validasi Lapangan",
                    "Kategori SMR menandai prioritas pemeriksaan awal; validasi ekologi, hidrologi, dan tenurial tetap berstatus HOLD.",
                  ],
                  [
                    "2. Kesepakatan Model vs Akurasi",
                    "Kesepakatan 528 / 756 unit antarmodel bukan bukti akurasi lapangan (precision/recall tidak dihitung tanpa referensi independen).",
                  ],
                  [
                    "3. Stabilitas Parameter vs Probabilitas",
                    "Stabilitas 86,90% (637 / 733 unit) lintas 243 kombinasi adalah konsistensi aturan ambang, bukan peluang kerusakan atau interval kepercayaan.",
                  ],
                  [
                    "4. Aset Terpetakan vs Lahan Aktif",
                    "Poligon BIG/RBI menunjukkan indikasi referensi terpetakan, belum membuktikan lahan garapan aktif atau hak milik aktual.",
                  ],
                  [
                    "5. Nilai Bruto Bersyarat vs Kerugian Aktual",
                    "Rp204,45 juta pada unit aset 300 m adalah ilustrasi bruto setara penggilingan (f=100%), bukan kerugian terverifikasi, pendapatan bersih petani, atau NPV.",
                  ],
                  [
                    "6. Jumlah Unit vs Proporsi Luas",
                    "36 unit berdata belum cukup mewakili 4,55% jumlah sel namun hanya 0,15% luas wilayah (9,43 ha).",
                  ],
                  [
                    "7. Luas Raster Nominal vs Luas Unit Terpotong",
                    "Irisan piksel 30 m dilaporkan sebagai ha nominal terpisah dari luas poligon unit terpotong EPSG:32749.",
                  ],
                  [
                    "8. Median NDVI (6E.5) vs Rata-Rata NDVI (6D)",
                    "Contoh TB_300_980_33197 memakai median NDVI audit visual 0,820 → 0,553 (Stage 6E.5), berbeda definisi dari rata-rata unit Stage 6D.",
                  ],
                  [
                    "9. Cakupan Memadai Baseline (756) vs Sensitivitas Tetap (733)",
                    "Baseline membandingkan model pada 756 unit cukup bersama, sedangkan uji sensitivitas lintas 243 ambang memakai 733 unit cukup tetap.",
                  ],
                ].map(([term, desc]) => (
                  <div key={term} className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-12 sm:gap-3">
                    <dt className="font-semibold text-ink sm:col-span-5">{term}</dt>
                    <dd className="text-ink-secondary sm:col-span-7">{desc}</dd>
                  </div>
                ))}
              </dl>
            </GlassSurface>
          </div>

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
