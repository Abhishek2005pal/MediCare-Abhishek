# MediCare - Smart Hospital & Pharmacy Management System

## Overview
TODO

## Requirements
TODO

## Installation
TODO

## Running locally
TODO

## Testing
Start the backend against a locally seeded database in one terminal:

```powershell
npm --prefix backend run dev
```

In another terminal, run the concurrent booking check:

```powershell
npm --prefix backend run test:booking-race
```

The script selects an available slot for the demo doctor and sends two bookings at once using two seeded patient accounts. It creates one appointment in the local database. To choose another doctor, set `TEST_DOCTOR_ID` before running the script.

## Business-rule edge cases
- Concurrent attempts for the same doctor, date, and slot are serialized and protected by the unique active-slot index. One request succeeds; the other receives `409 Slot already booked`.
- Deactivating a doctor does not delete or cancel existing appointments. The doctor is excluded from new searches and bookings; existing appointment history remains.
- Medicines referenced by prescriptions must be soft-deleted so prescription history remains readable.
- Accounts with history must be deactivated rather than hard-deleted.
