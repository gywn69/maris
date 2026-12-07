# Third-Party Notices & Data Provenance

> **Peringatan Penting**: Lisensi perangkat lunak sumber terbuka di Bagian A **HANYA berlaku untuk kode pustaka aplikasi web dan font**. Lisensi perangkat lunak **TIDAK memberikan hak hukum untuk meredistribusikan dataset penelitian, peta vektor BIG/RBI, maupun produk eksternal lain** di Bagian B.

---

## Bagian A — Pustaka Perangkat Lunak & Font (Runtime Produksi Terpasang)

| Paket | Versi Terpasang | Lisensi SPDX | Peran dalam Rilis |
| --- | --- | --- | --- |
| `next` | `15.5.29` | `MIT` | Framework server & SSR/API standalone |
| `react` & `react-dom` | `19.3.1` | `MIT` | Runtime antarmuka reaktif |
| `maplibre-gl` | `6.20.0` | `BSD-3-Clause` | Mesin peta WebGL + WebWorker lokal |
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

## Bagian B — Provenans Data Penelitian & Pembatasan Redistribusi

1. **Batas Desa & Jaringan Aset Produktif / Sungai (`BIG / RBI` & BPS Kecamatan Teluk Pakedai)**:
   - Sumber turunan Stage 6C2 (`lbs_big`, `tambak_rbi`, `perkebunan_rbi`, `permukiman_rbi`, batas desa Kuala Karang `61.12.08.2004` & Tanjung Bunga `61.12.08.2011`).
   - **Status**: **DIBLOKIR untuk redistribusi/publikasi publik** hingga izin resmi pemanfaatan & distribusi ulang BIG/RBI diperoleh.
2. **Produk Mangrove Global (`GMW v4 2023`, `GMW 2025`, `CGMD 2023`)**:
   - Dipakai dalam konteks penelitian akademis/kompetisi (CC BY 4.0 / ketentuan pembuat dataset masing-masing) dalam bentuk agregasi statistik unit `150/300/600 m` dan indikator piksel bersama; raster mentah Stage 5 tidak dibundel.
3. **Citra Komposit Tahunan Sentinel-2 (`Stage 6B V2`)**:
   - Komposit tahunan 2025/2026 terpotong batas area kajian (`776×1613` asli dalam snapshot & `360×748` turunan seluler) dari data Copernicus Sentinel-2 untuk keperluan audit visual & pelapisan latar offline.
4. **Proksi Ekonomi Historis (`BPS Kubu Raya 2023` & `Bapanas Kalimantan Barat Jan 2026`)**:
   - Parameter beku terkurasi (`Y = 2.894 kg GKG/ha`, `P = Rp7.831/kg GKG`); bukan umpan harga pasar *real-time*.
5. **Kliring Kompetisi (GEOSAC 2027)**:
   - Publikasi kode, situs publik, atau arsip data terbuka ditahan hingga persyaratan orisinalitas dan izin kompetisi GEOSAC 2027 terpenuhi.
