# MARIS UX8 Status Register

- **Branch**: `feat/maris-ux8-polish` (dari checkpoint `0280849`)
- **Snapshot aktif**: `research-snapshot-2026-11-27-r2` (tetap imutabel; seluruh perhitungan & kontrak `/api/v1/*` dipertahankan)
- **Catatan berkas referensi**: `AGENTS.md`, `docs/DESIGN.md`, `docs/STATUS.md`, dan `docs/STACK_AND_REPOS.md` telah dibersihkan dari repositori pada fase pembersihan publik sebelumnya (`eb0214b`/prior commits). Acuan aktif berada pada `PRODUCT.md`, `DESIGN.md`, `docs/UI_UX_V2_DESIGN_PROPOSAL.md`, `package.json`, dan `docs/UX8_STATUS.md`.

## Batch A — Brand MARIS/SMR & Perbaikan Komunikasi Ilmiah P0 (Selesai)
- **Identitas Produk vs Metodologi**:
  - Memisahkan identitas **MARIS** (*Mangrove Assessment and Reconciliation Information System*) sebagai platform produk dari **SMR** (*Spatial Mangrove Reconciliation*) sebagai metodologi ilmiah pada metadata root (`src/app/layout.tsx`, termasuk OpenGraph & Twitter), seluruh 7 judul rute (`peta`, `ringkasan`, `analisis`, `ekonomi`, `verifikasi`, `tentang`), label navigasi (`floating-navbar.tsx`, `map-top-bar.tsx`), pesan error (`states.tsx`), dan panduan tur (`tour-machine.ts`).
- **P0.1 Pemisahan Status Pemeriksaan vs Persetujuan Intervensi**:
  - `src/components/ringkasan/ringkasan-view.tsx`: Memisahkan KPI `468 / 792` (*Perlu Pemeriksaan / Bukti Terbatas*) dan `0 / 792` (*Persetujuan Intervensi*) dengan kalimat penjelas eksplisit.
  - `src/components/verifikasi/verifikasi-view.tsx`: Mengganti tajuk `Status Otorisasi & Validasi` menjadi `Persetujuan Intervensi` (`0 / 792 petak · Menunggu verifikasi`, tetap mempertahankan kode teknis `PENDING · NOT_AUTHORIZED`).
- **P0.2 Redaksi Lembar Atlas**:
  - `src/components/tentang/methodology-pipeline-svg.tsx`: Mengganti `Audit visual 44 + 11 unit` menjadi `44 rekaman pemeriksaan visual dalam 11 lembar atlas.` (desktop SVG & mobile stacked list).

## Batch B — Token Coastal Systems, Glassmorphism Selektif & Hero Geografis (Selesai)
- **Palet Coastal Systems & Permukaan Selektif**:
  - `src/styles/tokens.css`, `src/styles/globals.css`, `tailwind.config.ts`: Menyelaraskan warna netral ke `#F4F7F6` (*Off-white* pesisir), `#E5EFEC`, dan `#FFFFFF` untuk kartu analitik solid (`.smr-card-warm` / `.smr-surface-solid`), serta menjaga efek glassmorphism selektif pada navigasi melayang, panel kontrol peta, inspektor, dan panduan tur (`backdrop-filter: blur(18–22px) saturate(125%)`, lengkap dengan fallback opaque).
  - `src/components/ui/states.tsx`: Mengubah `EmptyState` dari permukaan glass ke kartu solid bersih.
  - Mengganti token krem sisa (`#F7F3EA`, `#FFFDF8`, `#ECE4D3`) di `floating-navbar.tsx`, `button.tsx`, `help-trigger.tsx`, `landing-reconciliation-sim.tsx`, dan `landing-experience.tsx`.
- **Konteks Geografis Halaman Beranda (`/`)**:
  - `src/components/landing/landing-spatial-stage.tsx`: Selalu memuat lapisan vektor regional `teluk-pakedai.pmtiles` (daratan, garis pantai, alur sungai) + komposit Sentinel-2 2026 aktif sejak fase `hero` (`raster-opacity: 0,76`) + label lokasi geografis (`Desa Tanjung Bunga`, `Desa Kuala Karang`, `Selat Karimata`, `Muara & Alur Sungai`), serta memperbarui backdrop statis non-WebGL dengan garis pantai & alur sungai regional.
  - `src/components/landing/landing-experience.tsx`: Memperkenalkan MARIS & metodologi SMR dengan CTA utama `Jelajahi peta` dan CTA sekunder `Kenali MARIS`.

## Batch C — WebGIS, Fallback Non-WebGL, Adaptasi Tur & Responsivitas (Selesai)
- **Fallback Non-WebGL yang Kaya Konteks**:
  - `src/components/map/no-webgl-fallback.tsx`: Mengganti permukaan glass ke kartu solid bersih, menambahkan pratinjau geografis komposit Sentinel-2 2026 (`Desa Tanjung Bunga · Kuala Karang`), ringkasan distribusi 5 kategori dengan skeleton saat `loading` (tidak pernah menampilkan `0` semu saat memuat), tombol muat ulang peta (`Coba Muat Ulang Peta`), dan target sentuh `min-h-[44px]` pada tombol aksi di seluler.
  - `src/components/map/peta-workspace.tsx`: Memperbaiki tata letak fallback agar dapat digulir vertikal (`overflow-y-auto bg-cloud`) dan menampilkan `EvidenceInspector` dalam split 12-kolom desktop langsung di samping tabel petak.
- **Adaptasi Panduan Tur Non-WebGL**:
  - `src/lib/tour/tour-machine.ts` & `src/components/tour/guided-tour-overlay.tsx`: Menambahkan `getTourStepConfig(step, { fallbackMode })` agar langkah 1 sampai 3 otomatis menyesuaikan instruksi dengan tabel & ringkasan statis saat WebGL tidak tersedia, serta target tombol tutup `44x44 px`.
- **Ketahanan Dropdown**:
  - `src/components/ui/select.tsx`: Menambahkan `min-w-0 [&>span]:truncate` agar label dropdown terpotong rapi satu baris alih-alih membungkus ke beberapa baris.

## Batch D — Bahasa Indonesia 3 Level, Polish Halaman & QA Akhir (Proses)
- Belum dikerjakan.
