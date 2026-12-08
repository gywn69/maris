# SMR — Paket Rilis Lokal Portabel (`SMR-GEOSAC2027-v1.0.0-rc.2.1-local`)

**Spatial Mangrove Reconciliation (SMR)** adalah prototipe aplikasi *coastal decision screening* V2 berbasis web dan peta interaktif untuk dua desa pilot di Kecamatan Teluk Pakedai, Kabupaten Kubu Raya (**Desa Kuala Karang** & **Desa Tanjung Bunga**), dibangun pada snapshot data aktif **`research-snapshot-2026-11-27-r2`**.

## Prasyarat Sistem
- Windows 10 / 11 dengan **Node.js `>= 22.0.0`** di `PATH` dan peramban modern (Chrome / Edge).
- Berjalan luring penuh memakai peta dasar lokal **`teluk-pakedai.pmtiles` (`Protomaps / OSM ODbL 1.0`)**; tidak memerlukan akses internet, kunci API eksternal, Antigravity, Python, `pnpm`, Docker, ataupun proses build saat dijalankan.

## Cara Menjalankan & Menghentikan
1. **Jalankan**: Klik dua kali **`START_SMR.bat`** (server terikat lokal ke `127.0.0.1` pada port kosong pertama di `3000–3020`, menunggu kesiapan `/api/v1/manifest`, lalu membuka browser).
2. **Hentikan**: Klik dua kali **`STOP_SMR.bat`** (hanya menghentikan proses PID server SMR lokal).

## Isi Paket Rilis
- `app/` — Server Next.js produksi terisolasi, pustaka runtime (termasuk `pmtiles`), peta dasar regional `public/basemap/`, font WOFF2 + lisensi OFL-1.1, logo `Logo_SMR.png`, citra Sentinel-2 + turunan hero seluler WebP, serta dataset aktif **`research-snapshot-2026-11-27-r2`** (`284` berkas terverifikasi SHA-256).
- `docs/` — Kit demonstrasi lengkap mutakhir V2 (`DEMO_RUNBOOK.md`, `QUICK_START.md`, `SCIENTIFIC_EVIDENCE_MATRIX.md`, `TECHNICAL_ARCHITECTURE.md`, `KNOWN_LIMITATIONS.md`, `TROUBLESHOOTING.md`, `RELEASE_NOTES.md`, `THIRD_PARTY_NOTICES.md`).
- `release-review/` — Contact sheet visual RC2.1, rekaman video `ux7_rc2_1_walkthrough.webm`, tangkapan layar terverifikasi, serta `BACKUP_DEMO_OFFLINE.md`.
- `CHECKSUMS.sha256` & `RELEASE_MANIFEST.json` — Inventaris berkas lengkap dan digest SHA-256.

## Pengawasan Ilmiah & Blokir Publikasi
- **Validasi Independen: HOLD** · **792 / 792 unit: `NOT_AUTHORIZED`** · Skrining ≠ peta bahaya atau otorisasi restorasi/alih fungsi.
- Layanan peta dasar daring Esri dinonaktifkan pada RC2.1 hingga izin layanan & autentikasi terkonfirmasi.
- Portabilitas di perangkat fisik kedua berstatus **BELUM DIUJI (`UNTESTED`)**.
- Publikasi daring & redistribusi aset eksternal **DIBLOKIR** menunggu izin redistribusi `BIG/RBI` serta kliring GEOSAC 2027.
