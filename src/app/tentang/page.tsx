import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { MethodologyPipelineSvg } from "@/components/tentang/methodology-pipeline-svg";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { SourceMetadata } from "@/components/ui/source-metadata";
import { DatasetUnavailableError, getDatasetManifest } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Tentang MARIS & Metodologi SMR",
  description:
    "Penjelasan platform MARIS, metodologi ilmiah Spatial Mangrove Reconciliation (SMR), sumber data terbuka, dan sembilan batas tafsir ilmiah.",
};

const NINE_SCIENTIFIC_BOUNDARIES: ReadonlyArray<[string, string]> = [
  [
    "1. Skrining vs Validasi Lapangan",
    "Kategori SMR menandai prioritas pemeriksaan awal; validasi ekologi, hidrologi, dan tenurial lapangan tetap dijadwalkan sebelum intervensi.",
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
    "8. Median NDVI Komposit vs Rata-Rata Petak",
    "Contoh TB_300_980_33197 memakai median NDVI audit visual 0,820 → 0,553 dari piksel valid bersama, berbeda definisi dari rata-rata seluruh piksel petak.",
  ],
  [
    "9. Cakupan Memadai Baseline (756) vs Sensitivitas Tetap (733)",
    "Baseline membandingkan model pada 756 unit cukup bersama, sedangkan uji sensitivitas lintas 243 ambang memakai 733 unit cukup tetap.",
  ],
];

export default async function TentangPage() {
  let manifest: Awaited<ReturnType<typeof getDatasetManifest>> | null = null;
  try {
    manifest = await getDatasetManifest();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  return (
    <AppShell>
      <div className="min-w-0 w-full space-y-6">
        {/* 1. Editorial Header */}
        <section className="smr-card-warm p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-support">
                <span className="smr-eyebrow">
                  Metodologi &amp; Keterbukaan Ilmiah · Teluk Pakedai
                </span>
                <span aria-hidden="true" className="hidden text-ocean/25 sm:inline">•</span>
                <EvidenceStatus tone="hold" label="Validasi lapangan: belum dilakukan" />
              </div>
              <h1 className="text-page text-ink">
                Tentang MARIS &amp; Metodologi Ilmiah SMR
              </h1>
              <p className="max-w-[64ch] text-lead text-ink-secondary">
                <strong>MARIS</strong> (<em>Mangrove Assessment and Reconciliation Information System</em>) adalah platform WebGIS pendukung keputusan pesisir yang menyajikan hasil metodologi{" "}
                <em>Spatial Mangrove Reconciliation</em> (SMR) secara terbuka pada{" "}
                <strong className="font-medium text-ink">Desa Kuala Karang</strong> dan{" "}
                <strong className="font-medium text-ink">Desa Tanjung Bunga</strong>, Kabupaten Kubu Raya, Kalimantan Barat.
              </p>
            </div>

            <div className="flex w-full flex-col gap-2 min-[440px]:flex-row min-[440px]:flex-wrap lg:w-auto">
              <Button variant="primary" size="md" asChild className="w-full min-[440px]:w-auto">
                <Link href="/peta">
                  <span>Buka Peta Skrining</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button variant="outline" size="md" asChild className="w-full min-[440px]:w-auto">
                <Link href="/verifikasi">
                  <span>Tinjau Antrian Verifikasi</span>
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* 2. Genuine Methodology Pipeline Diagram */}
        <MethodologyPipelineSvg />

        {/* 3. Scannable Narrative Columns + Batas Tafsir Ilmiah */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <section className="smr-card-warm p-4 sm:p-6">
              <h2 className="text-panel font-bold text-ink">
                Apa Itu MARIS, Metodologi SMR, dan Ruang Lingkupnya
              </h2>
              <div className="mt-4 divide-y divide-ocean/10 text-body text-ink-secondary">
                <div className="pb-3.5">
                  <h3 className="text-section text-ink">1. Produk MARIS vs metodologi ilmiah SMR</h3>
                  <p className="mt-1">
                    <strong className="font-medium text-ink">MARIS</strong> (<em>Mangrove Assessment and Reconciliation Information System</em>) adalah antarmuka WebGIS yang dirancang bagi masyarakat, pemerintah daerah, dan peneliti. Di baliknya bekerja metodologi ilmiah <strong className="font-medium text-ink">SMR</strong> (<em>Spatial Mangrove Reconciliation</em>) yang menyusun urutan pemeriksaan awal pada 792 petak analisis (300 m, total 6.181,68 ha) tanpa menetapkan zona bahaya atau izin intervensi fisik.
                  </p>
                </div>
                <div className="py-3.5">
                  <h3 className="text-section text-ink">2. Integrasi sumber data terbuka &amp; gerbang mutu</h3>
                  <p className="mt-1">
                    Produk Global Mangrove Watch (GMW v4) dan CGMD 2023 dipertemukan pada masker piksel 30 m valid bersama dengan gerbang dukungan temporal <strong className="font-medium text-ink">GMW 2025</strong>, poligon aset produktif <strong className="font-medium text-ink">BIG/RBI</strong>, dan komposit tahunan <strong className="font-medium text-ink">Sentinel-2 10 m</strong>. Setiap kotak mensyaratkan minimal 10 piksel 30 m valid dan cakupan minimal 80%.
                  </p>
                </div>
                <div className="pt-3.5">
                  <h3 className="text-section text-ink">3. Pemisahan ukuran &amp; alur verifikasi</h3>
                  <p className="mt-1">
                    Luas unit daratan dihitung planar pada <span className="font-mono text-ink">EPSG:32749</span> menggunakan aturan skrining baku, sementara irisan piksel 30 m dicatat sebagai hektar nominal. Unit tanpa sawah baku atau nilai pasar aktual ditandai tanpa angka moneter palsu. Unit prioritas berlanjut ke tinjauan bukti visual sebelum survei lapangan dilakukan.
                  </p>
                </div>
              </div>
            </section>

            {/* 4. 9 Scientific Boundaries Specification Table */}
            <section className="smr-card-warm p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ocean/10 pb-3">
                <h2 className="text-panel text-ink">
                  Matriks 9 Batas Tafsir Ilmiah SMR
                </h2>
                <span className="rounded-full bg-[#FCF1F1] px-3 py-1 font-mono text-caption font-semibold text-[#732424]">
                  0 / 792 petak disetujui intervensi
                </span>
              </div>
              <dl className="divide-y divide-ocean/10 text-support">
                {NINE_SCIENTIFIC_BOUNDARIES.map(([term, desc]) => (
                  <div key={term} className="grid grid-cols-1 gap-1.5 py-3 sm:grid-cols-12 sm:gap-4">
                    <dt className="font-semibold text-ink sm:col-span-5">{term}</dt>
                    <dd className="leading-relaxed text-ink-secondary sm:col-span-7">{desc}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          {/* 5. Provenance & Active Simulation Support */}
          <div className="space-y-4 lg:col-span-5">
            {manifest ? (
              <SourceMetadata
                datasetVersion={manifest.dataset_version}
                releaseDate={manifest.release_date}
                defaultOpen
              />
            ) : null}

            <div className="smr-card flex-col space-y-2.5 p-5">
              <h2 className="text-section font-bold text-ink">
                Cakupan Data Aktif &amp; Simulasi Pendukung
              </h2>
              <p className="text-support leading-relaxed text-ink-secondary">
                Seluruh peta skrining 300 m, perbandingan dua model mangrove, uji 243 skenario sensitivitas, 44 rekaman audit visual Sentinel-2, serta kalkulator produksi sawah siap dijelajahi secara interaktif. Lapisan ekonomi lanjutan dapat diuji melalui simulasi skenario pada halaman Ekonomi.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/ekonomi">
                    <span>Buka Simulasi Ekonomi</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/peta?compare=1">
                    <span>Buka Peta Perbandingan</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
