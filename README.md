<p align="center">
  <img src="public/brand/logo-maris-full.png" alt="MARIS — Mangrove Assessment and Reconciliation Information System" width="380" />
</p>

# Spatial Mangrove Reconciliation (SMR) — Teluk Pakedai

Aplikasi web dan WebGIS **skrining keputusan pesisir (*coastal decision screening*)** untuk perencanaan Nature-based Solutions (NbS) dan ekonomi hijau di **Kecamatan Teluk Pakedai, Kabupaten Kubu Raya, Kalimantan Barat** (prototipe kompetisi GEOSAC 2027).

SMR memadukan sinyal produk mangrove 2023 (`GMW 2023`, `CGMD 2023`, `GMW 2025`) dengan referensi lahan produktif terpetakan (`BIG/RBI`) untuk membantu menyusun urutan pemeriksaan lapangan yang transparan, dengan batas ilmiah dan ketidakpastian data yang eksplisit.

---

## Cakupan Wilayah & Temuan Baseline

- **Wilayah pilot (terkunci)**: **Desa Kuala Karang** (`291` unit `300 m`) dan **Desa Tanjung Bunga** (`501` unit `300 m`)
- **Luas & petak analisis baseline (`300 m`)**: **`6.181,68 ha`** (`6.181,677464 ha`, `EPSG:32749`) · **`792` unit** (`756` cukup data baseline)
- **Distribusi 5 kategori skrining SMR (`792` unit)**:
  - Periksa lahan produktif: `28` unit (`27` P1 + `1` P1B)
  - Periksa habitat mangrove: `144` unit
  - Bukti belum meyakinkan: `260` unit
  - Data belum cukup: `36` unit
  - Belum ditemukan indikasi: `324` unit *(belum ditemukan indikasi bukan berarti lokasi aman atau bebas kendala lapangan)*
- **Perbandingan model (`756` unit cukup bersama)**: `GMW 2023` vs `CGMD 2023` berbeda pada `148 / 756` unit (`528` sepakat pada ketiga model; seluruh model 2023 berbagi dukungan temporal `GMW 2025`)
- **Sensitivitas & multiskala**: `243` kombinasi parameter (`81` efektif; `86,90%` stabilitas unit pada `637 / 733` cakupan tetap cukup data) serta `69,83%` stabilitas luas lintas skala absolut (`150 / 300 / 600 m` pada `6.127,584 ha`)
- **Audit visual & konteks ekonomi**: `44` rekaman pemeriksaan silang deskriptif lintas `11` lembar atlas (`2025` & `2026`); nilai produksi bruto bersyarat Lahan Baku Sawah terpetakan (`231,22 ha` total; `9,021485 ha` / `Rp204.453.140,92` pada `100%` unit periksa lahan `300 m`, titik impas `k=0 -> null`)

---

## Rute Utama & API *Read-Only*

- `/` — Beranda naratif pesisir (*From Coastline to Decision*) dengan latar peta vektor PMTiles regional luring + Sentinel-2 2026
- `/ringkasan` — Ringkasan eksekutif distribusi kategori, desa, dan prioritas pemeriksaan
- `/peta` — WebGIS interaktif MapLibre GL (`150 / 300 / 600 m`, protokol absolut & relatif, perbandingan *swipe*/berdampingan, inspektor bukti lokasi, tur panduan 5 langkah, peta dasar lokal `teluk-pakedai.pmtiles`, ekspor CSV, fallback tabel non-WebGL)
- `/analisis` — Perbandingan model 3×3 (`756`), eksplorasi sensitivitas (`243` skenario ter-lazy-load), dan analisis multiskala/MAUP
- `/ekonomi` — Kalkulator nilai bruto bersyarat Lahan Baku Sawah (`25% / 50% / 100%`) dan kalkulator titik impas pemeriksaan tambahan
- `/verifikasi` — Ruang investigasi bukti deskriptif (`28` prioritas lahan vs `44` audit visual vs `11` lembar atlas, pembanding 4 citra Sentinel-2 2025/2026 RGB & NIR-R-G)
- `/tentang` — Metodologi alur bukti dan matriks 9 batas tafsir ilmiah
- `/api/v1/*` — Endpoint JSON & CSV *read-only* berbasis berkas snapshot (`manifest`, `summary`, `units`, `unit/[id]`, `scenarios`, `scenarios/[id]`, `economy`, `verification`, `export`)

---

## Tumpukan Teknologi

- **Framework**: Next.js `15.5.29` (App Router, React `19.3.1`), TypeScript `5.8.3`, Tailwind CSS `3.4.17`
- **Peta & Aset Spasial**: MapLibre GL JS `^6.20.0`, PMTiles `^4.5.0` (arsip lokal [`public/basemap/teluk-pakedai.pmtiles`](public/basemap/teluk-pakedai.pmtiles)), primitif aksesibel Radix UI & `lucide-react`
- **Tipografi**: `Plus Jakarta Sans` dan `IBM Plex Mono` di-hosting lokal (`@fontsource` / `public/fonts`)
- **Pengujian & ETL**: Vitest, Testing Library, Playwright, dan skrip ETL Python di [`scripts/etl/`](scripts/etl/)

---

## Menjalankan Secara Lokal

### Prasyarat
- **Node.js `>= 22.0.0`** dan **`pnpm`** (`pnpm@12.23.0`)
- Python 3 + pustaka pada [`scripts/etl/requirements.txt`](scripts/etl/requirements.txt) (opsional, hanya bila menyusun ulang snapshot dari data riset mentah)

### 1. Instalasi & Konfigurasi
Salin contoh konfigurasi lingkungan bila diperlukan:

```bash
pnpm install
cp .env.example .env.local
```

Secara default, variabel pada [`.env.example`](.env.example) menjaga mode luring/aman (`NEXT_PUBLIC_SMR_ENABLE_ESRI_ONLINE` nonaktif) tanpa memerlukan kunci API atau basis data eksternal.

### 2. Menyiapkan Snapshot Data (`public/datasets/`)
Karena pembatasan ukuran berkas dan izin redistribusi aset eksternal (`BIG/RBI`), berkas data `public/datasets/` serta input mentah `data/research/` dikecualikan dari repositori Git publik ini.
- Untuk menjalankan antarmuka beserta seluruh peta dan endpoint API secara penuh, letakkan snapshot terverifikasi **`research-snapshot-2026-11-27-r2`** ke dalam `public/datasets/`, atau bangun ulang secara lokal melalui [`scripts/etl/build_public_datasets.py`](scripts/etl/build_public_datasets.py).
- Jika `public/datasets/` belum diisi, halaman utama menampilkan status data tidak tersedia secara aman tanpa data buatan.

### 3. Perintah Pengembangan & Verifikasi

```bash
pnpm dev        # Menyalakan server pengembangan (http://localhost:3000)
pnpm typecheck  # Pemeriksaan TypeScript
pnpm lint       # ESLint (--max-warnings=0)
pnpm test       # Suite pengujian Vitest
pnpm build      # Build produksi Next.js
```

Skrip perakitan rilis lokal Windows portabel tersedia di [`scripts/release/build_local_release.py`](scripts/release/build_local_release.py) beserta dokumentasi operasional di [`docs/release-kit/`](docs/release-kit/).

---

## Batas Ilmiah, Lisensi, & Status Publikasi

- **Bukan alat otorisasi atau peta risiko**: Seluruh `792 / 792` unit berstatus **`NOT_AUTHORIZED`** dan validasi independen ekologi, hidrologi, tenurial, serta ekonomi berstatus **`HOLD`**. Aplikasi ini hanya mendukung penentuan prioritas pemeriksaan lapangan.
- **Lisensi peta dasar**: Pustaka `maplibre-gl` dan `pmtiles` berlisensi perangkat lunak sumber terbuka (`BSD-3-Clause`), sedangkan data vektor `OpenStreetMap` di `teluk-pakedai.pmtiles` mengikuti lisensi **`ODbL 1.0`**. Lihat rincian lengkap di [`public/basemap/LICENSE-BASEMAP.md`](public/basemap/LICENSE-BASEMAP.md) dan [`docs/release-kit/THIRD_PARTY_NOTICES.md`](docs/release-kit/THIRD_PARTY_NOTICES.md).
- **Pembatasan redistribusi**: Dataset referensi lahan produktif `BIG/RBI` tidak ikut dipublikasikan di repositori ini dan publikasi layanan produksi daring tetap tertahan hingga izin redistribusi serta kliring kompetisi GEOSAC 2027 terpenuhi. Layanan ubin daring Esri dinonaktifkan secara bawaan pada build terkontrol hingga izin layanan spesifik dikonfirmasi.
