# Technical Architecture — SMR Portable Local Release (`SMR-GEOSAC2027-v1.0.0-rc.2.1-local`)

## 1. Gambaran Sistem Offline-First
Aplikasi SMR (`smr-geosac-web`) adalah aplikasi **Next.js 15.5.29 (React 19.3.1)** terisolasi yang melayani antarmuka UI/UX V2 WebGIS (`MapLibre GL JS 6.20.0` + `pmtiles 4.5.0`), analitik interaktif, aset statis lokal, peta dasar vektor lokal `teluk-pakedai.pmtiles` (`z0–14`), dan API *read-only* sepenuhnya dari sistem berkas terversi di `public/datasets/research-snapshot-2026-11-27-r2/` tanpa basis data eksternal, otentikasi pengguna, pelacak, ataupun panggilan API eksternal pada rilis lokal terkontrol RC2.

## 2. Permukaan Rute, Pengamanan Rilis, & API Read-Only
- **7 Rute UI Bahasa Indonesia**: `/` (Beranda scrollytelling 5-adegan + hero Sentinel-2 lokal offline), `/ringkasan`, `/peta` (WebGIS V2 peta-penuh + rel kiri ringkas + inspektor kanan sesuai permintaan + perbandingan model/temporal + tur panduan 5 langkah + fallback non-WebGL), `/analisis` (Perbandingan Model Stage 6F.1, Sensitivitas 243 Skenario Stage 6F.2, Ketahanan Multiskala & MAUP Stage 6F.3), `/ekonomi` (Stage 6G bersyarat), `/verifikasi` (Ruang investigasi `28` & `44` + pemotong 4-citra non-destruktif `176` panel + Atlas visual `11` halaman), dan `/tentang` (Metodologi & Matriks 9 Batas Tafsir Ilmiah).
- **Kunci Pengamanan RC2 (`NEXT_PUBLIC_SMR_*`)**: Build RC2 mengaktifkan `NEXT_PUBLIC_SMR_OFFLINE_DEFAULT=1`, `NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS=1`, dan `NEXT_PUBLIC_SMR_DISABLE_PROTOTYPES=1`, sehingga endpoint ubin Esri daring dinonaktifkan sementara (`"Luring lokal"` aktif penuh), rute prototipe `/ux-v2-prototype/*` mengembalikan `404`, dan arsip `teluk-pakedai.pmtiles` dilayani langsung dari `public/basemap/` melalui protokol HTTP Range (`206 Partial Content` / `200`).
- **8 Endpoint Read-Only (`/api/v1/*`) + Worker Lokal**:
  - `GET /api/v1/manifest`, `/api/v1/summary`, `/api/v1/units?scale=&protocol=&...`, `/api/v1/unit/[id]`, `/api/v1/scenarios`, `/api/v1/scenarios/[id]?scope=&summary_only=`, `/api/v1/economy`, `/api/v1/verification`, `/api/v1/export` (ekspor CSV tersanitasi).
  - Rute statis `GET /vendor/maplibre-gl-worker.mjs` di-prerender lokal agar WebWorker MapLibre tidak bergantung pada CDN.

## 3. Struktur Paket Rilis Portabel (`SMR-GEOSAC2027-v1.0.0-rc.2.1-local`)
```text
SMR-GEOSAC2027-v1.0.0-rc.2.1-local/
├── START_SMR.bat              # Peluncur Windows lokal (127.0.0.1, cek Node >=22 & port)
├── STOP_SMR.bat               # Penghenti aman PID server SMR
├── README.md                  # Panduan operator rilis
├── RELEASE_MANIFEST.json      # Metadata versi, git SHA, inventaris, status PMTiles & blokir publik
├── CHECKSUMS.sha256           # Digest SHA-256 seluruh berkas rilis
├── app/                       # Build .next produksi + dependensi produksi terisolasi (0 symlink)
│   ├── next.config.mjs
│   ├── package.json
│   ├── node_modules/          # Paket runtime produksi termasuk pmtiles (tanpa devDependencies)
│   ├── .next/
│   └── public/
│       ├── basemap/           # teluk-pakedai.pmtiles (z0-14), manifest.json, LICENSE-BASEMAP.md
│       ├── brand/Logo_SMR.png
│       ├── fonts/             # 6 WOFF2 lokal + 2 berkas lisensi OFL-1.1
│       ├── imagery/s2_2026_rgb_mobile.webp
│       └── datasets/
│           ├── dataset_manifest.json
│           └── research-snapshot-2026-11-27-r2/   # 285 berkas snapshot aktif
├── docs/                      # 8 dokumen kit demonstrasi mutakhir V2
└── release-review/            # Contact sheet RC2.1, video walkthrough webm, tangkapan layar, & backup runbook
```

## 4. Pengendalian Keamanan & Ketiadaan Ketergantungan Eksternal
- **Isolasi Berkas**: Rilis tidak menyertakan `data/research/`, arsip snapshot lama `research-snapshot-2026-11-27/`, `.venv/`, `.env*`, kode sumber `src/`/`tests/`, atau pustaka dev (`playwright`, `vitest`, `eslint`). Seluruh `node_modules` runtime disalin nyata (`0` *symlink*/*junction* menuju folder pengembangan).
- **Pengamanan API**: Penjagaan *path traversal* di `repository.ts` (`resolveSafeDatasetPath`), validasi skema Zod (`400 INVALID_PARAMETERS`, `404 NOT_FOUND`, `503 DATASET_UNAVAILABLE`), dan pengamanan injeksi formula CSV (`=`, `+`, `-CMD()`, `@`) sambil menjaga angka negatif valid.
