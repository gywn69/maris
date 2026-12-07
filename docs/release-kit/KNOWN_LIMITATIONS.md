# Known Limitations & Scientific Boundaries

## 1. Batasan Ilmiah (Tidak Boleh Disembunyikan)
1. **Validasi Lapangan & Otorisasi Intervensi (`HOLD` / `NOT_AUTHORIZED`)**: Seluruh `792 / 792` unit `300 m` berstatus `NOT_AUTHORIZED`. Tidak ada uji akurasi lapangan independen (*precision*/*recall*/*F1* tidak dihitung), survei hidrologi, kepastian tenurial, atau uji kelayakan ekologi.
2. **Kategori Skrining ≠ Peta Bahaya / Keputusan Izin**: Kategori seperti `Tidak ada indikasi dalam skrining` (`324` unit) bukan sertifikasi keamanan ekologis ataupun izin perubahan penggunaan lahan.
3. **Dukungan Temporal Bersama GMW 2025**: Label `Model GMW 2023` dan `Model CGMD 2023` membandingkan sumber mangrove 2023 di atas masker bersama 2023, namun keduanya memakai gerbang keberadaan tingkat unit GMW 2025.
4. **Ketidaktersediaan Layer Stage 5 Mentah**: Raster mangrove 30 m mentah Stage 5 dan laju perubahan garis pantai tervalidasi Stage 5C tidak dibundel dan tidak tersedia (`UnavailableDataState` dipertahankan).
5. **Parameter `coverage` Inert & Makna Stabilitas**: Nilai `86,90%` (`637 / 733`) adalah konsistensi aturan ambang lintas 243 kombinasi (`coverage` 70/80/90% tidak mengubah unit karena unit cukup sudah ≥80%), bukan probabilitas statistik atau interval kepercayaan.
6. **MAUP & Pembatasan Skenario pada Skala**: Pengukuran skala `150 / 300 / 600 m` membuktikan dampak agregasi (*Modifiable Areal Unit Problem*); aplikasi menolak memilih skala mana yang "paling optimal". Skenario sensitivitas `S001–S243` hanya berlaku pada `scale=300` & `protocol=absolute`.
7. **Proksi Ekonomi Bersyarat Bukan Nilai Kerugian**: `Rp204.453.140,92` mengasumsikan nilai bruto setara penggilingan untuk LBS terpetakan BIG (`1 panen/tahun`); belum membuktikan sawah garapan aktif, pendapatan bersih (`net_income_idr = null`), NPV, BCR, ataupun kerugian terhindari (`avoided_loss = null`).

## 2. Batasan Teknis & Kinerja Terukur (Nonkritis)
- **Portabilitas Lintas Perangkat Fisik: BELUM DIUJI (`UNTESTED`)**: Paket rilis telah terverifikasi bersih pada direktori terisolasi di luar ruang kerja pengembangan pada komputer Windows host saat ini dengan pemblokiran DNS eksternal Chromium (`--host-resolver-rules`), namun **belum diuji di mesin Windows fisik kedua**. Pastikan perangkat target memiliki **Node.js >= 22.0.0** terpasang.
- **CLS Beranda Seluler 4G (`0,2714` cold / `0,3634` warm)**: Pada viewport sempit `390×844`, pembungkus teks judul utama `34 px` saat aktivasi webfont memicu pergeseran tata letak lokal (`> 0,1`), sementara seluruh **7 rute desktop mencatat `CLS <= 0,0025`** (`0,0000` pada `/ekonomi` dan `/`).
- **Waktu Muat Awal `/peta` pada 4G Terbatas (`7854 ms` siap-tampak / `13931 ms` idle)**: Pada tautan `1,6 Mbps`, pengunduhan awal muatan jaringan `2020,1 KB` (MapLibre JS + `units_300m_absolute.geojson` unsimplified + komposit Sentinel-2) dibatasi kecepatan transfer fisik; muat ulang dengan cache (*warm*) turun ke **`1258 ms`**.
- **Frame Scroll Headless**: Pada rendering perangkat lunak *SwiftShader* tanpa GPU fisik, scroll cepat halaman beranda mencatat rata-rata `29,4 ms/frame` (`34,0 fps`).

## 3. Batasan Lisensi & Publikasi
Deploy publik dan redistribusi aset eksternal **DIBLOKIR** hingga diperoleh izin redistribusi layer `BIG/RBI` serta kliring orisinalitas dan publikasi GEOSAC 2027.
