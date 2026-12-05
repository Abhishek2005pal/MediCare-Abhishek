# MediCare ER Diagram

```mermaid
erDiagram
    users {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar phone
        enum role
        boolean is_active
        timestamp created_at
        datetime updated_at "nullable"
    }

    doctors {
        int id PK
        int user_id FK,UK
        varchar specialization
        varchar qualifications
        smallint experience_years
        decimal consultation_fee
        decimal rating
        text bio
        text timings
        boolean is_available
        timestamp created_at
        datetime updated_at "nullable"
    }

    patients {
        int id PK
        int user_id FK,UK
        tinyint age
        varchar gender
        varchar blood_group
        text address
        text allergies
        varchar emergency_contact
        timestamp created_at
        datetime updated_at "nullable"
    }

    appointments {
        int id PK
        int patient_id FK
        int doctor_id FK
        date appointment_date
        time slot_time
        text reason
        enum status
        tinyint active_slot
        timestamp created_at
        datetime updated_at "nullable"
    }

    prescriptions {
        int id PK
        int appointment_id FK,UK
        int doctor_id FK
        int patient_id FK
        text notes
        timestamp created_at
        datetime updated_at "nullable"
    }

    prescription_items {
        int id PK
        int prescription_id FK
        int medicine_id FK
        varchar dose
        varchar frequency
        varchar duration
        int quantity
        timestamp created_at
        datetime updated_at "nullable"
    }

    medicines {
        int id PK
        varchar name
        varchar category
        text description
        decimal price
        int stock
        date expiry_date
        boolean is_active
        timestamp created_at
        datetime updated_at "nullable"
    }

    orders {
        int id PK
        int patient_id FK
        int prescription_id FK
        decimal total_amount
        enum status
        timestamp created_at
        datetime updated_at "nullable"
    }

    order_items {
        int id PK
        int order_id FK
        int medicine_id FK
        int qty
        decimal price
        timestamp created_at
    }

    lab_tests {
        int id PK
        varchar name
        text description
        decimal price
        smallint turnaround_hours
        timestamp created_at
        datetime updated_at "nullable"
    }

    lab_bookings {
        int id PK
        int patient_id FK
        int lab_test_id FK
        int doctor_id FK
        datetime booking_date
        enum status
        varchar report_url
        timestamp created_at
        datetime updated_at "nullable"
    }

    reviews {
        int id PK
        int appointment_id FK,UK
        int doctor_id FK
        int patient_id FK
        tinyint rating
        text comment
        timestamp created_at
    }

    users ||--o| doctors : "doctor profile"
    users ||--o| patients : "patient profile"
    patients ||--o{ appointments : books
    doctors ||--o{ appointments : attends
    appointments ||--o| prescriptions : has
    doctors ||--o{ prescriptions : writes
    patients ||--o{ prescriptions : receives
    prescriptions ||--o{ prescription_items : contains
    medicines ||--o{ prescription_items : prescribed
    patients ||--o{ orders : places
    prescriptions o|--o{ orders : "may be based on"
    orders ||--o{ order_items : contains
    medicines ||--o{ order_items : includes
    patients ||--o{ lab_bookings : books
    lab_tests ||--o{ lab_bookings : requested
    doctors o|--o{ lab_bookings : orders
    doctors ||--o{ reviews : receives
    patients ||--o{ reviews : writes
    appointments ||--o| reviews : reviewed
```

`appointments.active_slot` is `1` for every non-cancelled appointment and `NULL` when cancelled. Its unique key with doctor, date, and time allows a cancelled slot to be booked again.
