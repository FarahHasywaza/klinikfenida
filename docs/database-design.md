# Database design

The database preserves the eight entities in the supplied ERD and adds tables needed by the supplied DFD, use-case, and sequence diagrams.

## Core entities from the supplied ERD
1. `users` — generalized staff login replacing separate login tables for each staff role; admin is the ADMIN role.
2. `patients` — patient identity and contact details.
3. `doctors` — doctor profile and specialty.
4. `doctor_schedules` — weekday and practice hours.
5. `registrations` — patient, doctor, date, complaint, payer category, status.
6. `queues` — one queue record per registration, daily sequence number and status.
7. `examinations` — examination result, diagnosis, action and therapy.
8. `payments` — invoice, amount, payment method and status.

## Additional entities needed by the other diagrams
- `medical_records` — separate medical record store shown in DFD level 1/2.
- `prescriptions` and `prescription_items` — prescription and its medicine lines.
- `referrals` — hospital referral use case.
- `queue_counters` — transactional daily queue counter per service prefix.
- `audit_logs` — accountability trail for staff changes.

## Queue number
The API uses a transaction and row lock in `queue_counters`. General practitioners use prefix `A`; dental service uses prefix `G`. Counter resets by registration date and prefix. If the clinic wants one shared queue across all doctors, adjust this policy before production.

## Payer categories
`BPJS`, `UMUM`, and `ASURANSI_LAIN`. Registration does not assume insurance approval or set a consultation tariff. Payment amount remains zero until the clinic's staff enters the actual amount or marks it as covered.

## Clinical workflow
Patients enter complaint only. Doctors create examination result, diagnosis, action and therapy. This avoids allowing patients to self-enter a clinical diagnosis. A completed examination creates a linked medical record and updates the registration and queue status.
