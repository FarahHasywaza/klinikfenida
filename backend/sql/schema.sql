CREATE TABLE IF NOT EXISTS doctors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  specialty VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NULL,
  consultation_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX doctors_name_idx (full_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  username VARCHAR(80) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN','DOCTOR','MEDICAL_RECORDS','CLINIC_HEAD') NOT NULL,
  doctor_id INT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT users_doctor_fk FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS patients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_code VARCHAR(40) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  gender ENUM('LAKI_LAKI','PEREMPUAN') NOT NULL,
  age INT NOT NULL,
  phone VARCHAR(30) NOT NULL,
  address TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX patients_name_idx (full_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS doctor_schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  doctor_id INT NOT NULL,
  weekday TINYINT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT schedules_doctor_fk FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
  INDEX doctor_schedules_doctor_idx (doctor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS registrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  registration_code VARCHAR(50) NOT NULL UNIQUE,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  registration_date DATE NOT NULL,
  complaint TEXT NOT NULL,
  payer_type ENUM('BPJS','UMUM','ASURANSI_LAIN') NOT NULL,
  insurer_name VARCHAR(120) NULL,
  status ENUM('MENUNGGU','DIKONFIRMASI','SELESAI','DIBATALKAN') NOT NULL DEFAULT 'MENUNGGU',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT registrations_patient_fk FOREIGN KEY (patient_id) REFERENCES patients(id),
  CONSTRAINT registrations_doctor_fk FOREIGN KEY (doctor_id) REFERENCES doctors(id),
  INDEX registrations_date_idx (registration_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS queue_counters (
  queue_date DATE NOT NULL,
  prefix VARCHAR(4) NOT NULL,
  last_number INT NOT NULL DEFAULT 0,
  PRIMARY KEY (queue_date, prefix)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS queues (
  id INT AUTO_INCREMENT PRIMARY KEY,
  registration_id INT NOT NULL UNIQUE,
  queue_date DATE NOT NULL,
  prefix VARCHAR(4) NOT NULL,
  queue_number VARCHAR(20) NOT NULL,
  status ENUM('MENUNGGU','DIPANGGIL','DIPERIKSA','SELESAI','DILEWATI') NOT NULL DEFAULT 'MENUNGGU',
  called_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT queues_registration_fk FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE CASCADE,
  UNIQUE KEY queues_date_number_uq (queue_date, queue_number),
  INDEX queues_date_status_idx (queue_date, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS examinations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  registration_id INT NOT NULL UNIQUE,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  examination_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  result TEXT NOT NULL,
  diagnosis TEXT NOT NULL,
  action TEXT NOT NULL,
  therapy TEXT NULL,
  status ENUM('DRAFT','SELESAI') NOT NULL DEFAULT 'SELESAI',
  CONSTRAINT examinations_registration_fk FOREIGN KEY (registration_id) REFERENCES registrations(id),
  CONSTRAINT examinations_patient_fk FOREIGN KEY (patient_id) REFERENCES patients(id),
  CONSTRAINT examinations_doctor_fk FOREIGN KEY (doctor_id) REFERENCES doctors(id),
  INDEX examinations_patient_idx (patient_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS medical_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  examination_id INT NOT NULL UNIQUE,
  summary TEXT NULL,
  verification_status ENUM('BELUM_DIVERIFIKASI','TERVERIFIKASI') NOT NULL DEFAULT 'BELUM_DIVERIFIKASI',
  updated_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT medical_records_patient_fk FOREIGN KEY (patient_id) REFERENCES patients(id),
  CONSTRAINT medical_records_exam_fk FOREIGN KEY (examination_id) REFERENCES examinations(id),
  CONSTRAINT medical_records_user_fk FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX medical_records_patient_idx (patient_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prescriptions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  examination_id INT NOT NULL UNIQUE,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT prescriptions_exam_fk FOREIGN KEY (examination_id) REFERENCES examinations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prescription_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  prescription_id INT NOT NULL,
  drug_name VARCHAR(180) NOT NULL,
  dose VARCHAR(120) NOT NULL,
  frequency VARCHAR(120) NOT NULL,
  duration VARCHAR(120) NOT NULL,
  quantity VARCHAR(80) NOT NULL,
  instructions TEXT NULL,
  CONSTRAINT prescription_items_prescription_fk FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS referrals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  examination_id INT NOT NULL UNIQUE,
  destination VARCHAR(180) NOT NULL,
  reason TEXT NOT NULL,
  notes TEXT NULL,
  status ENUM('DRAFT','DITERBITKAN') NOT NULL DEFAULT 'DRAFT',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT referrals_exam_fk FOREIGN KEY (examination_id) REFERENCES examinations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  registration_id INT NOT NULL UNIQUE,
  examination_id INT NULL,
  invoice_code VARCHAR(50) NOT NULL UNIQUE,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  method ENUM('TUNAI','TRANSFER','KARTU','BPJS','LAINNYA') NOT NULL DEFAULT 'TUNAI',
  status ENUM('BELUM_BAYAR','LUNAS','DITANGGUNG_ASURANSI') NOT NULL DEFAULT 'BELUM_BAYAR',
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT payments_registration_fk FOREIGN KEY (registration_id) REFERENCES registrations(id),
  CONSTRAINT payments_examination_fk FOREIGN KEY (examination_id) REFERENCES examinations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(100) NOT NULL,
  entity VARCHAR(100) NOT NULL,
  entity_id INT NULL,
  detail TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT audit_logs_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX audit_logs_user_idx (user_id),
  INDEX audit_logs_created_idx (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
