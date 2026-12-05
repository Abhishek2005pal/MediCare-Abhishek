export const ROLE_HOME = {
  PATIENT: '/patient/dashboard',
  DOCTOR: '/doctor/dashboard',
  ADMIN: '/admin/dashboard',
  PHARMACIST: '/pharmacy/dashboard',
}

export const ROLE_LABEL = {
  PATIENT: 'Patient',
  DOCTOR: 'Doctor',
  ADMIN: 'Administrator',
  PHARMACIST: 'Pharmacist',
}

export const ROLE_MENUS = {
  PATIENT: [
    { label: 'Dashboard', path: '/patient/dashboard', icon: 'D' },
    { label: 'My Appointments', path: '/patient/appointments', icon: 'A' },
    { label: 'Find Doctors', path: '/patient/doctors', icon: 'D' },
    { label: 'Prescriptions', path: '/patient/prescriptions', icon: 'P' },
    { label: 'Lab Tests', path: '/patient/lab-tests', icon: 'L' },
    { label: 'Pharmacy', path: '/patient/pharmacy', icon: 'M' },
    { label: 'Orders', path: '/patient/orders', icon: 'O' },
    { label: 'Profile', path: '/patient/profile', icon: 'U' },
  ],
  DOCTOR: [
    { label: 'Dashboard', path: '/doctor/dashboard', icon: 'D' },
    { label: "Today's Queue", path: '/doctor/queue', icon: 'Q' },
    { label: 'Appointments', path: '/doctor/appointments', icon: 'A' },
    { label: 'Profile', path: '/doctor/profile', icon: 'U' },
  ],
  PHARMACIST: [
    { label: 'Dashboard', path: '/pharmacy/dashboard', icon: 'D' },
    { label: 'Medicines', path: '/pharmacy/medicines', icon: 'M' },
    { label: 'Orders', path: '/pharmacy/orders', icon: 'O' },
    { label: 'Profile', path: '/pharmacy/profile', icon: 'U' },
  ],
  ADMIN: [
    { label: 'Overview', path: '/admin/dashboard', icon: 'D' },
    { label: 'Doctors', path: '/admin/doctors', icon: 'D' },
    { label: 'Patients', path: '/admin/patients', icon: 'P' },
    { label: 'Appointments', path: '/admin/appointments', icon: 'A' },
    { label: 'Prescriptions', path: '/admin/prescriptions', icon: 'R' },
    { label: 'Medicines', path: '/admin/medicines', icon: 'M' },
    { label: 'Lab Tests', path: '/admin/lab-tests', icon: 'L' },
    { label: 'Orders', path: '/admin/orders', icon: 'O' },
    { label: 'Profile', path: '/admin/profile', icon: 'U' },
  ],
}
