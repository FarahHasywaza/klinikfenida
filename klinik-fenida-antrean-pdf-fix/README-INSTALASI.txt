KLINIK FENIDA - PERBAIKAN ANTREAN ADMIN DAN TIKET PDF

ISI PAKET
- files/backend/src/app.ts
- files/frontend/src/components/dashboard/dashboard-app.tsx
- files/frontend/src/components/public/registration-form.tsx
- PASANG-FITUR-ANTREAN-PDF.ps1

PERBAIKAN
1. Dashboard Admin mengambil antrean hari ini dan tanggal mendatang.
2. Tabel antrean diurutkan berdasarkan tanggal kunjungan, prefix, lalu angka antrean.
   Contoh: A-001, A-002, A-010. Prefix berbeda diurutkan terpisah (misalnya G-001).
3. Kolom tanggal kunjungan ditampilkan pada tabel antrean Admin.
4. Dashboard Dokter tetap dibatasi pada doctor_id yang terhubung ke akun dokter.
5. Setelah pasien berhasil mendaftar, tombol "Unduh Nomor Antrean (PDF)" muncul.
6. PDF dibuat langsung di browser tanpa package npm tambahan.

CARA MEMASANG
1. Ekstrak seluruh isi ZIP ke folder utama project:
   C:\Projects\klinik-fenida-repair
2. Pastikan folder "klinik-fenida-antrean-pdf-fix" muncul di dalam folder project.
3. Buka PowerShell di folder utama project:
   cd C:\Projects\klinik-fenida-repair
4. Jalankan:
   powershell -ExecutionPolicy Bypass -File .\klinik-fenida-antrean-pdf-fix\PASANG-FITUR-ANTREAN-PDF.ps1
5. Jika muncul BERHASIL, restart backend dan frontend.

RESTART BACKEND (terminal pertama)
   npm run dev --workspace @fenida/backend

RESTART FRONTEND (terminal kedua)
   npm run dev --workspace @fenida/frontend

PENTING
- Installer membuat backup otomatis sebelum mengganti file.
- Tidak menghapus database, tidak mengubah .env, dan tidak menjalankan seed.
- File backend dan dashboard mencakup pembatasan antrean berdasarkan dokter tujuan.
- PDF berisi nomor antrean, nama dan kode pasien, tanggal kunjungan, dokter tujuan,
  status, serta kode pendaftaran.
