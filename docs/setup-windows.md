# Panduan menjalankan Klinik Fenida di Windows

## 1. Instal aplikasi pendukung
Install:
- Node.js 20.9 atau lebih baru.
- Bun versi stabil.
- MySQL Server 8 atau lebih baru.
- Visual Studio Code.

Pastikan perintah berikut dikenali di PowerShell:
```powershell
node --version
bun --version
```

## 2. Ekstrak project
Ekstrak `klinik-fenida-complete.zip`, lalu buka folder `klinik-fenida` di VS Code.

## 3. Buat database
Buka MySQL Workbench, sambungkan ke MySQL lokal, lalu jalankan:
```sql
CREATE DATABASE klinik_fenida CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## 4. Buat file environment
Dari PowerShell pada root project:
```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```
Edit `backend/.env`, terutama `DATABASE_URL` dan `JWT_SECRET`.
Contoh lokal:
```env
DATABASE_URL=mysql://root:password@localhost:3306/klinik_fenida
JWT_SECRET=ganti-dengan-random-secret-panjang-minimal-32-karakter
CORS_ORIGIN=http://localhost:3000
PORT=8080
```
Sesuaikan username/password dengan MySQL lokal Anda. Jika password berisi karakter khusus seperti `@`, `#`, atau `/`, URL-encode karakter tersebut.

## 5. Install dependency
Pada root folder `klinik-fenida`:
```powershell
bun install
```

## 6. Siapkan tabel dan akun awal
Buka Terminal 1:
```powershell
cd backend
bun run db:prepare
```
Perintah ini menjalankan `backend/sql/schema.sql`, lalu membuat data dokter, jadwal praktik, dan akun demo.

## 7. Jalankan backend
Tetap di Terminal 1:
```powershell
bun run dev
```
Tes API di browser:
`http://localhost:8080/api/v1/health`

## 8. Jalankan frontend
Buka Terminal 2 dari root project:
```powershell
cd frontend
bun run dev
```
Buka website:
`http://localhost:3000`

## 9. Alamat halaman
- Beranda: `http://localhost:3000`
- Pendaftaran: `http://localhost:3000/pendaftaran`
- Login: `http://localhost:3000/login`
- Admin: `http://localhost:3000/admin`
- Dokter: `http://localhost:3000/dokter`
- Rekam medis: `http://localhost:3000/rekam-medis`
- Kepala klinik: `http://localhost:3000/kepala-klinik`

## 10. Akun demonstrasi
- Admin: `admin` / `Admin123!`
- Dokter umum pagi: `dokter` / `Dokter123!`
- Dokter umum sore: `dokter.nurul` / `Dokter123!`
- Dokter gigi: `dokter.sitti` / `Dokter123!`
- Rekam medis: `rekammedis` / `Medis123!`
- Kepala klinik: `kepala` / `Kepala123!`

Akun tersebut hanya untuk demonstrasi lokal. Ganti password sebelum sistem dipakai untuk data nyata.
