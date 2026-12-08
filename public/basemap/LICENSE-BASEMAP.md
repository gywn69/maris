# Lisensi Peta Dasar Lokal & Provenans Geografis (`public/basemap/`)

> **Pemisahan Tegas Lisensi**: Lisensi **perangkat lunak** (`BSD-3-Clause` untuk `pmtiles` dan `maplibre-gl`) terpisah secara hukum dari lisensi **data geografis** (`OpenStreetMap ODbL 1.0`). Tidak satu pun lisensi di sini memberikan hak redistribusi publik atas data vektor BIG/RBI atau layanan ubin daring Esri.

## 1. Provenans Arsip PMTiles Regional
- **Berkas**: `teluk-pakedai.pmtiles`
- **Sumber**: Ekstrak regional sah dari `https://build.protomaps.com/20261207.pmtiles` (build `2026-12-07`)
- **Cakupan Zoom & Geografis**: Zoom `0–14` (`355` entri ubin, `311` konten ubin unik, `1.285.942 B`), mencakup 100% poligon wilayah kajian Desa Kuala Karang dan Desa Tanjung Bunga (`[109.0981, -0.4906, 109.1680, -0.3450]`) di dalam `bbox_high_zoom_10_13` dan `bbox_zoom_14`
- **SHA-256**: `6dae3fd2d418443c759c9df713083179591aefad56676f0dd6e616e40582ee30`

## 2. Lisensi Data Geografis (OpenStreetMap ODbL 1.0)
- **Atribusi Wajib**: `© OpenStreetMap contributors · Protomaps`
- **Lisensi**: Open Database License (ODbL) v1.0 (`https://opendatacommons.org/licenses/odbl/1-0/`)
- **Kewajiban Redistribusi Data**:
  1. Pertahankan atribusi `© OpenStreetMap contributors` di antarmuka peta dan dokumen rilis.
  2. Jika arsip peta vektor turunan berbasis OSM didistribusikan kembali di luar rilis lokal ini, salinan terbuka data/aturan turunan tunduk pada ketentuan Share-Alike ODbL 1.0 serta dokumentasi perubahan skema.
  3. Rilis lokal `SMR-GEOSAC2027-v1.0.0-rc.2-local` menyertakan salinan manifes asal-usul (`manifest.json`) dan catatan ODbL ini secara lengkap.

## 3. Lisensi Perangkat Lunak Pembaca & Rendering (Bukan Lisensi Data)
- **`pmtiles` (`4.5.0`)**: `BSD-3-Clause` — pustaka pembaca HTTP Range request PMTiles.
- **`maplibre-gl` (`6.20.0`)**: `BSD-3-Clause` — mesin render peta WebGL/WebWorker lokal.

## 4. Perbedaan Sumber Geografis & Pembatasan Layanan Daring / Data Pemerintah
- **Konfigurasi Kartografi Sungai vs Garis Pantai (`OSM` vs `BIG/RBI`)**: Lapisan `water` pada arsip Protomaps/OSM memuat poligon perairan (laut/estuari) sekaligus *LineString* alur sungai pedalaman. Lapisan isian air (`bm-luring-water`) dibatasi ketat pada poligon (`["==", ["geometry-type"], "Polygon"]`) dan alur sungai digambar sebagai garis (`bm-luring-waterways`), sehingga tidak menimbulkan poligon warna air palsu di daratan. Perbedaan minor garis pantai pasang surut antara poligon air OSM dan batas desa otoritatif `BIG/RBI` (`EPSG:32749`) merupakan perbedaan sumber yang asli; geometri penelitian tidak pernah diubah agar cocok dengan peta dasar.
- **Esri Online Basemaps**: Dinonaktifkan secara default pada rilis lokal terkontrol RC2.1 (`NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS=1`) hingga izin layanan spesifik dan autentikasi terkonfirmasi. Kepemilikan kunci API saja **bukan** bukti hak redistribusi. Tidak pernah ada pengunduhan massal ubin Esri.
- **Batas Desa & Aset Produktif BIG/RBI**: Tunduk pada pembatasan hak distribusi instansi terkait; publikasi daring tetap **HOLD**.
