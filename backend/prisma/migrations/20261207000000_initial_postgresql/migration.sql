BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "doctors" (
    "id" SERIAL NOT NULL,
    "full_name" VARCHAR(150) NOT NULL,
    "specialty" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(30),
    "consultation_fee" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "full_name" VARCHAR(150) NOT NULL,
    "username" VARCHAR(80) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" TEXT NOT NULL,
    "doctor_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patients" (
    "id" SERIAL NOT NULL,
    "patient_code" VARCHAR(40) NOT NULL,
    "full_name" VARCHAR(150) NOT NULL,
    "gender" TEXT NOT NULL,
    "age" INTEGER NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "address" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_schedules" (
    "id" SERIAL NOT NULL,
    "doctor_id" INTEGER NOT NULL,
    "weekday" INTEGER NOT NULL,
    "start_time" TIME(0) NOT NULL,
    "end_time" TIME(0) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "doctor_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registrations" (
    "id" SERIAL NOT NULL,
    "registration_code" VARCHAR(50) NOT NULL,
    "patient_id" INTEGER NOT NULL,
    "doctor_id" INTEGER NOT NULL,
    "registration_date" DATE NOT NULL,
    "complaint" TEXT NOT NULL,
    "payer_type" TEXT NOT NULL,
    "insurer_name" VARCHAR(120),
    "status" TEXT NOT NULL DEFAULT 'MENUNGGU',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "queue_counters" (
    "queue_date" DATE NOT NULL,
    "prefix" VARCHAR(4) NOT NULL,
    "last_number" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "queue_counters_pk" PRIMARY KEY ("queue_date","prefix")
);

-- CreateTable
CREATE TABLE "queues" (
    "id" SERIAL NOT NULL,
    "registration_id" INTEGER NOT NULL,
    "queue_date" DATE NOT NULL,
    "prefix" VARCHAR(4) NOT NULL,
    "queue_number" VARCHAR(20) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'MENUNGGU',
    "called_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "queues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "examinations" (
    "id" SERIAL NOT NULL,
    "registration_id" INTEGER NOT NULL,
    "patient_id" INTEGER NOT NULL,
    "doctor_id" INTEGER NOT NULL,
    "examination_date" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "result" TEXT NOT NULL,
    "diagnosis" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "therapy" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SELESAI',

    CONSTRAINT "examinations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medical_records" (
    "id" SERIAL NOT NULL,
    "patient_id" INTEGER NOT NULL,
    "examination_id" INTEGER NOT NULL,
    "summary" TEXT,
    "verification_status" TEXT NOT NULL DEFAULT 'BELUM_DIVERIFIKASI',
    "updated_by" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medical_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescriptions" (
    "id" SERIAL NOT NULL,
    "examination_id" INTEGER NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescription_items" (
    "id" SERIAL NOT NULL,
    "prescription_id" INTEGER NOT NULL,
    "drug_name" VARCHAR(180) NOT NULL,
    "dose" VARCHAR(120) NOT NULL,
    "frequency" VARCHAR(120) NOT NULL,
    "duration" VARCHAR(120) NOT NULL,
    "quantity" VARCHAR(80) NOT NULL,
    "instructions" TEXT,

    CONSTRAINT "prescription_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referrals" (
    "id" SERIAL NOT NULL,
    "examination_id" INTEGER NOT NULL,
    "destination" VARCHAR(180) NOT NULL,
    "reason" TEXT NOT NULL,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referrals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" SERIAL NOT NULL,
    "registration_id" INTEGER NOT NULL,
    "examination_id" INTEGER,
    "invoice_code" VARCHAR(50) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "method" TEXT NOT NULL DEFAULT 'TUNAI',
    "status" TEXT NOT NULL DEFAULT 'BELUM_BAYAR',
    "paid_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "action" VARCHAR(100) NOT NULL,
    "entity" VARCHAR(100) NOT NULL,
    "entity_id" INTEGER,
    "detail" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "doctors_name_idx" ON "doctors"("full_name");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_uq" ON "users"("username");

-- CreateIndex
CREATE INDEX "patients_name_idx" ON "patients"("full_name");

-- CreateIndex
CREATE UNIQUE INDEX "patients_code_uq" ON "patients"("patient_code");

-- CreateIndex
CREATE INDEX "doctor_schedules_doctor_idx" ON "doctor_schedules"("doctor_id");

-- CreateIndex
CREATE INDEX "registrations_date_idx" ON "registrations"("registration_date");

-- CreateIndex
CREATE UNIQUE INDEX "registrations_code_uq" ON "registrations"("registration_code");

-- CreateIndex
CREATE INDEX "queues_date_status_idx" ON "queues"("queue_date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "queues_registration_uq" ON "queues"("registration_id");

-- CreateIndex
CREATE UNIQUE INDEX "queues_date_number_uq" ON "queues"("queue_date", "queue_number");

-- CreateIndex
CREATE INDEX "examinations_patient_idx" ON "examinations"("patient_id");

-- CreateIndex
CREATE UNIQUE INDEX "examinations_registration_uq" ON "examinations"("registration_id");

-- CreateIndex
CREATE INDEX "medical_records_patient_idx" ON "medical_records"("patient_id");

-- CreateIndex
CREATE UNIQUE INDEX "medical_records_exam_uq" ON "medical_records"("examination_id");

-- CreateIndex
CREATE UNIQUE INDEX "prescriptions_exam_uq" ON "prescriptions"("examination_id");

-- CreateIndex
CREATE UNIQUE INDEX "referrals_exam_uq" ON "referrals"("examination_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_registration_uq" ON "payments"("registration_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_invoice_uq" ON "payments"("invoice_code");

-- CreateIndex
CREATE INDEX "audit_logs_user_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_idx" ON "audit_logs"("created_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "doctor_schedules" ADD CONSTRAINT "doctor_schedules_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "queues" ADD CONSTRAINT "queues_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "examinations" ADD CONSTRAINT "examinations_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "examinations" ADD CONSTRAINT "examinations_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "examinations" ADD CONSTRAINT "examinations_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_examination_id_fkey" FOREIGN KEY ("examination_id") REFERENCES "examinations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_examination_id_fkey" FOREIGN KEY ("examination_id") REFERENCES "examinations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_prescription_id_fkey" FOREIGN KEY ("prescription_id") REFERENCES "prescriptions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_examination_id_fkey" FOREIGN KEY ("examination_id") REFERENCES "examinations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_examination_id_fkey" FOREIGN KEY ("examination_id") REFERENCES "examinations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "users" ADD CONSTRAINT "users_role_check" CHECK ("role" IN ('ADMIN', 'DOCTOR', 'MEDICAL_RECORDS', 'CLINIC_HEAD'));
ALTER TABLE "patients" ADD CONSTRAINT "patients_gender_check" CHECK ("gender" IN ('LAKI_LAKI', 'PEREMPUAN'));
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_payer_type_check" CHECK ("payer_type" IN ('BPJS', 'UMUM', 'ASURANSI_LAIN'));
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_status_check" CHECK ("status" IN ('MENUNGGU', 'DIKONFIRMASI', 'SELESAI', 'DIBATALKAN'));
ALTER TABLE "queues" ADD CONSTRAINT "queues_status_check" CHECK ("status" IN ('MENUNGGU', 'DIPANGGIL', 'DIPERIKSA', 'SELESAI', 'DILEWATI'));
ALTER TABLE "examinations" ADD CONSTRAINT "examinations_status_check" CHECK ("status" IN ('DRAFT', 'SELESAI'));
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_verification_status_check" CHECK ("verification_status" IN ('BELUM_DIVERIFIKASI', 'TERVERIFIKASI'));
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_status_check" CHECK ("status" IN ('DRAFT', 'DITERBITKAN'));
ALTER TABLE "payments" ADD CONSTRAINT "payments_method_check" CHECK ("method" IN ('TUNAI', 'TRANSFER', 'KARTU', 'BPJS', 'LAINNYA'));
ALTER TABLE "payments" ADD CONSTRAINT "payments_status_check" CHECK ("status" IN ('BELUM_BAYAR', 'LUNAS', 'DITANGGUNG_ASURANSI'));

COMMIT;
