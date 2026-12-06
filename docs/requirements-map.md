# Requirements mapping

| Supplied artifact / request | Implementation |
|---|---|
| ERD core entities | MySQL schema: users, patients, doctors, schedules, registrations, queues, examinations, payments |
| DFD medical record store | medical_records table and Rekam Medis dashboard |
| DFD prescription store | prescriptions and prescription_items |
| Use case: referral | referrals table and doctor form |
| Patient activity / sequence | public registration form, schedule check, transactional queue number |
| Admin sequence | admin views patients, registrations, queue, payment, doctor and reports |
| Doctor sequence | doctor records examination and treatment plan |
| Clinic head sequence | summary and four report categories |
| Public content assets | supplied clinic front, activity, examination room, accreditation certificate, doctor schedule poster and logo |

## Content that needs clinic confirmation
- Official clinic phone number.
- Approved vision and mission wording.
- Current accreditation status, number and validity period.
- Whether address text read from the exterior sign is fully correct.
- Official tariffs, BPJS/insurer billing rules, and exact referral letter format.
