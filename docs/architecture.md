# Architecture

## Components
- `frontend`: Next.js 16 / React 19 / Tailwind CSS 4 app on port 3000.
- `backend`: Bun + Hono REST API on port 8080.
- `database`: MySQL. Drizzle schema is maintained in `backend/src/db/schema`; the API uses parameterized mysql2 statements for query and transactional queue creation.

## Request flow
Browser -> Next.js client/server pages -> Hono REST API -> MySQL.

## Frontend areas
- Public: home, clinic profile, doctor schedule, registration, gallery, contact.
- Authentication: role selection and staff login.
- Dashboards: admin, doctor, medical records, clinic head.
- Shared UI: `src/components/ui` primitives following shadcn conventions.

## Data flow
1. Public registration validates the chosen doctor's practice day.
2. One MySQL transaction creates patient, registration, daily queue number, and initial invoice.
3. Admin views and manages patients, registrations, queue, payment and doctor directory.
4. Doctor views only registrations/queues assigned to their linked doctor profile; examination creates a medical record and updates queue/registration status.
5. Prescription and referral rows link to the examination.
6. Medical records staff review and verify records.
7. Clinic head reads report datasets and exports XLSX files.

## Security baseline
- Passwords are hashed using Bun password hashing.
- API routes enforce role-based authorization in the backend.
- JWT secret is configured only in backend environment variables.
- Sensitive changes are written to audit logs.
- Local demo uses bearer tokens in browser localStorage; production should move to secure HttpOnly cookies or an equivalent reviewed session design.
- Production requires HTTPS, encrypted backups, retention policy, rate limiting, security review, and compliance review for health/personal data.
