# Dashboard Dokter Klinik Fenida

## Route dan file
- URL: `http://localhost:3000/dokter`
- Route: `frontend/src/app/(dashboard)/dokter/page.tsx`
- Komponen bersama seluruh role: `frontend/src/components/dashboard/dashboard-app.tsx`

## Fitur
1. Daftar antrean pasien yang terhubung dengan profil dokter yang login.
2. Form hasil pemeriksaan.
3. Diagnosis, tindakan medis, dan terapi.
4. Resep obat dengan nama obat, dosis, frekuensi, durasi, jumlah, aturan, dan catatan.
5. Surat rujukan dengan fasilitas tujuan, alasan, dan catatan.
6. Riwayat pemeriksaan, resep, dan rujukan.

## API
- `GET /api/v1/queues` — dibatasi ke doctor_id pada akun dokter.
- `POST /api/v1/examinations` — menyimpan hasil, diagnosis, tindakan, terapi; membuat rekam medis dan memperbarui antrean/pendaftaran. Objek resep dan rujukan opsional dikirim bersama pemeriksaan agar penyimpanannya atomik.
- `POST /api/v1/prescriptions`
- `POST /api/v1/referrals`
- `GET /api/v1/examinations`, `/prescriptions`, `/referrals`

Form pencatatan bukan rekomendasi klinis. Diagnosis, tindakan, terapi, dan resep harus ditentukan serta diverifikasi dokter yang berwenang. Surat rujukan yang dicetak perlu dilengkapi identitas/legalitas klinik dan tanda tangan sesuai prosedur klinik sebelum digunakan.
