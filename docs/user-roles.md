# User roles

- `ADMIN`: manage patient data, registrations, queue status, payment entries, view doctor/schedule directory, print reports.
- `DOCTOR`: view own assigned registrations/queues, create examination, diagnosis, action, therapy, prescription and referral; view own examination history.
- `MEDICAL_RECORDS`: view patient data, service/examination information, verify medical record summaries.
- `CLINIC_HEAD`: view summary and reports for patients, services, payments and medical records; export Excel; review evaluation indicators.

The API enforces role checks. The frontend hides unrelated modules, but backend authorization remains the actual access control.
