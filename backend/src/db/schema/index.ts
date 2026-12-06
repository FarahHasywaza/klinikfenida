import {
  boolean,
  date,
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const doctors = mysqlTable("doctors", {
  id: int("id").autoincrement().primaryKey(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  specialty: varchar("specialty", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 30 }),
  consultationFee: decimal("consultation_fee", { precision: 12, scale: 2 }).notNull().default("0.00"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("doctors_name_idx").on(table.fullName)]);


export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  username: varchar("username", { length: 80 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: mysqlEnum("role", ["ADMIN", "DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"]).notNull(),
  doctorId: int("doctor_id").references(() => doctors.id, { onDelete: "set null" }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("users_username_uq").on(table.username)]);

export const patients = mysqlTable("patients", {
  id: int("id").autoincrement().primaryKey(),
  patientCode: varchar("patient_code", { length: 40 }).notNull(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  gender: mysqlEnum("gender", ["LAKI_LAKI", "PEREMPUAN"]).notNull(),
  age: int("age").notNull(),
  phone: varchar("phone", { length: 30 }).notNull(),
  address: text("address").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("patients_code_uq").on(table.patientCode), index("patients_name_idx").on(table.fullName)]);

export const doctorSchedules = mysqlTable("doctor_schedules", {
  id: int("id").autoincrement().primaryKey(),
  doctorId: int("doctor_id").notNull().references(() => doctors.id, { onDelete: "cascade" }),
  weekday: int("weekday").notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
  isActive: boolean("is_active").notNull().default(true),
}, (table) => [index("doctor_schedules_doctor_idx").on(table.doctorId)]);

export const registrations = mysqlTable("registrations", {
  id: int("id").autoincrement().primaryKey(),
  registrationCode: varchar("registration_code", { length: 50 }).notNull(),
  patientId: int("patient_id").notNull().references(() => patients.id),
  doctorId: int("doctor_id").notNull().references(() => doctors.id),
  registrationDate: date("registration_date", { mode: "string" }).notNull(),
  complaint: text("complaint").notNull(),
  payerType: mysqlEnum("payer_type", ["BPJS", "UMUM", "ASURANSI_LAIN"]).notNull(),
  insurerName: varchar("insurer_name", { length: 120 }),
  status: mysqlEnum("status", ["MENUNGGU", "DIKONFIRMASI", "SELESAI", "DIBATALKAN"]).notNull().default("MENUNGGU"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("registrations_code_uq").on(table.registrationCode), index("registrations_date_idx").on(table.registrationDate)]);

export const queueCounters = mysqlTable("queue_counters", {
  queueDate: date("queue_date", { mode: "string" }).notNull(),
  prefix: varchar("prefix", { length: 4 }).notNull(),
  lastNumber: int("last_number").notNull().default(0),
}, (table) => [primaryKey({ columns: [table.queueDate, table.prefix], name: "queue_counters_pk" })]);

export const queues = mysqlTable("queues", {
  id: int("id").autoincrement().primaryKey(),
  registrationId: int("registration_id").notNull().references(() => registrations.id, { onDelete: "cascade" }),
  queueDate: date("queue_date", { mode: "string" }).notNull(),
  prefix: varchar("prefix", { length: 4 }).notNull(),
  queueNumber: varchar("queue_number", { length: 20 }).notNull(),
  status: mysqlEnum("status", ["MENUNGGU", "DIPANGGIL", "DIPERIKSA", "SELESAI", "DILEWATI"]).notNull().default("MENUNGGU"),
  calledAt: timestamp("called_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("queues_registration_uq").on(table.registrationId), uniqueIndex("queues_date_number_uq").on(table.queueDate, table.queueNumber), index("queues_date_status_idx").on(table.queueDate, table.status)]);

export const examinations = mysqlTable("examinations", {
  id: int("id").autoincrement().primaryKey(),
  registrationId: int("registration_id").notNull().references(() => registrations.id),
  patientId: int("patient_id").notNull().references(() => patients.id),
  doctorId: int("doctor_id").notNull().references(() => doctors.id),
  examinationDate: timestamp("examination_date").notNull().defaultNow(),
  result: text("result").notNull(),
  diagnosis: text("diagnosis").notNull(),
  action: text("action").notNull(),
  therapy: text("therapy"),
  status: mysqlEnum("status", ["DRAFT", "SELESAI"]).notNull().default("SELESAI"),
}, (table) => [uniqueIndex("examinations_registration_uq").on(table.registrationId), index("examinations_patient_idx").on(table.patientId)]);

export const medicalRecords = mysqlTable("medical_records", {
  id: int("id").autoincrement().primaryKey(),
  patientId: int("patient_id").notNull().references(() => patients.id),
  examinationId: int("examination_id").notNull().references(() => examinations.id),
  summary: text("summary"),
  verificationStatus: mysqlEnum("verification_status", ["BELUM_DIVERIFIKASI", "TERVERIFIKASI"]).notNull().default("BELUM_DIVERIFIKASI"),
  updatedBy: int("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("medical_records_exam_uq").on(table.examinationId), index("medical_records_patient_idx").on(table.patientId)]);

export const prescriptions = mysqlTable("prescriptions", {
  id: int("id").autoincrement().primaryKey(),
  examinationId: int("examination_id").notNull().references(() => examinations.id),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("prescriptions_exam_uq").on(table.examinationId)]);

export const prescriptionItems = mysqlTable("prescription_items", {
  id: int("id").autoincrement().primaryKey(),
  prescriptionId: int("prescription_id").notNull().references(() => prescriptions.id, { onDelete: "cascade" }),
  drugName: varchar("drug_name", { length: 180 }).notNull(),
  dose: varchar("dose", { length: 120 }).notNull(),
  frequency: varchar("frequency", { length: 120 }).notNull(),
  duration: varchar("duration", { length: 120 }).notNull(),
  quantity: varchar("quantity", { length: 80 }).notNull(),
  instructions: text("instructions"),
});

export const referrals = mysqlTable("referrals", {
  id: int("id").autoincrement().primaryKey(),
  examinationId: int("examination_id").notNull().references(() => examinations.id),
  destination: varchar("destination", { length: 180 }).notNull(),
  reason: text("reason").notNull(),
  notes: text("notes"),
  status: mysqlEnum("status", ["DRAFT", "DITERBITKAN"]).notNull().default("DRAFT"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("referrals_exam_uq").on(table.examinationId)]);

export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  registrationId: int("registration_id").notNull().references(() => registrations.id),
  examinationId: int("examination_id").references(() => examinations.id),
  invoiceCode: varchar("invoice_code", { length: 50 }).notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  method: mysqlEnum("method", ["TUNAI", "TRANSFER", "KARTU", "BPJS", "LAINNYA"]).notNull().default("TUNAI"),
  status: mysqlEnum("status", ["BELUM_BAYAR", "LUNAS", "DITANGGUNG_ASURANSI"]).notNull().default("BELUM_BAYAR"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("payments_registration_uq").on(table.registrationId), uniqueIndex("payments_invoice_uq").on(table.invoiceCode)]);

export const auditLogs = mysqlTable("audit_logs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 100 }).notNull(),
  entity: varchar("entity", { length: 100 }).notNull(),
  entityId: int("entity_id"),
  detail: text("detail"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("audit_logs_user_idx").on(table.userId), index("audit_logs_created_idx").on(table.createdAt)]);
