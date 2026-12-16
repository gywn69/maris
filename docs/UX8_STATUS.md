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

## Batch B — Token Coastal Systems, Glassmorphism Selektif & Hero Geografis (Proses)
- Belum dikerjakan.

## Batch C — WebGIS, Fallback Non-WebGL, Adaptasi Tur & Responsivitas (Menunggu)
- Belum dikerjakan.

## Batch D — Bahasa Indonesia 3 Level, Polish Halaman & QA Akhir (Menunggu)
- Belum dikerjakan.
