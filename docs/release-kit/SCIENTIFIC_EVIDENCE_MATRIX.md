# Scientific Evidence Matrix — `research-snapshot-2026-11-27-r2`

Seluruh angka di bawah diverifikasi langsung terhadap `public/datasets/research-snapshot-2026-11-27-r2/summary.json` dan artefak turunan tervalidasi (`scripts/etl/test_golden.py`, `16/16` lulus).

## 1. Cakupan Pilot & Statistik Baseline (Stage 6D / 6E)
| Parameter | Nilai Terverifikasi | Catatan Metode |
| --- | --- | --- |
| Wilayah Kajian | Kuala Karang (`61.12.08.2004`) & Tanjung Bunga (`61.12.08.2011`), Kec. Teluk Pakedai, Kubu Raya | Dua desa pilot saja |
| Total Luas Wilayah (`EPSG:32749`) | `6.181,677464 ha` (`2.235,172501 ha` KK + `3.946,504962 ha` TB) | Luas planar unit terpotong |
| Jumlah Unit Lintas Skala | `150 m`: **`2.962`** · `300 m`: **`792`** · `600 m`: **`225`** | Mengubah zoom peta tidak mengubah grid |
| Cukup Data vs Belum Cukup (`300 m` Absolut) | Cukup: **`756`** (`6.172,248480 ha`) · Belum cukup: **`36`** (`9,428984 ha`) | Minimal 10 piksel 30 m & cakupan ≥80% |
| Distribusi 5 Kategori `SMR23` (`300 m`) | **`28`** Aset · **`144`** Habitat · **`260`** Lemah/Berbeda · **`36`** Belum Cukup · **`324`** Tanpa Indikasi | Total **`792`** unit |
| Pemisahan Prioritas Stage 6E | `P1`: `27` · `P1B`: `1` · `P3`: `144` · `P2 Konflik/Lemah`: `260` · `P2 Belum Cukup`: `36` · `P4`: `324` | `DEFER_VERIFY`: `468`; `NOT_SCREENED_SCOPE_PROXY`: `324` |
| Status Otorisasi Intervensi | **`792 / 792 unit: NOT_AUTHORIZED`** | Validasi ekologi/hidrologi/tenurial **HOLD** |

## 2. Perbandingan Antarmodel (Stage 6F.1 — Cukup Bersama `756` Unit)
| Pasangan / Kelompok | Jumlah Berbeda / Sepakat | Luas (`EPSG:32749`) | Persen dari `756` Unit |
| --- | --- | --- | --- |
| `GMW23` vs `CGMD23` | **`148`** unit berbeda | `1.256,516761 ha` | `19,58%` (`19,57672%`) |
| `GMW23` vs `SMR23` | **`172`** unit berbeda | `1.404,298259 ha` | `22,75%` (`22,751323%`) |
| `CGMD23` vs `SMR23` | **`136`** unit berbeda | `1.105,371888 ha` | `17,99%` (`17,989418%`) |
| Ketiga Model Sepakat (Cukup Bersama) | **`528`** unit sepakat (`228` berbeda) | — | Sepakat semua `792`: `564` unit |
| Gabungan *Asset Review* (`28` unit `SMR23`) | **`14`** keduanya · **`8`** CGMD saja · **`6`** GMW saja | — | Dukungan temporal bersama **GMW 2025** |

## 3. Sensitivitas Ambang & Ketahanan Multiskala (Stage 6F.2 & 6F.3)
- **Eksperimen 243 Skenario (`S001–S243`)**: `81` kombinasi efektif (`coverage` 70%/80%/90% inert pada data teramati); `972` baris ringkasan lintas 4 cakupan (`ALL`, `BASE_ADEQUATE 756`, `FIXED_ADEQUATE 733`, `SCENARIO_ADEQUATE`).
- **Stabilitas Parameter (`FIXED_ADEQUATE: 733` unit, `6.145,942836 ha`)**: **`637` unit (`86,903138%`)** invarians lintas 243 skenario (**`5.373,227432 ha` / `87,427228%`**); **`28 / 28`** unit aset baseline tetap invarians.
- **Skenario Uji Kunci**: `S121` = baseline (`0` berubah); `S118` (`agreement=60%`) = **`47` unit `SMR23` berubah** (`372,78 ha`), sementara `GMW23 = 0` dan `CGMD23 = 0` unit berubah karena parameter kesepakatan antarmodel hanya memengaruhi `SMR`.
- **Ketahanan Multiskala (`150 / 300 / 600 m`)**: Stabilitas luas absolut bersama = **`69,830321%`** (`4.278,911729 ha` stabil dari `6.127,584222 ha`); relatif bersama = **`69,641198%`** (`4.285,013207 ha` dari `6.152,986105 ha`).

## 4. Unit Demonstrasi Kanonis & Audit Visual (Stage 6E.5)
- **Unit Kanonis**: `TB_300_980_33197` (`Tanjung Bunga`, `9,0 ha` terpotong, Review **`R22`**, Atlas hal. **`6`**).
- **Kelas Model**: `GMW23 = ASSET_REVIEW`, `CGMD23 = WEAK_REVIEW`, `SMR23 = ASSET_REVIEW`, Prioritas = `P1_ASSET_DISAGREEMENT`.
- **Bukti Lapisan**: `mang_gmw23_ha = 0,09` (nominal), `mang_cgmd23_ha = 0,00`, `perkebunan_rbi_ha = 8,967285 ha`, `perkebunan_rbi_mang_conflict23_ha = 0,09`, `mangrove_valid30_px = 100 / 100`.
- **Perbedaan Definisi NDVI & Pemetaan 176 Panel Atlas**: Audit visual Stage 6E.5 memakai **median** komposit (`0,820323 -> 0,553324`, selisih `-0,267000`); Stage 6D memakai **rata-rata** tingkat unit (`ndvi_mean26 = 0,568341`, `ndvi_delta_mean = -0,152810`). Seluruh `44` catatan `R01–R44` pada `11` lembar PNG (`1375×1175`) lolos verifikasi programatik `176 / 176` panel potong non-destruktif (2025 RGB, 2026 RGB, 2025 NIR-R-G, 2026 NIR-R-G).

## 5. Konteks Ekonomi Bersyarat (Stage 6G)
- **LBS Terpetakan (`BIG`)**: `231,218842 ha` total (`100%` di Tanjung Bunga; Kuala Karang = `0 ha` -> **`null`**).
- **LBS Unit Prioritas Aset (`300 m`)**: `9,021485 ha` pada `6` dari `28` unit aset (`150 m`: `1,973171 ha`; `600 m`: `63,107773 ha`; inflasi sel `~31,98×`).
- **Rumus Terkunci (`A * f * 2894 * 7831 * 1`)**: Nilai bruto setara penggilingan pada `300 m` aset (`f=100%`) = **`Rp204.453.140,92`** (`f=50%`: `Rp102.226.570,46`); untuk keseluruhan LBS terpetakan (`231,22 ha`), rentang bruto `25%–100%` bernilai `Rp1,31 miliar` s.d. **`Rp5,24 miliar`** (`50%`: `Rp2,62 miliar`).
- **Status Hold**: `net_income_idr`, `local_npv`, `BCR`, `avoided_loss`, dan break-even saat `k = 0` sengaja dipertahankan **`null`** (`HOLD`).
