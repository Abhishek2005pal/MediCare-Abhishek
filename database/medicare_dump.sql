-- MediCare database dump: schema and seeded demo data.
-- MySQL 5.5 compatible; import into an empty existing database.

CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(10) NOT NULL,
  role ENUM('ADMIN', 'DOCTOR', 'PATIENT', 'PHARMACIST') NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE doctors (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  specialization VARCHAR(100) NOT NULL,
  qualifications VARCHAR(255) NOT NULL,
  experience_years SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  consultation_fee DECIMAL(10, 2) UNSIGNED NOT NULL DEFAULT 0.00,
  rating DECIMAL(3, 2) UNSIGNED NOT NULL DEFAULT 0.00,
  bio TEXT NULL,
  timings TEXT NOT NULL,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_doctors_user_id (user_id),
  KEY idx_doctors_specialization (specialization),
  CONSTRAINT fk_doctors_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE patients (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  age TINYINT UNSIGNED NULL,
  gender VARCHAR(20) NULL,
  blood_group VARCHAR(4) NULL,
  address TEXT NULL,
  allergies TEXT NULL,
  emergency_contact VARCHAR(10) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_patients_user_id (user_id),
  CONSTRAINT fk_patients_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE appointments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  patient_id INT UNSIGNED NOT NULL,
  doctor_id INT UNSIGNED NOT NULL,
  appointment_date DATE NOT NULL,
  slot_time TIME NOT NULL,
  reason TEXT NULL,
  status ENUM('CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW') NOT NULL DEFAULT 'CONFIRMED',
  active_slot TINYINT NULL DEFAULT 1 COMMENT '1 while not cancelled; NULL when cancelled',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_appointments_active_slot (doctor_id, appointment_date, slot_time, active_slot),
  KEY idx_appointments_doctor_date (doctor_id, appointment_date),
  KEY idx_appointments_patient (patient_id),
  CONSTRAINT fk_appointments_patient
    FOREIGN KEY (patient_id) REFERENCES patients (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_appointments_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE prescriptions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  appointment_id INT UNSIGNED NOT NULL,
  doctor_id INT UNSIGNED NOT NULL,
  patient_id INT UNSIGNED NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_prescriptions_appointment_id (appointment_id),
  KEY idx_prescriptions_doctor (doctor_id),
  KEY idx_prescriptions_patient (patient_id),
  CONSTRAINT fk_prescriptions_appointment
    FOREIGN KEY (appointment_id) REFERENCES appointments (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_prescriptions_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_prescriptions_patient
    FOREIGN KEY (patient_id) REFERENCES patients (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE medicines (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(100) NOT NULL,
  description TEXT NULL,
  price DECIMAL(10, 2) UNSIGNED NOT NULL DEFAULT 0.00,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  expiry_date DATE NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_medicines_name (name)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE prescription_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  prescription_id INT UNSIGNED NOT NULL,
  medicine_id INT UNSIGNED NOT NULL,
  dose VARCHAR(100) NOT NULL,
  frequency VARCHAR(100) NOT NULL,
  duration VARCHAR(100) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_prescription_items_medicine (medicine_id),
  CONSTRAINT fk_prescription_items_prescription
    FOREIGN KEY (prescription_id) REFERENCES prescriptions (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_prescription_items_medicine
    FOREIGN KEY (medicine_id) REFERENCES medicines (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE orders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  patient_id INT UNSIGNED NOT NULL,
  prescription_id INT UNSIGNED NULL,
  total_amount DECIMAL(10, 2) UNSIGNED NOT NULL DEFAULT 0.00,
  status ENUM('PENDING', 'DELIVERED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_orders_patient (patient_id),
  KEY idx_orders_prescription (prescription_id),
  CONSTRAINT fk_orders_patient
    FOREIGN KEY (patient_id) REFERENCES patients (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_orders_prescription
    FOREIGN KEY (prescription_id) REFERENCES prescriptions (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id INT UNSIGNED NOT NULL,
  medicine_id INT UNSIGNED NOT NULL,
  qty INT UNSIGNED NOT NULL,
  price DECIMAL(10, 2) UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_order_items_medicine (medicine_id),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_order_items_medicine
    FOREIGN KEY (medicine_id) REFERENCES medicines (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lab_tests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  price DECIMAL(10, 2) UNSIGNED NOT NULL DEFAULT 0.00,
  turnaround_hours SMALLINT UNSIGNED NOT NULL DEFAULT 24,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lab_bookings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  patient_id INT UNSIGNED NOT NULL,
  lab_test_id INT UNSIGNED NOT NULL,
  doctor_id INT UNSIGNED NULL,
  booking_date DATETIME NOT NULL,
  status ENUM('BOOKED', 'SAMPLE_COLLECTED', 'REPORT_READY') NOT NULL DEFAULT 'BOOKED',
  report_url VARCHAR(2048) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_lab_bookings_patient (patient_id),
  KEY idx_lab_bookings_lab_test (lab_test_id),
  KEY idx_lab_bookings_doctor (doctor_id),
  CONSTRAINT fk_lab_bookings_patient
    FOREIGN KEY (patient_id) REFERENCES patients (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_lab_bookings_lab_test
    FOREIGN KEY (lab_test_id) REFERENCES lab_tests (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_lab_bookings_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reviews (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  appointment_id INT UNSIGNED NOT NULL,
  doctor_id INT UNSIGNED NOT NULL,
  patient_id INT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reviews_appointment_id (appointment_id),
  KEY idx_reviews_doctor (doctor_id),
  KEY idx_reviews_patient (patient_id),
  CONSTRAINT fk_reviews_appointment
    FOREIGN KEY (appointment_id) REFERENCES appointments (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_reviews_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_reviews_patient
    FOREIGN KEY (patient_id) REFERENCES patients (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed data

INSERT INTO users (id, name, email, password_hash, phone, role, is_active) VALUES
(1, 'MediCare Admin', 'admin@medicare.in', '$2b$10$okNTapSKif/gX37QA52iy.iXdeT.fd/pegXFDLvahQcEXGHkreRo.', '9876500001', 'ADMIN', 1),
(2, 'Dr. Ananya Rao', 'dr.rao@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500002', 'DOCTOR', 1),
(3, 'Dr. Vikram Khan', 'dr.vikram.khan@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500003', 'DOCTOR', 1),
(4, 'Dr. Meera Iyer', 'dr.meera.iyer@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500004', 'DOCTOR', 1),
(5, 'Dr. Arjun Nair', 'dr.arjun.nair@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500005', 'DOCTOR', 1),
(6, 'Dr. Kavya Shah', 'dr.kavya.shah@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500006', 'DOCTOR', 1),
(7, 'Dr. Rohit Das', 'dr.rohit.das@medicare.in', '$2b$10$Z88qbW/nDBSfRY0MkpR4nucUJmsXQpuNkrE4idW15oVPANT8gfh0S', '9876500007', 'DOCTOR', 1),
(8, 'Priya Sharma', 'priya@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500008', 'PATIENT', 1),
(9, 'Rahul Verma', 'rahul.verma@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500009', 'PATIENT', 1),
(10, 'Aditi Kapoor', 'aditi.kapoor@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500010', 'PATIENT', 1),
(11, 'Sanjay Patel', 'sanjay.patel@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500011', 'PATIENT', 1),
(12, 'Neha Singh', 'neha.singh@medicare.in', '$2b$10$9/YtvawhoOfw.CX1.D0jBuYUnQUje/kzDLeXjwTbFL93gyD3m.kWC', '9876500012', 'PATIENT', 1),
(13, 'MediCare Pharmacy', 'pharma@medicare.in', '$2b$10$gDEySldG360EtehKiu/X5u1EQe8XOTk86pIH9QL1C7Tn6YE6aDA5C', '9876500013', 'PHARMACIST', 1);

INSERT INTO doctors
  (id, user_id, specialization, qualifications, experience_years, consultation_fee, rating, bio, timings, is_available)
VALUES
(1, 2, 'Cardiologist', 'MBBS, MD (General Medicine), DM (Cardiology)', 14, 850.00, 4.90, 'Experienced in preventive cardiology, hypertension, and heart health.', '{"days":["MON","TUE","WED","THU","FRI"],"start":"10:00","end":"17:00","slotMinutes":30,"lunch":["13:00","14:00"]}', 1),
(2, 3, 'Dermatologist', 'MBBS, MD (Dermatology)', 11, 750.00, 4.80, 'Treats common skin, hair, and allergy conditions with a patient-first approach.', '{"days":["MON","TUE","WED","THU","SAT"],"start":"09:30","end":"16:30","slotMinutes":30,"lunch":["13:00","14:00"]}', 1),
(3, 4, 'Pediatrician', 'MBBS, DCH, MD (Pediatrics)', 9, 650.00, 4.90, 'Provides preventive care, vaccinations, and general pediatric consultations.', '{"days":["MON","TUE","WED","THU","FRI","SAT"],"start":"09:00","end":"15:00","slotMinutes":30,"lunch":["12:30","13:30"]}', 1),
(4, 5, 'Orthopedic', 'MBBS, MS (Orthopedics)', 12, 700.00, 4.70, 'Focuses on joint care, sports injuries, and non-operative musculoskeletal treatment.', '{"days":["MON","TUE","WED","FRI","SAT"],"start":"11:00","end":"18:00","slotMinutes":30,"lunch":["14:00","15:00"]}', 1),
(5, 6, 'General Physician', 'MBBS, MD (Family Medicine)', 8, 500.00, 4.80, 'Offers primary care and preventive consultations through a seven-day clinic roster.', '{"days":["MON","TUE","WED","THU","FRI","SAT","SUN"],"start":"09:00","end":"17:00","slotMinutes":30,"lunch":["13:00","14:00"]}', 1),
(6, 7, 'Neurologist', 'MBBS, MD (General Medicine), DM (Neurology)', 10, 900.00, 4.80, 'Experienced in evaluating headaches, nerve disorders, and common neurological symptoms.', '{"days":["MON","WED","THU","FRI","SAT"],"start":"10:00","end":"16:00","slotMinutes":30,"lunch":["13:00","14:00"]}', 1);

INSERT INTO patients
  (id, user_id, age, gender, blood_group, address, allergies, emergency_contact)
VALUES
(1, 8, 29, 'Female', 'O+', 'Andheri East, Mumbai', 'No known drug allergies', '9876500108'),
(2, 9, 42, 'Male', 'B+', 'Indiranagar, Bengaluru', 'Seasonal pollen allergy', '9876500109'),
(3, 10, 34, 'Female', 'A+', 'Adyar, Chennai', 'No known drug allergies', '9876500110'),
(4, 11, 56, 'Male', 'AB+', 'Koregaon Park, Pune', 'Penicillin allergy', '9876500111'),
(5, 12, 23, 'Female', 'A-', 'Salt Lake, Kolkata', 'No known drug allergies', '9876500112');

INSERT INTO medicines
  (id, name, category, description, price, stock, expiry_date, is_active)
VALUES
(1, 'Paracetamol 500 mg', 'Analgesic', 'For short-term relief of pain and fever.', 25.00, 117, DATE_ADD(CURDATE(), INTERVAL 365 DAY), 1),
(2, 'Amoxicillin 500 mg', 'Antibiotic', 'Prescription antibiotic capsules.', 85.00, 47, DATE_ADD(CURDATE(), INTERVAL 300 DAY), 1),
(3, 'Cetirizine 10 mg', 'Antihistamine', 'For relief of common allergy symptoms.', 35.00, 5, DATE_ADD(CURDATE(), INTERVAL 240 DAY), 1),
(4, 'Omeprazole 20 mg', 'Gastrointestinal', 'Capsules for acid-related conditions.', 60.00, 0, DATE_ADD(CURDATE(), INTERVAL 180 DAY), 1),
(5, 'Amlodipine 5 mg', 'Cardiovascular', 'Prescription medicine for blood pressure management.', 55.00, 30, DATE_ADD(CURDATE(), INTERVAL 330 DAY), 1),
(6, 'Metformin 500 mg', 'Diabetes care', 'Prescription medicine for blood glucose management.', 40.00, 90, DATE_ADD(CURDATE(), INTERVAL 280 DAY), 1),
(7, 'Atorvastatin 10 mg', 'Cardiovascular', 'Prescription medicine for cholesterol management.', 110.00, 36, DATE_ADD(CURDATE(), INTERVAL 310 DAY), 1),
(8, 'Azithromycin 500 mg', 'Antibiotic', 'Prescription antibiotic tablets.', 95.00, 22, DATE_ADD(CURDATE(), INTERVAL 270 DAY), 1),
(9, 'Pantoprazole 40 mg', 'Gastrointestinal', 'Tablets for acid-related conditions.', 75.00, 50, DATE_ADD(CURDATE(), INTERVAL 350 DAY), 1),
(10, 'Vitamin D3 60000 IU', 'Supplement', 'High-strength vitamin D3 capsules.', 120.00, 44, DATE_ADD(CURDATE(), INTERVAL 320 DAY), 1),
(11, 'ORS Sachet', 'Rehydration', 'Oral rehydration salts sachet.', 20.00, 100, DATE_ADD(CURDATE(), INTERVAL 420 DAY), 1),
(12, 'Ibuprofen 400 mg', 'Analgesic', 'For short-term relief of pain and inflammation.', 45.00, 72, DATE_ADD(CURDATE(), INTERVAL 260 DAY), 1),
(13, 'Montelukast 10 mg', 'Respiratory', 'Prescription medicine for selected respiratory allergies.', 80.00, 27, DATE_ADD(CURDATE(), INTERVAL 290 DAY), 1),
(14, 'Calcium + Vitamin D3', 'Supplement', 'Calcium and vitamin D3 tablets.', 90.00, 50, DATE_ADD(CURDATE(), INTERVAL 340 DAY), 1),
(15, 'Insulin Glargine Pen', 'Diabetes care', 'Refrigerated prescription insulin pen.', 650.00, 12, DATE_ADD(CURDATE(), INTERVAL 120 DAY), 1),
(16, 'Salbutamol Inhaler', 'Respiratory', 'Metered-dose inhaler for prescribed respiratory care.', 180.00, 18, DATE_ADD(CURDATE(), INTERVAL 230 DAY), 1),
(17, 'Cough Syrup 100 ml', 'Cough and cold', 'Sugar-free cough syrup.', 110.00, 31, DATE_ADD(CURDATE(), INTERVAL 200 DAY), 1),
(18, 'Expired Zinc Sulphate Tablets', 'Supplement', 'Expired stock retained for pharmacist expiry-warning checks.', 30.00, 14, DATE_SUB(CURDATE(), INTERVAL 30 DAY), 1);

INSERT INTO lab_tests (id, name, description, price, turnaround_hours) VALUES
(1, 'CBC', 'Complete blood count.', 450.00, 8),
(2, 'Lipid Profile', 'Measures common blood lipid levels.', 850.00, 24),
(3, 'HbA1c', 'Estimates average blood glucose over recent months.', 650.00, 24),
(4, 'LFT', 'Liver function test panel.', 750.00, 24),
(5, 'Thyroid Profile', 'Thyroid stimulating hormone and related measurements.', 600.00, 24),
(6, 'Vitamin D', 'Measures 25-hydroxy vitamin D levels.', 900.00, 36);

INSERT INTO appointments
  (id, patient_id, doctor_id, appointment_date, slot_time, reason, status, active_slot)
VALUES
(1, 1, 1, DATE_SUB(CURDATE(), INTERVAL 12 DAY), '10:00:00', 'Routine cardiac follow-up.', 'COMPLETED', 1),
(2, 2, 1, DATE_SUB(CURDATE(), INTERVAL 25 DAY), '10:30:00', 'Blood pressure and heart health review.', 'COMPLETED', 1),
(3, 2, 2, DATE_SUB(CURDATE(), INTERVAL 10 DAY), '11:00:00', 'Skin irritation consultation.', 'COMPLETED', 1),
(4, 3, 2, DATE_SUB(CURDATE(), INTERVAL 20 DAY), '11:30:00', 'Seasonal skin allergy review.', 'COMPLETED', 1),
(5, 3, 3, DATE_SUB(CURDATE(), INTERVAL 8 DAY), '09:30:00', 'Pediatric consultation for family member.', 'COMPLETED', 1),
(6, 4, 3, DATE_SUB(CURDATE(), INTERVAL 18 DAY), '10:00:00', 'Routine pediatric follow-up for family member.', 'COMPLETED', 1),
(7, 4, 4, DATE_SUB(CURDATE(), INTERVAL 5 DAY), '14:30:00', 'Knee discomfort review.', 'COMPLETED', 1),
(8, 5, 4, DATE_SUB(CURDATE(), INTERVAL 15 DAY), '15:00:00', 'Shoulder mobility assessment.', 'COMPLETED', 1),
(9, 5, 5, DATE_SUB(CURDATE(), INTERVAL 11 DAY), '10:30:00', 'General health consultation.', 'COMPLETED', 1),
(10, 1, 5, DATE_SUB(CURDATE(), INTERVAL 21 DAY), '11:00:00', 'Preventive health check.', 'COMPLETED', 1),
(11, 1, 6, DATE_SUB(CURDATE(), INTERVAL 7 DAY), '15:00:00', 'Headache assessment.', 'COMPLETED', 1),
(12, 2, 6, DATE_SUB(CURDATE(), INTERVAL 17 DAY), '15:30:00', 'Neurology follow-up consultation.', 'COMPLETED', 1),
(13, 1, 5, CURDATE(), '09:00:00', 'General consultation.', 'CONFIRMED', 1),
(14, 2, 5, CURDATE(), '09:30:00', 'Seasonal allergy consultation.', 'CONFIRMED', 1),
(15, 3, 5, CURDATE(), '10:00:00', 'Routine consultation; later cancelled.', 'CANCELLED', NULL),
(16, 4, 5, CURDATE(), '10:00:00', 'General consultation for an available slot.', 'CONFIRMED', 1),
(17, 5, 5, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:00:00', 'Follow-up consultation.', 'CONFIRMED', 1),
(18, 1, 5, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:30:00', 'General health review.', 'CONFIRMED', 1),
(19, 3, 5, DATE_SUB(CURDATE(), INTERVAL 3 DAY), '15:00:00', 'Missed general consultation.', 'NO_SHOW', 1),
(20, 1, 1, DATE_SUB(CURDATE(), INTERVAL 2 DAY), '11:00:00', 'Completed cardiac follow-up awaiting a review.', 'COMPLETED', 1);

INSERT INTO prescriptions
  (id, appointment_id, doctor_id, patient_id, notes, created_at)
VALUES
(1, 1, 1, 1, 'Follow the treatment plan and maintain a regular follow-up schedule.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 12 DAY)),
(2, 3, 2, 2, 'Use the prescribed treatment as directed and avoid known skin triggers.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 10 DAY)),
(3, 5, 3, 3, 'Complete the prescribed course and arrange a follow-up if symptoms persist.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 8 DAY)),
(4, 7, 4, 4, 'Follow the mobility plan and return for review if discomfort worsens.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 DAY)),
(5, 9, 5, 5, 'Maintain hydration and follow the general wellness advice discussed.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 11 DAY));

INSERT INTO prescription_items
  (prescription_id, medicine_id, dose, frequency, duration, quantity)
VALUES
(1, 1, '500 mg', 'As directed', '3 days', 6),
(1, 9, '40 mg', 'Once daily', '14 days', 14),
(1, 10, '60000 IU', 'Once weekly', '4 weeks', 4),
(2, 3, '10 mg', 'Once daily', '5 days', 5),
(2, 13, '10 mg', 'Once daily', '7 days', 7),
(3, 2, '500 mg', 'As directed', '5 days', 15),
(3, 1, '500 mg', 'As directed', '3 days', 6),
(4, 12, '400 mg', 'As directed', '3 days', 6),
(4, 14, 'One tablet', 'Once daily', '30 days', 30),
(5, 5, '5 mg', 'Once daily', '30 days', 30),
(5, 6, '500 mg', 'As directed', '30 days', 30),
(5, 9, '40 mg', 'Once daily', '14 days', 14);

INSERT INTO orders (id, patient_id, prescription_id, total_amount, status, created_at) VALUES
(1, 1, 1, 125.00, 'DELIVERED', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 6 DAY)),
(2, 2, 2, 115.00, 'PENDING', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 DAY)),
(3, 3, 3, 110.00, 'DELIVERED', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 4 DAY));

INSERT INTO order_items (order_id, medicine_id, qty, price) VALUES
(1, 1, 2, 25.00),
(1, 9, 1, 75.00),
(2, 3, 1, 35.00),
(2, 13, 1, 80.00),
(3, 2, 1, 85.00),
(3, 1, 1, 25.00);

INSERT INTO lab_bookings
  (patient_id, lab_test_id, doctor_id, booking_date, status, report_url)
VALUES
(1, 1, 5, TIMESTAMP(CURDATE(), '10:00:00'), 'BOOKED', NULL),
(2, 2, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:00:00'), 'BOOKED', NULL),
(3, 3, 3, TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 4 DAY), '09:00:00'), 'REPORT_READY', 'https://reports.medicare.invalid/labs/demo-hba1c-report.pdf'),
(4, 4, 4, TIMESTAMP(CURDATE(), '11:00:00'), 'SAMPLE_COLLECTED', NULL);

INSERT INTO reviews
  (appointment_id, doctor_id, patient_id, rating, comment, created_at)
VALUES
(1, 1, 1, 5, 'Clear explanation and thoughtful follow-up.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 11 DAY)),
(2, 1, 2, 5, 'Professional consultation and helpful advice.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 24 DAY)),
(3, 2, 2, 5, 'Careful assessment and practical skin-care guidance.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 9 DAY)),
(4, 2, 3, 4, 'Friendly consultation with clear next steps.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 19 DAY)),
(5, 3, 3, 5, 'Patient and reassuring during the consultation.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY)),
(6, 3, 4, 5, 'Helpful answers and a thorough follow-up plan.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 17 DAY)),
(7, 4, 4, 5, 'Explained the mobility plan in a very clear way.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 4 DAY)),
(8, 4, 5, 4, 'Professional review and useful recovery guidance.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 14 DAY)),
(9, 5, 5, 5, 'Welcoming, thorough, and attentive.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 10 DAY)),
(10, 5, 1, 4, 'Useful preventive advice and a smooth visit.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 20 DAY)),
(11, 6, 1, 5, 'Listened carefully and explained the options.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 6 DAY)),
(12, 6, 2, 5, 'Clear answers and a considerate consultation.', DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 16 DAY));
