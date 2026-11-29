# SMR | Antigravity handoff — 27 November 2026
**Mulai di sini.** Ini paket kerja, bukan aplikasi selesai. Semua data yang tersedia pada sesi ini dibundel, kecuali ZIP raster 6B asli (unduhan terpisah). Jangan memulai coding sebelum membaca `AGENTS.md`, `BRIEF.md`, `docs/STATUS.md` dan `docs/DATA.md` bagian yang relevan.

1. Ekstrak ZIP ini ke satu folder workspace baru. Buka folder tersebut di Antigravity, bukan folder induknya. Jika sudah memiliki repo aplikasi, lakukan inventaris dan merge secara selektif; jangan menimpa kode yang berjalan.
2. Unduh arsip raster 6B terpisah dan ekstrak ke `data/research/SMR6B/` (boleh ada satu subfolder asli; ETL harus menemukan basename secara unik). Jangan mengekstrak/menimpa data analisis hasil penelitian lain tanpa pemeriksaan hash.
3. Gunakan `START_PROMPT.md` sebagai prompt pertama. Periksa rencana fase 0 dan keputusan arsitektur. Kerjakan satu fase per task, bukan semua modul dalam satu jawaban.
4. Gunakan `.agents/skills/` sebagai panduan sesuai tugas. Aturan asli lengkap dipertahankan di `research/original-rules/`; jangan inject semuanya ke setiap turn. Jika UI meminta konteks, gunakan referensi file yang kecil dan spesifik.
5. Review Figma [file SMR](https://www.figma.com/design/cVP6UrmEG8LsZ8gPiQPybh). V3/V4 native; V5 HTML hanya referensi; V6 bahasa Indonesia tanpa footer, landing dan tour adalah desain import SVG/PNG, belum native terverifikasi. Plus Jakarta Sans adalah target; logo PNG final tersedia. Jangan jadikan HTML preview sebagai basis kode produksi.
6. Jalankan `python tools/verify_package.py` dari root untuk memeriksa integritas input bundel. Buat git repo privat jika belum ada; cek kebijakan orisinalitas dan izin data sebelum deployment publik.

## Isi
- `BRIEF.md` spesifikasi produk dan fase; `AGENTS.md` aturan inti pendek; `START_PROMPT.md` prompt awal siap copy.
- `docs/` kontrak data, UI/UX, stack, acceptance, status, context economy. `research/` aturan asli dan master pra-6E, bukan status terkini.
- `data/research/` 6C2/6C3/6D/6E/6E5/6F1/6F2/6F3/6G + CSV 6B. `data/source-archives/` arsip 6C2/6C3/6D untuk skrip historis. `data/manifest.json` hash dan skema ringkas.
- `design/` logo, V5, lima scene landing, tujuh scene tour, SVG dan PNG serta dokumentasi impor/motion.
- `.agents/skills/` skill lokal (bukan plugin eksternal), `tools/` pemeriksaan bundel, `repomix.config.json` konfigurasi context minimal opsional.

## Missing / HOLD
Raster 6B penuh adalah unduhan kedua; tidak ada raster GMW/CGMD mentah 30 m Stage 5, data garis air tervalidasi, atau seluruh bahan historis sebelum 6C.2 dalam paket. Gunakan hasil unit yang tersedia, bukan menebak raster mentah. Panduan lomba dalam master merupakan ringkasan; verifikasi PDF asli sebelum submit. Validasi independen, tenurial, hidrologi dan dampak ekonomi aktual masih HOLD. Tidak ada aplikasi produksi, instalasi dependensi, deployment atau test runtime aplikasi dilakukan pada handoff ini.
