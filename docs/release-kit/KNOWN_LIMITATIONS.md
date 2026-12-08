# Known Limitations & Scientific Boundaries

## 1. Batasan Ilmiah (Tidak Boleh Disembunyikan)
1. **Validasi Lapangan & Otorisasi Intervensi (`HOLD` / `NOT_AUTHORIZED`)**: Seluruh `792 / 792` unit `300 m` berstatus `NOT_AUTHORIZED`. Tidak ada uji akurasi lapangan independen (*precision*/*recall*/*F1* tidak dihitung), survei hidrologi, kepastian tenurial, atau uji kelayakan ekologi.
2. **Kategori Skrining ≠ Peta Bahaya / Keputusan Izin**: Kategori seperti `Tidak ada indikasi dalam skrining` (`324` unit) bukan sertifikasi keamanan ekologis ataupun izin perubahan penggunaan lahan.
3. **Dukungan Temporal Bersama GMW 2025**: Label `Model GMW 2023` dan `Model CGMD 2023` membandingkan sumber mangrove 2023 di atas masker bersama 2023, namun keduanya memakai gerbang keberadaan tingkat unit GMW 2025.
4. **Ketidaktersediaan Layer Stage 5 Mentah**: Raster mangrove 30 m mentah Stage 5 dan laju perubahan garis pantai tervalidasi Stage 5C tidak dibundel dan tidak tersedia (`UnavailableDataState` dipertahankan).
5. **Parameter `coverage` Inert & Makna Stabilitas**: Nilai `86,90%` (`637 / 733`) adalah konsistensi aturan ambang lintas 243 kombinasi (`coverage` 70/80/90% tidak mengubah unit karena unit cukup sudah ≥80%), bukan probabilitas statistik atau interval kepercayaan.
6. **MAUP & Pembatasan Skenario pada Skala**: Pengukuran skala `150 / 300 / 600 m` membuktikan dampak agregasi (*Modifiable Areal Unit Problem*); aplikasi menolak memilih skala mana yang "paling optimal". Skenario sensitivitas `S001–S243` hanya berlaku pada `scale=300` & `protocol=absolute`.
7. **Proksi Ekonomi Bersyarat Bukan Nilai Kerugian**: `Rp204.453.140,92` mengasumsikan nilai bruto setara penggilingan untuk LBS terpetakan BIG (`1 panen/tahun`); belum membuktikan sawah garapan aktif, pendapatan bersih (`net_income_idr = null`), NPV, BCR, ataupun kerugian terhindari (`avoided_loss = null`).

## 2. Batasan Teknis, Peta Dasar & Portabilitas
- **Portabilitas Lintas Perangkat Fisik: BELUM DIUJI (`UNTESTED`)**: Paket rilis telah terverifikasi pada direktori terisolasi di luar ruang kerja pengembangan pada komputer Windows host saat ini dengan pemblokiran DNS eksternal Chromium (`--host-resolver-rules`), namun **belum diuji di mesin Windows fisik kedua**. Pastikan perangkat target memiliki **Node.js >= 22.0.0** terpasang.
- **Peta Dasar Daring Esri Dinonaktifkan pada RC2**: Endpoint Esri daring (`World Imagery`, `Light Gray Canvas`, `World Topo`, `Dark Gray`) dinonaktifkan sementara pada rilis lokal terkontrol RC2 hingga izin layanan spesifik dan autentikasi dikonfirmasi (kepemilikan kunci API saja bukan bukti hak redistribusi; `0` ubin Esri diunduh massal). Peta menggunakan arsip lokal `teluk-pakedai.pmtiles` (`z0–14`, cakupan 100% wilayah kajian Teluk Pakedai).
- **Batasan Kecepatan Muat & Perenderan**: Pada build produksi RC2 luring lokal, CLS beranda seluler (`390×844`) terukur **`0,0000`** tanpa pergeseran font web lokal; pada simulasi jaringan lambat (`1,6 Mbps`), muat awal `/peta` tetap dibatasi ukuran aset spasial lokal sebelum masuk cache browser. Mode aksesibel **Daftar Tabel (`NoWebglFallback`)** otomatis aktif apabila WebGL tidak didukung.

## 3. Batasan Lisensi & Publikasi
Deploy publik dan redistribusi aset eksternal **DIBLOKIR** hingga diperoleh izin redistribusi layer `BIG/RBI` serta kliring orisinalitas dan publikasi GEOSAC 2027. Peta dasar luring lokal mematuhi lisensi `OpenStreetMap ODbL 1.0` dan `Protomaps BSD-3-Clause` (`app/public/basemap/LICENSE-BASEMAP.md`).
