# MediCare - Smart Hospital & Pharmacy Management System

A role-based hospital and pharmacy management application. Patients book doctor visits, review prescriptions, order medicines, and book lab tests; staff manage clinical workflows and inventory through a React frontend backed by an Express API and MySQL.

## Technology

- **Frontend:** React 19.3.1, Vite 8.4.0, React Router 7.18.7, Axios, Tailwind CSS 4.3.5, React Hook Form, Recharts, and date-fns.
- **Backend:** Node.js 22.12+ recommended (Vite 8 requires Node.js 20.19+ or 22.12+); Express 5.3.0, mysql2, JWT, bcrypt, Zod, Helmet, CORS, and Morgan.
- **Database:** FreeSQLDatabase-hosted MySQL 5.5.62. Keep schema and SQL compatible with MySQL 5.5; the schema also supports MySQL 8.

## Screenshots

Capture these screens and save the images in [`docs/screenshots/`](./docs/screenshots/):

1. `login.png` — login and demo-account panel
2. `patient-dashboard.png` — patient KPIs and next appointment
3. `doctor-search.png` — doctor search results and filters
4. `booking.png` — appointment date/time selection or confirmation
5. `doctor-queue.png` — doctor’s queue
6. `prescription.png` — prescription details or writing form
7. `pharmacy.png` — medicine catalogue/cart or pharmacist inventory
8. `admin-dashboard.png` — admin KPIs, charts, and overview tables

## 10-minute setup

Prerequisites: Git, Node.js 22.12+ with npm, and an existing hosted MySQL database. The setup scripts do not create or drop databases.

### 1. Clone the project

```powershell
git clone https://github.com/Abhishek2005pal/MediCare-App.git
cd MediCare-App
```

### 2. Configure and restore the backend database

Create `backend/.env` from the example, then fill it with the database credentials and database name already provided by your host. Never commit `.env` files.

```powershell
Copy-Item backend\.env.example backend\.env
npm --prefix backend install
npm --prefix backend run db:check
```

To reset the configured database from `schema.sql` and `seed.sql`, run:

```powershell
npm --prefix backend run db:setup
```

**Warning:** `db:setup` drops every table in the configured database before recreating the schema and demo data. Back up data first and confirm that the configured database is the intended one.

To restore the committed [`database/medicare_dump.sql`](./database/medicare_dump.sql), use a pre-created **empty** database. From Windows Command Prompt (replace the uppercase placeholders; `-p` prompts for the password):

```text
mysql -h HOST -P PORT -u USER -p DATABASE < database/medicare_dump.sql
```

Alternatively, in phpMyAdmin select the empty existing database, open **Import**, choose `database/medicare_dump.sql`, and import it. Do not run `db:setup` and import the dump as consecutive restore steps. `db:check` can report a missing `users` table before the first restore.

### 3. Start the backend

In a terminal from the repository root:

```powershell
npm --prefix backend run dev
```

The API listens on **http://localhost:5000** by default. Keep this terminal running.

### 4. Configure and start the frontend

In a second terminal:

```powershell
Copy-Item frontend\.env.example frontend\.env
npm --prefix frontend install
npm --prefix frontend run dev
```

The frontend listens on **http://localhost:5173**. The example `VITE_API_URL` points to `http://localhost:5000/api`; update it if the backend port changes.

## Demo logins

| Role | Email | Password |
|---|---|---|
| Admin | `admin@medicare.in` | `admin123` |
| Doctor | `dr.rao@medicare.in` | `doctor123` |
| Patient | `priya@medicare.in` | `patient123` |
| Pharmacist | `pharma@medicare.in` | `pharma123` |

These accounts are inserted by the seed. Patients can register through the public registration page; registration always creates a patient account. Doctor, pharmacist, and admin accounts are provisioned by seed or an administrator, not by public registration.

## Features

- **Patient:** dashboard, doctor search and profiles, live availability and appointment booking, appointment management, prescriptions, medicine catalogue/cart/orders, lab tests/bookings/reports, and profile management.
- **Doctor:** dashboard, own appointment queue, visit status updates, prescriptions, lab-test orders, and profile/timing management.
- **Pharmacist:** medicine and stock management, low-stock/expiry visibility, and order fulfilment.
- **Admin:** overview KPIs/charts/exports, doctor and patient management, appointments, prescriptions, orders, medicines, and lab tests.
- Role-based JWT authentication, server-side validation, paginated/searchable lists, loading/error/empty states, and JSON API errors.

## Business rules (R1-R10)

| Rule | Enforcement |
|---|---|
| **R1 — No double booking** | Appointment service checks the slot; the unique `(doctor_id, appointment_date, slot_time, active_slot)` key prevents races. Cancelled appointments set `active_slot` to `NULL`. Conflicts return 409. |
| **R2 — Valid date and schedule** | Backend checks the database date/time, doctor’s working days, clinic timings, and available slots. Invalid or past slots are rejected. |
| **R3 — Cancel/reschedule constraints** | Completed appointments cannot be changed. The service also prevents a patient from having another active appointment at the same date and time. |
| **R4 — Safe stock changes** | Ordering locks medicine rows with `SELECT ... FOR UPDATE`, checks availability and expiry, and decrements stock transactionally. Stock cannot go negative. |
| **R5 — Prescription ownership** | Doctors can write/update prescriptions only for their own eligible visits; a unique appointment key allows at most one prescription per visit. |
| **R6 — Patient/doctor privacy** | Appointment, prescription, order, and lab-booking queries are scoped to the authenticated user or doctor from the JWT. |
| **R7 — Account validation** | Zod validates required fields, email, 10-digit phone, and minimum password length; the database enforces unique email and duplicate conflicts return 409. |
| **R8 — Expired medicines** | Ordering queries and stock updates reject expired medicines; expiry information is surfaced to pharmacy staff. |
| **R9 — Deactivated doctors** | Search and booking require an active user and available doctor. Existing appointments remain in history if a doctor is deactivated. |
| **R10 — List behavior** | List endpoints validate `page` and `limit` and support case-insensitive partial-match search where applicable. |

## Important edge cases

- **Two patients book the same slot simultaneously:** the transaction/service check and unique active-slot key allow only one booking; the other receives a slot conflict.
- **Doctor deactivated after a booking exists:** the doctor is hidden from new searches and bookings; existing appointments are retained and are not silently cancelled.
- **Medicine used in a prescription is deleted:** deletion is soft (`is_active = 0`), preserving prescription/order history and foreign-key references.
- **Account deletion with history:** deactivate the account; do not hard-delete users with historical records.

## API overview

All endpoints are under `/api`. Protected requests use `Authorization: Bearer <token>`. Errors use JSON with `message`, `status`, and `timestamp`.

- `/health` — API health check.
- `/auth` — patient registration, login, and authenticated `GET /me`; logout is client-side token removal.
- `/profile` — update profile and password.
- `/doctors` — searchable doctors, specializations, profiles, availability, slots, and reviews.
- `/appointments` — list/book/cancel/reschedule appointments and update visit status; `/doctor/queue/today` provides the staff queue.
- `/prescriptions` — list, view, create, and update prescriptions.
- `/medicines` and `/orders` — medicine catalogue/stock and medicine orders/fulfilment.
- `/lab-tests` and `/lab-bookings` — test catalogue, bookings, status progression, and reports.
- `/dashboard/{patient,doctor,pharmacist,admin}` — role-specific dashboard data.
- `/admin` and `/admin/doctors` — admin records, status management, and CSV export.

API requests are available in the [Postman collection](./docs/medicare.postman_collection.json); the database relationships are shown in the [ER diagram](./docs/er-diagram.md).

## Folder structure

```text
MediCare-App/
├── backend/
│   ├── src/
│   │   ├── config/ controllers/ middleware/ repositories/
│   │   ├── routes/ services/ utils/
│   ├── scripts/
│   └── .env.example
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   └── medicare_dump.sql
├── docs/
│   ├── PROJECT_SPEC.md
│   ├── medicare.postman_collection.json
│   ├── er-diagram.md
│   └── screenshots/
└── frontend/
    └── src/ (api, components, context, hooks, layouts, pages, routes, utils)
```

## Known limitations

- FreeSQLDatabase has a small storage limit and few connections; the backend pool is intentionally kept small.
- Payments, SMS/email delivery, and video consultations are not implemented. Lab reports are demo/stored URLs, not a real laboratory integration.
- Seeded demo users and records are for evaluation only. Change demo credentials and JWT configuration before any real deployment.
- The schema installer is destructive to tables in the selected database; it never creates or drops the database itself.
