# Release Notes — `SMR-GEOSAC2027-v1.0.0-rc.2.1-local`

- **Tanggal Rilis**: 8 Desember 2026
- **Nama Rilis**: `SMR-GEOSAC2027-v1.0.0-rc.2.1-local` (mempertahankan RC2 `SMR-GEOSAC2027-v1.0.0-rc.2-local`, RC1 `SMR-GEOSAC2027-v1.0.0-rc.1-local`, dan `main` `2a4ad65` secara utuh)
- **Basis Branch**: `feat/ui-ux-v2` (UX.4 -> UX.7 Gate B RC2 -> RC2.1 Final User Acceptance)
- **Snapshot Data Aktif**: `research-snapshot-2026-11-27-r2` (`284` berkas tervalidasi SHA-256 + manifest)

## Ringkasan Pembaruan V2 pada RC2
1. **Pengalaman Spasial WebGIS V2 (`/peta`, UX.4 + UX.7)**:
   - Tata letak peta-penuh (*Coastal Glass*), rel kiri ringkas yang dapat dilipat, inspektor kanan *on-demand*, bilah perbandingan sinkron (`136 / 756` SMR vs CGMD, `148 / 756` GMW vs CGMD, *swipe* & berdampingan), serta *mobile snap sheet* aksesibel dengan tampilan ID unit utuh (`V-03`).
   - **Peta Dasar Luring Regional PMTiles (`teluk-pakedai.pmtiles`, `z0–14`)**: Aktif sebagai bawaan terkontrol pada RC2 (`Luring lokal`), melayani ubin vektor via HTTP Range lokal tanpa permintaan internet eksternal. Layanan ubin Esri daring dinonaktifkan sementara pada RC2 hingga izin layanan spesifik & autentikasi terkonfirmasi (`FC-2` & pengamanan rilis).
   - **Konsistensi Model-Skenario (`FC-1`)**: Spanduk skenario (`S118`, dll.) melaporkan perubahan unit khusus untuk model aktif sekaligus membandingkan SMR tanpa mencampuradukkan hasil model, dan ekspor CSV skenario menyertakan label kategori Bahasa Indonesia.
2. **Beranda Editorial & Rute Analitik V2 (`/`, `/ringkasan`, `/analisis`, `/ekonomi`, `/tentang`, UX.5 + V-01/V-02)**:
   - Navigasi terpadu di seluruh 7 rute (`V-01`), narasi pesisir 5 adegan di `/`, header Bahasa Indonesia alami bebas kode tahap mentah (`V-02`), kalkulator bruto bersyarat Stage 6G (`Rp204.453.140,92`, `k=0 -> null`), dan pemisahan tegas statistik unit vs luas.
3. **Ruang Investigasi Bukti 4-Citra & Tur Panduan V2 (`/verifikasi` & Guided Tour V2, UX.6 + V-04)**:
   - Pemisahan tegas `28` prioritas aset vs `44` audit visual vs `11` lembar atlas PNG asli, pemotongan CSS non-destruktif terverifikasi untuk seluruh `176` panel (`44 × 4` Sentinel-2 2025/2026 RGB & NIR-R-G) dengan lightbox zoom `1×–3×`, kontrol mobile `>=44px` (`V-04`), pemisahan median Stage 6E.5 vs mean Stage 6D, serta kontinuitas mode luring lintas rute.
4. **Pengamanan Rilis, CLS Seluler, & Dokumentasi**:
   - Rute prototipe UX.3 dinonaktifkan (`404`) pada build produksi RC2; pemeriksaan CLS beranda seluler (`390×844`) pada build produksi RC2 mencatat **`CLS = 0,0000`** (`0` permintaan eksternal); berkas lisensi basemap ODbL 1.0 & BSD-3-Clause (`LICENSE-BASEMAP.md`) serta kit demonstrasi mutakhir dibundel lengkap.

## Pembaruan Koreksi Penerimaan RC2.1 (P0–P2)
1. **P0 — Siklus Muat Unit & Stabilitas Transisi Peta**: Menghapus kilasan pesan galat palsu `"Gagal memuat detail unit / Rekam unit tidak ditemukan"` sebelum permintaan awal selesai (`EvidenceInspector` & `PetaWorkspace` melacak status `idle/loading/ready/not_found/error` + penjaga urutan respons), serta menjaga kanvas PMTiles tetap tampil mulus disertai indikator `"Memuat skenario ..."` selama pergantian skenario tanpa layar peta kosong (`useScenarioOverlay` & `SmrMapCanvas`).
2. **P0 — Integritas Kartografi Luring PMTiles**: Memisahkan filter tipe geometri pada sumber vektor `water` dalam `teluk-pakedai.pmtiles` (`Polygon` laut vs `LineString` sungai/saluran `bm-luring-waterways`), menghilangkan poligon biru palsu di daratan pilot tanpa mengubah geometri riset resmi; mendokumentasikan perbedaan garis pantai OSM vs BIG/RBI di `LICENSE-BASEMAP.md` dan `KNOWN_LIMITATIONS.md`.
3. **P1 — Konteks Geografis Luring di `/`, Terminologi Ramah Pengguna, & Ruang Verifikasi Padat**: Menghadirkan kanvas regional Protomaps/OSM PMTiles + Sentinel-2 2026 + batas AOI luring (`0` permintaan eksternal) di beranda `/`, mengganti istilah internal (`Belum diverifikasi secara independen`, `Petak analisis`, `Contoh lokasi`, `Lahan baku sawah`/`Tambak`/`Perkebunan`), merapikan panel pencarian/saringan `/verifikasi` agar panel bukti langsung terlihat di viewport awal desktop, serta menyederhanakan penampil 4 citra seluler dan judul lembar inspektor seluler.
4. **P2 — Selektor Peta Dasar**: Memfokuskan kartu utama `Luring lokal` dan mengelompokkan 4 opsi Esri daring yang belum diaktifkan ke dalam pengungkapan opsional yang dapat dibuka.

## Catatan Pengawasan & Blokir Publikasi
- Paket ini ditujukan **eksklusif untuk demonstrasi lokal / penjurian GEOSAC 2027** dan **TIDAK boleh dipublikasikan secara daring** sebelum izin redistribusi vektor BIG/RBI, izin penyedia peta terkait, dan kliring orisinalitas GEOSAC 2027 diterbitkan.
- Validasi lapangan serta otorisasi intervensi tetap **`HOLD`** (`792 / 792 NOT_AUTHORIZED`). Portabilitas fisik di perangkat Windows kedua berstatus **BELUM DIUJI (`UNTESTED`)**.
