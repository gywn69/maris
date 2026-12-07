# Release Notes — `SMR-GEOSAC2027-v1.0.0-rc.1-local`

- **Tanggal Rilis**: 7 Desember 2026
- **Nama Rilis**: `SMR-GEOSAC2027-v1.0.0-rc.1-local`
- **Basis Git**: Dibangun dari checkpoint Phase 7.1 `0340327` + penyempurnaan portabilitas Phase 8A & 8B
- **Snapshot Data Aktif**: `research-snapshot-2026-11-27-r2` (`284` berkas tervalidasi SHA-256 + manifest)

## Ringkasan Kemampuan Rilis
1. **Aplikasi WebGIS & Analitik Offline Penuh (`output: "standalone"`)**:
   - Berjalan mandiri dari direktori portabel dengan peluncur Windows satu-klik (`START_SMR.bat` / `STOP_SMR.bat`) pada `127.0.0.1` tanpa perlu Antigravity, Python, `pnpm`, atau koneksi internet.
   - Seluruh 7 rute UI Bahasa Indonesia (`/`, `/peta`, `/ringkasan`, `/analisis`, `/verifikasi`, `/ekonomi`, `/tentang`), 8 API *read-only*, MapLibre worker, aset logo resmi, komposit Sentinel-2 (termasuk turunan hero seluler `360×748` WebP), dan 6 font WOFF2 lokal dibundel penuh.
2. **Integritas & Pengujian Lintas Fase**:
   - **Stage 6D–6G Tervalidasi**: `TB_300_980_33197` direkonsiliasi lintas artefak (`P1_ASSET_DISAGREEMENT`, `R22`, `atlas_06.png`); seluruh `243` skenario (`S001–S243`) tervalidasi; kalkulator bruto padi (`Rp204.453.140,92`) serta status `null`/`HOLD` diverifikasi.
   - **Perbaikan Kinerja & Tata Letak Phase 7.1**: CLS cold desktop `/ekonomi` diturunkan dari `0,3` menjadi **`0,0000`**; seluruh 7 rute desktop mencatat **`CLS <= 0,0025`**; pemuatan `/analisis` skenario menggunakan endpoint ringkas `?summary_only=1` (`14,8 ms` DOM+paint); paralelisme scroll landing bebas re-render React.
3. **Paket Demonstrasi Phase 8B**:
   - Disertai `DEMO_RUNBOOK.md` (format `60 detik`, `3 menit`, `5 menit`), `SCIENTIFIC_EVIDENCE_MATRIX.md`, `TECHNICAL_ARCHITECTURE.md`, `KNOWN_LIMITATIONS.md`, `TROUBLESHOOTING.md`, `THIRD_PARTY_NOTICES.md`, dan folder cadangan visual offline `release-review/`.

## Catatan Pengawasan & Blokir Publikasi
- Paket ini ditujukan **eksklusif untuk demonstrasi lokal / penjurian GEOSAC 2027** dan **TIDAK boleh dipublikasikan secara daring** sebelum izin redistribusi vektor BIG/RBI dan kliring orisinalitas GEOSAC 2027 diterbitkan.
- Validasi lapangan serta otorisasi intervensi tetap **`HOLD`** (`792 / 792 NOT_AUTHORIZED`).
