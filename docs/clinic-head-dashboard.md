# Dashboard Kepala Klinik

- URL: `http://localhost:3000/kepala-klinik`
- Route: `frontend/src/app/(dashboard)/kepala-klinik/page.tsx`
- Komponen: `frontend/src/components/dashboard/dashboard-app.tsx`

Fitur: ringkasan, laporan pasien, laporan pelayanan, laporan pembayaran, laporan rekam medis, ekspor XLSX, cetak, dan evaluasi indikator operasional.

API: `GET /api/v1/dashboard/summary`, `GET /api/v1/reports/:type`, dan endpoint baca data terkait. Akses dibatasi ke role CLINIC_HEAD.
