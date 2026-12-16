# MARIS UX8 Final Polish & QA Status Register

- **Branch**: `feat/maris-ux8-polish` (dari checkpoint `0280849`)
- **Snapshot aktif**: `research-snapshot-2026-11-27-r2` (tidak dimodifikasi; seluruh perhitungan ilmiah, kontrak `/api/v1/*`, dan paket rilis `dist/` tetap utuh)
- **Status Rilis & Publikasi**: Pengembangan lokal selesai dan terverifikasi. Publikasi publik dan distribusi ulang tetap **HOLD**; validasi lapangan independen **HOLD** (`792/792 NOT_AUTHORIZED`, `0/792` mendapat persetujuan intervensi).
- **Catatan berkas referensi**: `AGENTS.md`, `docs/DESIGN.md`, `docs/STATUS.md`, dan `docs/STACK_AND_REPOS.md` telah dibersihkan dari repositori pada fase pembersihan publik sebelumnya. Acuan aktif berada pada `PRODUCT.md`, `DESIGN.md`, `docs/UI_UX_V2_DESIGN_PROPOSAL.md`, `package.json`, dan dokumen ini.

## Ringkasan Penyelesaian 4 Batch

### Batch A — Identitas MARIS/SMR & Komunikasi Ilmiah P0 (`3cb65f9`)
- Memisahkan identitas **MARIS** (*Mangrove Assessment and Reconciliation Information System*) sebagai platform produk dari **SMR** (*Spatial Mangrove Reconciliation*) sebagai metodologi ilmiah pada metadata root (`src/app/layout.tsx`, termasuk OpenGraph & Twitter), 6 metadata rute (`peta`, `ringkasan`, `analisis`, `ekonomi`, `verifikasi`, `tentang`), navigasi (`floating-navbar.tsx`, `map-top-bar.tsx`), pesan error (`states.tsx`), dan panduan tur (`tour-machine.ts`).
- **P0.1 (`src/components/ringkasan/ringkasan-view.tsx`, `src/components/verifikasi/verifikasi-view.tsx`)**: Memisahkan `468 / 792 petak` (*Perlu Pemeriksaan / Bukti Terbatas*) dari `0 / 792 petak` (*Persetujuan Intervensi*), menghapus label rancu `Status Otorisasi — 468 / 792`.
- **P0.2 (`src/components/tentang/methodology-pipeline-svg.tsx`)**: Mengganti `Audit visual 44 + 11 unit` menjadi `44 rekaman pemeriksaan visual dalam 11 lembar atlas.` (SVG desktop dan daftar seluler).

### Batch B — Palet Coastal Systems, Glassmorphism Selektif & Hero Geografis (`ad46757`)
- Menyelaraskan token ke palet **Coastal Systems** (`#102F3A`, `#176B70`, `#58A68C`, `#B7D5CB`, `#F4F7F6`) pada `src/styles/tokens.css`, `src/styles/globals.css`, dan `tailwind.config.ts`.
- Menerapkan glassmorphism secara selektif hanya pada bilah navigasi melayang, kontrol/panel/legenda peta, inspektor lokasi, dan panduan tur (lengkap dengan fallback opaque); memantapkan permukaan solid pada tabel ilmiah, grafik, kartu analitik, kalkulator, dan `EmptyState`.
- Meningkatkan konteks geografis halaman beranda (`src/components/landing/landing-spatial-stage.tsx`, `src/components/landing/landing-experience.tsx`) agar selalu menampilkan daratan, garis pantai, dan alur sungai dari `teluk-pakedai.pmtiles` bersama komposit Sentinel-2 2026 (`raster-opacity: 0,76` pada hero) serta label geografis (`Desa Tanjung Bunga`, `Desa Kuala Karang`, `Selat Karimata`, `Muara & Alur Sungai`), dan menyelaraskan CTA sekunder ke `Kenali MARIS`.

### Batch C — WebGIS, Fallback Non-WebGL, Adaptasi Tur & Ergonomi Kontrol (`243fcc3`)
- Meningkatkan `src/components/map/no-webgl-fallback.tsx` dengan kartu solid, pratinjau geografis Sentinel-2 2026, ringkasan 5 kategori dengan skeleton saat memuat (mencegah angka `0` semu), tombol muat ulang peta, dan target sentuh `44px`.
- Memperbaiki `src/components/map/peta-workspace.tsx` agar tampilan `?list=1` dapat digulir vertikal dan menampilkan `EvidenceInspector` berdampingan dalam grid 12-kolom desktop.
- Menambahkan `getTourStepConfig(step, { fallbackMode })` pada `src/lib/tour/tour-machine.ts` & `src/components/tour/guided-tour-overlay.tsx` agar instruksi langkah 1 sampai 3 menyesuaikan mode non-WebGL.
- Menambahkan pemotongan satu baris (`min-w-0 [&>span]:truncate`) pada `src/components/ui/select.tsx`.

### Batch D — Bahasa Indonesia 3 Level, Polish Halaman, Aksesibilitas & QA Akhir
- Menyederhanakan istilah teknis dan menambahkan pengungkapan progresif peneliti pada `analisis-view.tsx`, `sensitivity-explorer.tsx`, `multiscale-robustness-panel.tsx`, `ekonomi-view.tsx` (kalkulator menjadi fokus utama), `verifikasi-view.tsx` (filter 2-kolom anti-wrapping, tinggi trigger `44 px`, hierarki lokasi lebih jelas), dan `src/app/tentang/page.tsx`.
- Memperbaiki CLS hidrasi hero desktop pada `landing-experience.tsx` (`0,6256` -> `0,001`) dengan mereservasikan wadah sticky desktop sejak SSR (`hidden lg:block`).
- Menuntaskan temuan aksesibilitas `@axe-core/playwright` (`role="region"` pada kanvas MapLibre di `smr-map-canvas.tsx`, perbaikan struktur `<dl>/<dd>` pada `ekonomi-view.tsx`, dan `<span className="sr-only">` pada `four-image-evidence-viewer.tsx` dan `basemap-gallery.tsx`).

## Hasil Verifikasi Terukur (Final Build)
- **TypeScript (`pnpm typecheck`)**: Lulus (0 error).
- **ESLint (`pnpm lint` / `--max-warnings=0`)**: Lulus (0 error, 0 peringatan).
- **Vitest (`pnpm vitest run --maxWorkers=2`)**: 11/11 berkas, 53/53 uji lulus penuh (kontrak ilmiah, sensitivitas S001–S243, multiskala, ekonomi Stage 6G, register verifikasi 28/44/11, tur, dan API).
- **Production Build (`pnpm build`)**: 21/21 rute terkompilasi tanpa error.
- **Playwright Matriks 7 Viewport x 7 Rute (`360x800` s.d. `1920x1080`)**: 49/49 lulus (`scrollWidth <= innerWidth`, 0 galat halaman).
- **Aksesibilitas `@axe-core/playwright` (WCAG 2.0/2.1 A & AA pada `next start` port 3108)**:
  - Desktop (`1440x900`) di seluruh 7 rute: **0 pelanggaran** (7/7 rute bersih).
  - Seluler (`390x844`): **0 pelanggaran** di 6 rute (`/`, `/ringkasan`, `/analisis`, `/ekonomi`, `/verifikasi`, `/tentang`); tersisa **1 item minor** (`label-content-name-mismatch`) pada `/peta` seluler.
- **Web Vitals Terukur (`PerformanceObserver` di Chromium headless terhadap `next start`)**:
  - **Desktop (`1440x900`)**: LCP `712–1.476 ms` (`/` = `712 ms`, `/peta` = `880 ms`, `/verifikasi` = `1.476 ms`), CLS `0,0006–0,0038` (`/` = `0,001`, `/peta` = `0,0034`), TTFB `19–255 ms`.
  - **Seluler (`390x844`, simulasi CPU 4x melalui CDP)**: LCP `524–1.324 ms` (`/` = `1.072 ms`, `/peta` = `712 ms`, `/verifikasi` = `1.324 ms`), CLS `0–0,0046` (`/` = `0,0008`, `/peta` = `0`).

## Sisa Batasan & Status HOLD
1. **Validasi Ilmiah & Otorisasi**: 792/792 petak berstatus `NOT_AUTHORIZED`; validasi ekologi, hidrologi, dan tenurial tetap **HOLD**.
2. **Publikasi & Lisensi Peta**: Paket rilis portabel tidak dibangun ulang dan tidak dipublikasikan ke produksi; layanan Esri daring tetap bersifat opsional/provisional sesuai izin layanan, sedangkan mode vektor lokal mengandalkan PMTiles / OpenStreetMap (ODbL 1.0).
3. **Catatan Audit Aksesibilitas & Pengukuran**: Laporan Web Vitals berasal dari `PerformanceObserver` Playwright pada build lokal `next start` (bukan Lighthouse CLI eksternal). Satu item `label-content-name-mismatch` pada `/peta` seluler (390 px) tercatat sebagai temuan minor terbuka.
