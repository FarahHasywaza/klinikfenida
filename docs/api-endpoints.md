# API Klinik Fenida
Base URL: `http://localhost:8080/api/v1`

## Public
- `GET /health`
- `GET /public/doctors`
- `POST /public/registrations` — membuat pasien, pendaftaran, nomor antrean, dan invoice awal secara transaksional.

## Auth
- `POST /auth/login`
- `GET /auth/me` (Bearer token)

## Admin
- `GET /dashboard/summary`
- `GET /patients`
- `PATCH /patients/:id`
- `GET /registrations`
- `PATCH /registrations/:id/status`
- `GET /queues`
- `PATCH /queues/:id`
- `GET /payments`
- `PATCH /payments/:id`
- `GET /doctors`
- `GET /reports/:type` (`patients`, `services`, `payments`, `medical-records`)

## Dokter
- `GET /dashboard/summary`
- `GET /registrations` (dibatasi ke dokter yang login)
- `GET /queues` (dibatasi ke dokter yang login)
- `POST /examinations` — menyimpan pemeriksaan, membuat rekam medis, memperbarui status antrean/pendaftaran, dan dapat menerima objek `prescription` serta `referral` opsional dalam transaksi yang sama.
- `GET /examinations`
- `POST /prescriptions`
- `GET /prescriptions`
- `POST /referrals`
- `GET /referrals`

## Rekam Medis
- `GET /patients`
- `GET /medical-records`
- `PATCH /medical-records/:id`
- `GET /examinations`
- `GET /prescriptions`
- `GET /referrals`

## Kepala Klinik
- `GET /dashboard/summary`
- `GET /patients`
- `GET /registrations`
- `GET /queues`
- `GET /payments`
- `GET /examinations`
- `GET /medical-records`
- `GET /reports/:type`

All protected endpoints require `Authorization: Bearer <token>`. All responses use `{ success, data, message? }`.
