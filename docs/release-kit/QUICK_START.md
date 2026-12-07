# Quick Start — Rilis Lokal Portabel SMR

Versi rilis: **`SMR-GEOSAC2027-v1.0.0-rc.1-local`** · Dataset aktif: **`research-snapshot-2026-11-27-r2`**

---

## 1. Prasyarat Minimum
- **Sistem Operasi**: Windows 10 / 11 (x64) dengan peramban modern (Google Chrome / Microsoft Edge dengan dukungan WebGL; jika WebGL nonaktif, mode **Daftar Tabel** tersedia otomatis).
- **Node.js**: Versi **`>= 22.0.0`** terpasang di `PATH` sistem (terverifikasi pada `v24.18.0`).
- **Offline Penuh**: Tidak memerlukan koneksi internet, Antigravity, Python `.venv`, Docker, ataupun proses kompilasi ulang saat memulai.

## 2. Menjalankan Aplikasi
1. Ekstrak atau salin folder rilis `SMR-GEOSAC2027-v1.0.0-rc.1-local` ke lokasi kerja lokal.
2. Klik dua kali **`START_SMR.bat`** (atau jalankan melalui Command Prompt / PowerShell: `.\START_SMR.bat`).
3. Skrip akan otomatis:
   - Memeriksa ketersediaan `node` versi `>= 22`.
   - Memilih port kosong pertama pada rentang `127.0.0.1:3000` s.d. `3020`.
   - Menyalakan server produksi Next.js terisolasi hanya pada loopback `127.0.0.1`.
   - Menunggu endpoint `/api/v1/manifest` merespons HTTP `200`, lalu membuka peramban ke alamat lokal yang ditampilkan.

## 3. Menghentikan Aplikasi
1. Klik dua kali **`STOP_SMR.bat`** (atau jalankan `.\STOP_SMR.bat`).
2. Skrip hanya menghentikan PID proses Node milik server SMR (`.smr-server.pid`) tanpa mengganggu aplikasi lain.

## 4. Rencana Cadangan Offline
Jika perangkat di lokasi demonstrasi tidak memiliki Node.js `>= 22` atau WebGL bermasalah, buka folder **`release-review/`** dan ikuti [BACKUP_DEMO_OFFLINE.md](../release-review/BACKUP_DEMO_OFFLINE.md) menggunakan rekaman video `phase7_1_demo_hardened.webm`, lembar kontak, dan tangkapan layar terverifikasi.
