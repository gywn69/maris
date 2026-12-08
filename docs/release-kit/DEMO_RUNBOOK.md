# Demo Runbook — SMR Teluk Pakedai (`SMR-GEOSAC2027-v1.0.0-rc.2.1-local`)

> **Catatan Format Waktu**: Alur **60 detik**, **3 menit**, dan **5 menit** di bawah adalah format modul fleksibel untuk sesi demonstrasi juri/pemangku kepentingan, **bukan batas waktu resmi lomba GEOSAC 2027**. Seluruh data berasal dari paket aktif `research-snapshot-2026-11-27-r2` yang berjalan offline penuh di `127.0.0.1` menggunakan peta dasar lokal **Protomaps/OSM PMTiles** (`Luring lokal`).

---

## Alur Naratif Inti (A -> F)

- **A. Permasalahan**: Produk data geospasial berbeda menghasilkan prioritas skrining berbeda untuk lokasi yang sama. Pada `756` unit cukup-data bersama, **GMW23 vs CGMD23 berbeda pada `148 / 756` unit (`19,58%`)**.
- **B. Solusi SMR**: *Spatial Mangrove Reconciliation (SMR)* menggabungkan bukti keberadaan mangrove 2023–2025, ketidakpastian antarsumber, serta tumpang tindih aset produktif terpetakan (BIG/RBI) secara transparan tanpa mengklaim validasi lapangan.
- **C. Bukti Kunci Terverifikasi**:
  - `792` unit spasial baseline `300 m` (`6.181,68 ha`: `291` Kuala Karang + `501` Tanjung Bunga).
  - `148 / 756` unit berbeda antara GMW23 dan CGMD23 (`172` GMW23 vs SMR23; `136` CGMD23 vs SMR23; `528` sepakat 3 model).
  - `28` unit *Perlu pemeriksaan aset* (`27` ketidaksepakatan + `1` konsensus).
  - `243` kombinasi sensitivitas Stage 6F.2 (`81` efektif): **`86,90%`** stabilitas parameter berbasis unit (`637 / 733` unit tetap) dan `87,43%` berbasis luas (`5.373,23 ha`).
  - **`69,83%`** stabilitas luas lintas skala absolut (`150 / 300 / 600 m` pada `6.127,58 ha` cukup bersama).
- **D. Alur Praktis**: Pilih unit prioritas `TB_300_980_33197`, periksa alasan & audit visual `R22` (Atlas hal. 6) melalui panel 4 citra non-destruktif di `/verifikasi`, bandingkan GMW23 vs CGMD23 vs SMR23 di `/peta`, uji sensitivitas `S118`, dan tinjau sensitivitas skala.
- **E. Konteks Ekonomi (`/ekonomi`)**: Tunjukkan estimasi **nilai bruto bersyarat setara penggilingan** untuk Lahan Baku Sawah (LBS) terpetakan (`231,22 ha` total; `9,021485 ha` pada unit aset `300 m` -> `Rp204.453.140,92` pada `100%`) dan titik impas `k=0 -> tidak terdefinisi (null)` **tanpa mengklaim kerugian nyata atau manfaat ekonomi**.
- **F. Integritas Ilmiah**: Validasi ekologi, hidrologi, tenurial, dan NPV tetap berstatus **`HOLD`**; seluruh **`792 / 792` unit berstatus `NOT_AUTHORIZED`**.

---

## Modul 1 — Demo Kilat **60 Detik** (Inti Masalah & Keputusan)

1. **Mulai di `/`** (`http://127.0.0.1:3000/`):
   - Tunjukkan narasi pesisir & indikator `Validasi Independen: HOLD`, angka `2 desa · 6.181,68 ha · 792 unit`, lalu klik **Jelajahi peta** -> `/peta`.
2. **Peta Interaktif & Inspeksi Lokasi Prioritas** (`http://127.0.0.1:3000/peta?scale=300&unit=TB_300_980_33197`):
   - Tunjukkan peta dasar offline regional **PMTiles (`Luring lokal`)**, panel kiri yang ringkas, dan inspektor kanan yang terbuka saat unit `TB_300_980_33197` (`Desa Tanjung Bunga`) dipilih.
   - Sorot bahwa unit diprioritaskan **P1**: `GMW 2023` (`Periksa aset`) dan `CGMD 2023` (`Bukti lemah / berbeda`) tidak sepakat di atas poligon perkebunan RBI (`8,97 ha`), dengan status **`Belum Diizinkan (NOT_AUTHORIZED)`**.
3. **Buktikan Konteks vs Klaim** (`http://127.0.0.1:3000/analisis`):
   - Sorot angka **`148 / 756`** (GMW23 vs CGMD23 berbeda) dan **`86,90%`** stabilitas parameter -> kesepakatan model bukan bukti akurasi lapangan.

---

## Modul 2 — Demo Standar **3 Menit** (Alur Skrining hingga Verifikasi)

1. **`/` -> Panduan Interaktif 5 Langkah (`/peta?tour=1`)**: Klik `Panduan` di bilah atas `/peta` untuk menelusuri alur bebas-jargon dari lapisan peta, legenda, pemilihan `TB_300_980_33197`, alasan prioritas, hingga data teknis (pembatalan otomatis memulihkan state peta sebelumnya).
2. **Peta & Perbandingan Model (`/peta`)**:
   - Buka `http://127.0.0.1:3000/peta?scale=300&compare=1&unit=TB_300_980_33197`.
   - Geser pemisah **Model CGMD 2023 vs SMR (Gabungan Bukti)** (atau aktifkan **Sorot beda**) untuk menunjukkan perbedaan `136 / 756` unit.
3. **Sensitivitas & Multi-Skala (`/analisis`)**:
   - Buka tab **Sensitivitas 243 Skenario** (`http://127.0.0.1:3000/analisis?tab=sensitivitas`): pilih kesepakatan `60%` (`S118`) -> `47 unit` SMR berubah -> klik **Buka S118 di Peta** -> amati spanduk `S118` menampilkan hitungan per-model akurat (`47` unit di SMR vs `0` di GMW23/CGMD23) serta label `Konteks Baseline (S121)` di inspektor.
   - Buka tab **Ketahanan Multiskala & MAUP** (`http://127.0.0.1:3000/analisis?tab=multiskala`): tunjukkan `69,83%` stabilitas absolut vs efek agregasi sel `150 / 300 / 600 m`.
4. **Ruang Investigasi Bukti 4-Citra (`/verifikasi`)**:
   - Buka `/verifikasi` atau klik **Buka di Verifikasi** dari inspektor `/peta`.
   - Tunjukkan pemisahan antrean `28` (baseline aset) vs `44` (komposit visual Stage 6E.5) vs `11` lembar atlas, pilih `TB_300_980_33197` (`R22`), jelajahi **Perbandingan 4 Citra Sentinel-2 (2025/2026 RGB & NIR-R-G)** dengan zoom `1×–3×`, dan buka **Lembar Atlas Penuh (`atlas_06.png`)**.

---

## Modul 3 — Demo Lengkap **5 Menit** (End-to-End Ilmiah & Ekonomi Bersyarat)

Jalankan **Modul 2 (Langkah 1–4)** lalu lanjutkan dengan:
5. **Ringkasan Eksekutif & Penolakan Klaim Aman Palsu**:
   - Buka `http://127.0.0.1:3000/ringkasan`: tunjukkan pemisahan **statistika jumlah unit** vs **statistika luas EPSG:32749** (`36` unit insufisien = `4,55%` unit, namun `9,43 ha` / `0,15%` luas) serta peringatan `Tidak ada indikasi bukan berarti aman`.
6. **Konteks Ekonomi Bersyarat** (`http://127.0.0.1:3000/ekonomi`):
   - Tunjukkan `231,22 ha` LBS terpetakan (hanya Tanjung Bunga), toggle fraksi aktif `25% / 50% / 100%` (`Rp102.226.570,46` pada `50%`), kondisi `null` untuk Kuala Karang (bukan `Rp0`), serta `k=0 -> tidak terdefinisi (null)` dan 4 metrik `HOLD` (`net_income_idr`, `local_npv`, `BCR`, `avoided_loss`).
7. **Ekspor CSV & Batas Ilmiah**:
   - Unduh CSV terfilter di `/peta`, `/ekonomi`, atau `/verifikasi`, lalu tutup di `/tentang` dengan menyorot **Matriks 9 Batas Tafsir Ilmiah SMR** dan ketiadaan layer mentah Stage 5.
