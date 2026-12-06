# Dashboard Admin/Petugas Klinik Fenida

## Route dan file
- URL: `http://localhost:3000/admin`
- Route: `frontend/src/app/(dashboard)/admin/page.tsx`
- Komponen bersama seluruh role: `frontend/src/components/dashboard/dashboard-app.tsx`

## Fitur
1. Ringkasan jumlah pasien, pendaftaran hari ini, antrean aktif, dan pembayaran hari ini.
2. Data pasien: tabel, pencarian, edit biodata.
3. Pendaftaran: tabel, pencarian, ubah status.
4. Antrean: tabel, panggil pasien, lewati antrean.
5. Pembayaran: ubah nominal, metode, status lunas atau ditanggung asuransi.
6. Data dokter dan jadwal.
7. Laporan pasien, pelayanan, pembayaran, dan rekam medis; dapat dicetak dan diekspor ke XLSX.

## API
- `GET /api/v1/dashboard/summary`
- `GET /api/v1/patients`, `PATCH /api/v1/patients/:id`
- `GET /api/v1/registrations`, `PATCH /api/v1/registrations/:id/status`
- `GET /api/v1/queues`, `PATCH /api/v1/queues/:id`
- `GET /api/v1/payments`, `PATCH /api/v1/payments/:id`
- `GET /api/v1/doctors`
- `GET /api/v1/reports/:type`

Semua endpoint selain endpoint public membutuhkan bearer token dan pemeriksaan role ADMIN.
