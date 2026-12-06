# Sistem Informasi Klinik Fenida

Aplikasi monorepo untuk website publik dan sistem informasi internal Klinik Fenida.

## Stack
- Frontend: Next.js 16, React 19, Tailwind CSS 4, komponen UI bergaya shadcn/ui, Lucide icons.
- Backend: Bun + Hono REST API.
- Database: MySQL + Drizzle ORM (schema Drizzle tersedia; API memakai query SQL berparameter dan transaksi MySQL untuk operasi antrean).
- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8080`

## Fitur
### Halaman publik
- Beranda, Tentang Klinik, Jadwal Dokter, Pendaftaran, Galeri, Kontak.
- Pendaftaran pasien online dengan nomor antrean otomatis.
- Pilihan pembiayaan: BPJS, pasien umum, dan asuransi lain.

### Dashboard
- Admin: pasien, pendaftaran, antrean, pembayaran, dokter, laporan.
- Dokter: daftar antrean pasien, hasil pemeriksaan, diagnosis, tindakan, terapi, resep, rujukan, riwayat.
- Rekam medis: data pasien, data pelayanan, verifikasi rekam medis.
- Kepala klinik: laporan pasien, pelayanan, pembayaran, rekam medis, evaluasi, ekspor Excel.

## Panduan instalasi rinci
Lihat `docs/setup-windows.md` untuk langkah PowerShell, pembuatan database, dan cara menjalankan kedua server.

## Prasyarat
- Bun versi stabil terbaru.
- Node.js 20.9+ untuk Next.js 16.
- MySQL 8+.

## Setup Windows
1. Install Bun, Node.js, dan MySQL.
2. Buat database kosong bernama `klinik_fenida` di MySQL Workbench atau phpMyAdmin:
   ```sql
   CREATE DATABASE klinik_fenida CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. Salin `backend/.env.example` menjadi `backend/.env`, lalu sesuaikan username/password MySQL dan isi `JWT_SECRET` dengan string acak minimal 32 karakter.
4. Salin `frontend/.env.example` menjadi `frontend/.env.local`.
5. Dari root project jalankan `bun install`.
6. Siapkan tabel: `cd backend` lalu `bun run db:prepare`.
7. Jalankan backend di Terminal 1: `cd backend` lalu `bun run dev`.
8. Jalankan frontend di Terminal 2: `cd frontend` lalu `bun run dev`.
9. Buka `http://localhost:3000`.
10. Cek backend: `http://localhost:8080/api/v1/health`.

## Akun demo
Seed awal membuat akun:
- Admin: `admin` / `Admin123!`
- Dokter umum pagi: `dokter` / `Dokter123!`
- Dokter umum sore: `dokter.nurul` / `Dokter123!`
- Dokter gigi: `dokter.sitti` / `Dokter123!`
- Rekam medis: `rekammedis` / `Medis123!`
- Kepala klinik: `kepala` / `Kepala123!`

Akun demo hanya untuk pengujian lokal. Ganti seluruh password dan `JWT_SECRET` sebelum deployment. Masing-masing akun dokter demo terhubung ke profil dokter sesuai nama akunnya.

## Alur data
Pendaftaran publik menyimpan pasien, pendaftaran, antrean, dan invoice awal ke MySQL dalam satu transaksi. Admin melihat data yang sama pada dashboard. Dokter melihat antrean yang ditugaskan kepadanya dan menyimpan hasil pemeriksaan. Pemeriksaan membuat rekam medis dan memperbarui status pendaftaran/antrean. Resep dan rujukan ditautkan ke pemeriksaan. Kepala klinik dapat melihat laporan dari tabel yang sama dan mengunduh XLSX.

## Catatan data medis
- Pasien mengisi keluhan, bukan diagnosis/terapi. Diagnosis, tindakan, dan terapi diinput oleh dokter setelah pemeriksaan.
- Jangan menggunakan data pasien asli untuk uji coba.
- Hosting gratis atau server demo tidak direkomendasikan untuk data kesehatan nyata. Operasional klinik memerlukan HTTPS, kontrol akses yang ditinjau, backup terenkripsi, audit, kebijakan retensi, dan pemeriksaan kepatuhan perlindungan data.
- Tarif konsultasi tidak diisi otomatis; nominal pembayaran dimasukkan oleh petugas sesuai ketentuan klinik.
- Nomor telepon klinik, visi/misi, dan rincian legalitas/masa berlaku akreditasi perlu dikonfirmasi sebelum konten publik dianggap final.

## Struktur utama
```text
klinik-fenida/
├── frontend/        # Next.js app
├── backend/         # Bun + Hono API
│   ├── sql/         # SQL setup schema
│   └── src/db/      # Drizzle schema, setup, seed
└── docs/            # dokumentasi API, database, role, alur
```
