# Troubleshooting Guide — Rilis Lokal SMR

| Gejala | Penyebab Umum | Langkah Penyelesaian |
| --- | --- | --- |
| `START_SMR.bat` berhenti dengan pesan *Node.js tidak ditemukan* atau versi `< 22` | Perangkat target belum memasang Node.js `>= 22.0.0` | Pasang Node.js LTS `22.x` atau `24.x` offline/installer resmi, buka terminal baru, lalu jalankan ulang `START_SMR.bat`. Jika belum tersedia di lokasi demo, gunakan paket cadangan di `release-review/BACKUP_DEMO_OFFLINE.md`. |
| Port `3000` terpakai oleh aplikasi lain | Layanan lokal lain sedang mendengarkan di `127.0.0.1:3000` | `START_SMR.bat` otomatis mencari port kosong hingga `3020` (mis. `3001`) dan mencetak URL aktualnya di konsol serta berkas `.smr-server.port`. |
| `START_SMR.bat` mengatakan server sudah berjalan tetapi browser gagal membuka | Sisa berkas `.smr-server.pid` dari penghentian paksa | Jalankan `STOP_SMR.bat` untuk membersihkan berkas PID/port usang, lalu jalankan ulang `START_SMR.bat`. Periksa log di `app\logs\smr-server.log` (atau `logs\smr-server.log`) jika gagal menyala. |
| Peringatan *Windows protected your PC (SmartScreen)* saat klik ganda `.bat` | Skrip `.bat` portabel tidak ditandatangani digital | Klik **More info** -> **Run anyway**, atau jalankan langsung via terminal `cmd /c START_SMR.bat`. |
| Peta `/peta` tidak menampilkan poligon (hanya tabel) | WebGL tidak tersedia pada driver grafis / mode aman | Aplikasi otomatis beralih ke mode aksesibel **Daftar Tabel (`NoWebglFallback`)** yang tetap menyinkronkan skenario, skala, filter, inspektor bukti, dan ekspor CSV. |
| URL `/peta?scale=150&scenario=S118` atau `?protocol=relative&scenario=S118` tidak memunculkan overlay `S118` | Skenario sensitivitas Stage 6F.2 hanya didefinisikan pada skala baseline `300 m` protokol `absolut` | Perilaku disengaja; antarmuka menampilkan spanduk penjelasan penonaktifan skenario dan tetap menjaga integritas data `150 m` / `600 m`. |
| Server gagal dimulai karena folder berlokasi di jalur *read-only* (mis. DVD/drive terkunci) | Skrip menulis `.smr-server.pid`, `.smr-server.port`, dan `logs\` | Salin folder rilis ke direktori lokal yang dapat ditulis (mis. `C:\SMR-Demo\`). |
