# Third-Party Notices & Data Provenance

> **Peringatan Penting**: Lisensi perangkat lunak sumber terbuka di Bagian A **HANYA berlaku untuk kode pustaka aplikasi web dan pembaca arsip**. Lisensi perangkat lunak **TIDAK memberikan hak hukum untuk meredistribusikan dataset penelitian, peta vektor BIG/RBI, data OpenStreetMap ODbL tanpa kewajiban atribusi/share-alike, maupun layanan ubin eksternal** di Bagian B.

---

## Bagian A — Pustaka Perangkat Lunak & Font (Runtime Produksi Terpasang)

| Paket | Versi Terpasang | Lisensi SPDX | Peran dalam Rilis |
| --- | --- | --- | --- |
| `next` | `15.5.29` | `MIT` | Framework server & SSR/API produksi |
| `react` & `react-dom` | `19.3.1` | `MIT` | Runtime antarmuka reaktif |
| `maplibre-gl` | `6.20.0` | `BSD-3-Clause` | Mesin peta WebGL + WebWorker lokal |
| `pmtiles` | `4.5.0` | `BSD-3-Clause` | Pembaca arsip peta vektor PMTiles via HTTP Range request lokal (lisensi software saja, bukan lisensi data OSM) |
| `lucide-react` | `0.511.0` | `ISC` | Ikon antarmuka |
| `@radix-ui/react-checkbox`, `react-collapsible`, `react-dialog`, `react-select`, `react-slot`, `react-tabs`, `react-tooltip` | `1.1.11–2.2.5` | `MIT` | Primitif aksesibel (WAI-ARIA, fokus, keyboard) |
| `zod` | `4.6.7` | `MIT` | Validasi skema query API & ekspor CSV |
| `class-variance-authority` | `0.7.1` | `Apache-2.0` | Varian komponen UI |
| `clsx` | `2.1.1` | `MIT` | Utilitas komposisi kelas CSS |
| `tailwind-merge` | `3.3.1` | `MIT` | Penggabungan utilitas gaya Tailwind |
| `@fontsource/plus-jakarta-sans` | `5.2.6` | `OFL-1.1` | Font sans-serif utama (berkas lisensi dibundel di `app/public/fonts/LICENSE-PlusJakartaSans-OFL.txt`) |
| `@fontsource/ibm-plex-mono` | `5.2.6` | `OFL-1.1` | Font monospace angka tabular (berkas lisensi dibundel di `app/public/fonts/LICENSE-IBMPlexMono-OFL.txt`) |

Pemeriksaan kerentanan dependensi produksi (`pnpm audit --prod`): `0` kerentanan diketahui saat build rilis.

---

## Bagian B — Provenans Data Geografis & Pembatasan Redistribusi

1. **Peta Dasar Regional Luring (`Protomaps / OpenStreetMap`, `app/public/basemap/teluk-pakedai.pmtiles`)**:
   - **Sumber**: Ekstrak regional sah `teluk-pakedai.pmtiles` (`1.285.942 B`, `355` ubin `z0–14`, SHA-256 `6dae3fd2d418443c759c9df713083179591aefad56676f0dd6e616e40582ee30`) dari build Protomaps `2026-12-07`, detail lengkap di `app/public/basemap/LICENSE-BASEMAP.md`.
   - **Lisensi Data**: **Open Database License (ODbL) v1.0** (`© OpenStreetMap contributors`), wajib mempertahankan atribusi serta ketentuan Share-Alike apabila arsip berbasis OSM didistribusikan lebih lanjut.
2. **Layanan Peta Dasar Daring Esri (Provisional & Dinonaktifkan pada RC2)**:
   - Integrasi arsitektural `World_Imagery`, `Light_Gray_Canvas`, `World_Topo_Map`, dan `Dark_Gray_Canvas` dipertahankan sebagai jalur opsional terkunci, namun **dinonaktifkan secara default pada RC2** hingga izin layanan spesifik dan autentikasi terkonfirmasi. Kepemilikan kunci API saja tidak memberikan hak redistribusi; `0` ubin Esri diunduh massal.
3. **Batas Desa & Jaringan Aset Produktif / Sungai (`BIG / RBI` & BPS Kecamatan Teluk Pakedai)**:
   - Sumber turunan Stage 6C2 (`lbs_big`, `tambak_rbi`, `perkebunan_rbi`, `permukiman_rbi`, batas desa Kuala Karang `61.12.08.2004` & Tanjung Bunga `61.12.08.2011`).
   - **Status**: **DIBLOKIR untuk redistribusi/publikasi publik** hingga izin resmi pemanfaatan & distribusi ulang BIG/RBI diperoleh.
4. **Produk Mangrove Global (`GMW v4 2023`, `GMW 2025`, `CGMD 2023`)**:
   - Dipakai dalam konteks penelitian akademis/kompetisi dalam bentuk agregasi statistik unit `150/300/600 m` dan indikator piksel bersama; raster mentah Stage 5 tidak dibundel.
5. **Citra Komposit Tahunan Sentinel-2 (`Stage 6B V2`) & Lembar Atlas (`Stage 6E.5`)**:
   - Komposit tahunan 2025/2026 terpotong batas area kajian (`776×1613` & `360×748` WebP) dan `11` lembar PNG atlas verifikasi (`1375×1175`) dari data Copernicus Sentinel-2 untuk audit visual & pelapisan latar offline.
6. **Proksi Ekonomi Historis (`BPS Kubu Raya 2023` & `Bapanas Kalimantan Barat Jan 2026`)**:
   - Parameter beku terkurasi (`Y = 2.894 kg GKG/ha`, `P = Rp7.831/kg GKG`); bukan umpan harga pasar *real-time*.
7. **Kliring Kompetisi (GEOSAC 2027)**:
   - Publikasi kode, situs publik, atau arsip data terbuka ditahan hingga persyaratan orisinalitas dan izin kompetisi GEOSAC 2027 terpenuhi.
