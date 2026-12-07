# Technical Architecture — SMR Portable Local Release

## 1. Gambaran Sistem Offline-First
Aplikasi SMR (`smr-geosac-web`) adalah aplikasi **Next.js 15.5.29 (React 19.3.1)** terisolasi yang melayani antarmuka WebGIS (`MapLibre GL JS 6.20.0`), analitik interaktif, aset statis lokal, dan API *read-only* sepenuhnya dari sistem berkas terversi di `public/datasets/research-snapshot-2026-11-27-r2/` tanpa basis data eksternal, otentikasi pengguna, pelacak, ataupun panggilan API pihak ketiga. (Catatan distribusi Windows: bundel menggunakan `.next/` produksi + salinan langsung dependensi produksi `node_modules` tanpa *symlink* agar portabel tanpa hak pengembang *Windows symlink* yang dibutuhkan `next standalone` pada pnpm.)

## 2. Permukaan Rute & API Read-Only
- **7 Rute UI Bahasa Indonesia**: `/` (Beranda scrollytelling + parallax), `/peta` (WebGIS MapLibre + komparasi model/citra + inspektor bukti + tur panduan + fallback non-WebGL), `/ringkasan`, `/analisis` (Perbandingan Model Stage 6F.1, Sensitivitas 243 Skenario Stage 6F.2, Ketahanan Multiskala & MAUP Stage 6F.3), `/verifikasi` (Register `28` & `44` + Atlas visual 11 halaman), `/ekonomi` (Stage 6G bersyarat), dan `/tentang` (Metodologi & Matriks 9 Batas Tafsir Ilmiah).
- **8 Endpoint Read-Only (`/api/v1/*`)**:
  - `GET /api/v1/manifest`, `/api/v1/summary`, `/api/v1/units?scale=&protocol=&...`, `/api/v1/unit/[id]`, `/api/v1/scenarios`, `/api/v1/scenarios/[id]?scope=&summary_only=`, `/api/v1/economy`, `/api/v1/verification`, `/api/v1/export` (ekspor CSV tersanitasi).
  - Rute statis `GET /vendor/maplibre-gl-worker.mjs` di-prerender lokal agar WebWorker MapLibre tidak bergantung pada CDN.

## 3. Struktur Paket Rilis Portabel (`SMR-GEOSAC2027-v1.0.0-rc.1-local`)
```text
SMR-GEOSAC2027-v1.0.0-rc.1-local/
├── START_SMR.bat              # Peluncur Windows lokal (127.0.0.1, cek Node >=22 & port)
├── STOP_SMR.bat               # Penghenti aman PID server SMR
├── README.md                  # Panduan operator rilis
├── RELEASE_MANIFEST.json      # Metadata versi, git SHA, inventaris & blokir publik
├── CHECKSUMS.sha256           # Digest SHA-256 seluruh berkas rilis
├── app/                       # Build .next produksi + dependensi produksi terisolasi (0 symlink)
│   ├── next.config.mjs
│   ├── package.json
│   ├── node_modules/          # 97 paket runtime produksi (tanpa devDependencies)
│   ├── .next/
│   └── public/
│       ├── brand/Logo_SMR.png
│       ├── fonts/             # 6 WOFF2 lokal + 2 berkas lisensi OFL-1.1
│       ├── imagery/s2_2026_rgb_mobile.webp
│       └── datasets/
│           ├── dataset_manifest.json
│           └── research-snapshot-2026-11-27-r2/   # 285 berkas snapshot aktif
├── docs/                      # 8 dokumen kit demonstrasi Phase 8B
└── release-review/            # Contact sheet, video webm, tangkapan layar, & backup runbook
```

## 4. Pengendalian Keamanan & Ketiadaan Ketergantungan Eksternal
- **Isolasi Berkas**: Rilis tidak menyertakan `data/research/`, arsip snapshot lama `research-snapshot-2026-11-27/`, `.venv/`, `.env*`, kode sumber `src/`/`tests/`, atau pustaka dev (`playwright`, `vitest`, `eslint`). Seluruh `node_modules` runtime disalin nyata (`0` *symlink*/*junction* menuju folder pengembangan).
- **Pengamanan API**: Penjagaan *path traversal* di `repository.ts` (`resolveSafeDatasetPath`), validasi skema Zod (`400 INVALID_PARAMETERS`, `404 NOT_FOUND`, `503 DATASET_UNAVAILABLE`), dan pengamanan injeksi formula CSV (`=`, `+`, `-CMD()`, `@`) sambil menjaga angka negatif valid.
