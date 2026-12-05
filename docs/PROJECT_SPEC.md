Save this whole message as /CLAUDE.md and /docs/PROJECT_SPEC.md, and re-read it before every task.

You are my senior full-stack engineer. We are building "MediCare - Smart Hospital & Pharmacy Management System" for a skill evaluation. Quality, clean code and correct logic matter more than extra features. Do not invent features that contradict this spec.

STACK (fixed)
- Frontend: React (Vite), React Router, Axios, Tailwind CSS, React Hook Form, Recharts, date-fns.
- Backend: Node.js + Express, mysql2 (raw SQL, connection pool with connectionLimit 5), jsonwebtoken, bcrypt, zod, cors, dotenv, helmet, morgan. Swagger is a bonus.
- Database: hosted MySQL only (FreeSQLDatabase, 5 MB limit, few connections, MySQL 5.5.62 and 8 compatible). The database must already exist; setup scripts only manage tables. Keep the schema portable: store JSON as TEXT, never store files in the DB (store URLs/filenames only).
- Configure the hosted credentials in `backend/.env` from `.env.example`. Run `npm run db:check` from `backend/` to inspect the connection. For a fresh reset, `npm run db:setup` drops every table in the configured database before seeding; alternatively, select the existing database in phpMyAdmin and import `database/medicare_dump.sql`.

FOLDER STRUCTURE (must follow exactly)
medicare/
  README.md
  .gitignore            (node_modules, dist, build, .env, IDE files)
  frontend/             (React app)
  backend/              (src/routes, controllers, services, repositories, middleware, utils, config; plus .env.example)
  database/             (schema.sql, seed.sql, medicare_dump.sql)
  docs/                 (PROJECT_SPEC.md, Postman collection, ER diagram)

GOLDEN RULES
1. NO hard-coded data in the frontend. Every list, count, fee, chart and slot comes from a real API backed by MySQL. If a doctor's fee changes in the DB, the UI must show it. If an appointment is deleted in the DB, dashboard counts must change.
2. Frontend never talks to the DB. Request flow: Route -> auth middleware (JWT) -> role middleware -> controller -> service (business rules) -> repository -> DB -> JSON.
3. All business rules and validation are enforced on the BACKEND (frontend validation is extra, never the only check).
4. Error responses are always JSON: { message, status, timestamp }. No token = 401. Wrong role = 403. Duplicate/conflict = 409. Bad input = 400.
5. Every list API supports pagination (page, limit; default 10) and case-insensitive partial-match search.
6. Never commit .env. Commit .env.example. Passwords are bcrypt-hashed, never plain text.

ROLES: PATIENT, DOCTOR, PHARMACIST, ADMIN. JWT payload contains id, email, role. Frontend stores the token (localStorage) and sends Authorization: Bearer <token>.
Permissions:
- Register: patient only (public). Doctor/Pharmacist/Admin are created by Admin or by seed. Login/logout/profile: all roles.
- Search doctors, view profile and slots: Patient, Admin.
- Book / cancel / reschedule appointment: Patient (own only), Admin (any).
- Today's queue, mark Complete / No-show: Doctor (own), Admin.
- Write/edit prescription (linked to visit): Doctor (own patients' visits), Admin (view). Patient views own only.
- Manage medicines and stock (add, update, low-stock alert): Pharmacist, Admin. Patient can only order.
- View/fulfil medicine orders: Patient (own), Pharmacist, Admin.
- Book lab test / view status: Patient; Doctor can order a test; Admin manages.
- Manage doctors and patients (CRUD, activate/deactivate), admin dashboard, reports, export: Admin only.
- A patient must NEVER see another patient's data; a doctor sees only their own queue/patients. Scope queries by JWT user id.

DEMO ACCOUNTS (seed these)
admin@medicare.in / admin123 ; dr.rao@medicare.in / doctor123 ; priya@medicare.in / patient123 ; pharma@medicare.in / pharma123

DATABASE TABLES (minimum; I may add reviews, notifications)
- users: id PK, name, email UNIQUE, password_hash, phone, role ENUM('ADMIN','DOCTOR','PATIENT','PHARMACIST'), is_active, created_at, updated_at
- doctors: id PK, user_id FK->users (1:1), specialization, qualifications, experience_years, consultation_fee, rating DECIMAL, bio, timings TEXT(JSON), is_available. Index on specialization.
- patients: id PK, user_id FK->users (1:1), age, gender, blood_group, address, allergies, emergency_contact
- appointments: id PK, patient_id FK, doctor_id FK, appointment_date DATE, slot_time TIME, reason TEXT, status ENUM('CONFIRMED','COMPLETED','CANCELLED','NO_SHOW'), created_at. Prevent double-booking at DB level: UNIQUE(doctor_id, appointment_date, slot_time) must apply only while status != CANCELLED. Index on (doctor_id, appointment_date).
- prescriptions: id PK, appointment_id FK UNIQUE (max 1 per appointment), doctor_id FK, patient_id FK, notes (advice), created_at
- prescription_items: id PK, prescription_id FK (ON DELETE CASCADE), medicine_id FK, dose, frequency, duration, quantity
- medicines: id PK, name, category, description, price, stock INT (>= 0), expiry_date, is_active (soft delete). Low stock = stock < 10.
- orders: id PK, patient_id FK, prescription_id FK NULL, total_amount, status ENUM('PENDING','DELIVERED','CANCELLED'), created_at
- order_items: id PK, order_id FK, medicine_id FK, qty, price
- lab_tests: id PK, name, description, price, turnaround_hours
- lab_bookings: id PK, patient_id FK, lab_test_id FK, booking_date, status ENUM('BOOKED','SAMPLE_COLLECTED','REPORT_READY'), report_url NULL (also store which doctor ordered it, nullable)
- reviews (optional): id PK, doctor_id FK, patient_id FK, rating 1-5, comment, created_at (only after a completed visit)

BUSINESS RULES (backend)
R1 Same doctor+date+slot cannot be booked twice (DB unique + service check) -> 409 "Slot already booked".
R2 No booking in the past, on doctor's weekly off, or outside timings -> 400 "Invalid date/slot".
R3 Cannot cancel/reschedule a COMPLETED appointment; a patient cannot hold two active appointments at the same date+time with different doctors -> 400/409.
R4 Stock never negative; ordering more than stock fails with "Only X left in stock" (stock 0 = clear out-of-stock message). Use a DB transaction with SELECT ... FOR UPDATE.
R5 Prescription only for an existing appointment that belongs to that doctor; one per appointment -> 403/404.
R6 Patient sees only own appointments/Rx/orders/lab bookings; doctor only own queue/patients.
R7 Unique email (409); phone = 10 digits (Indian format); password >= 6 chars; valid email.
R8 Expired medicines (expiry_date < today) cannot be ordered; show warning/badge to pharmacist.
R9 Deactivated doctor (is_available=false or user inactive) disappears from search and cannot be booked.
R10 All lists paginated; search is case-insensitive partial match.
Validation: required fields, email/phone/date formats, numbers >= 0, quantity >= 1, rating 1-5.
Edge cases to handle AND document in README: two patients booking the same slot at the same moment; doctor deactivated after bookings exist; medicine used in a prescription gets deleted (use soft delete); account deletion vs appointment history (deactivate, never hard delete users with history).

SCREENS (frontend, responsive mobile+desktop, every screen has loading, empty and error states, toasts, form errors, 404 page)
- Login + role selection (role cards + email/password + demo account hint), Register (name, email, password, phone; role = Patient only), redirect by role after login, logout clears token.
- Patient: dashboard (KPI: upcoming appointments, active prescriptions, lab reports ready, medicine spend this month; next appointment card with View/Reschedule/Cancel; quick actions; recent visits table), Find Doctors, Booking flow, My Appointments, My Prescriptions, Pharmacy + cart, Lab Tests, Profile.
- Doctor: dashboard, Today's Queue, Write Prescription (incl. order lab test), profile/timings/fees.
- Pharmacist: medicine CRUD, low-stock alerts, order fulfilment (Pending -> Delivered).
- Admin: overview (KPIs: total patients, doctors, today's appointments, revenue; bar chart appointments last 7 days; donut patients by department; tables: latest appointments, low-stock medicines, recent registrations; CSV export), manage doctors/patients/appointments/prescriptions/orders/medicines/lab tests.

SEED DATA MINIMUMS: 12+ users (1 admin, 5 doctors, 5 patients, 1 pharmacist, incl. demo accounts); 5-6 doctors (Cardiologist, Dermatologist, Pediatrician, Orthopedic, General Physician, Neurologist) with 2-3 reviews each; 15+ medicines (incl. at least 1 low-stock and 1 out-of-stock); 10+ appointments with mixed statuses (some today, some past COMPLETED, at least 1 CANCELLED); 6+ lab tests (CBC, Lipid Profile, HbA1c, LFT, Thyroid, Vitamin D); 3+ prescriptions linked to COMPLETED appointments with 2-4 medicines each.

OUT OF SCOPE: real payments, real SMS/email, video consultation, AI diagnosis (simulate with a button if needed).

WORKING STYLE: build only what each prompt asks, run and test it, explain what you ran, and tell me the git commit message to use. Reply "Spec saved" and list the folders you created.
