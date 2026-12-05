const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const { getPaginationParams, paginate } = require('../utils/pagination')
const adminRepository = require('../repositories/admin.repository')
const doctorsRepository = require('../repositories/doctors.repository')
const doctorsService = require('./doctors.service')

function toPatient(patient) {
  return {
    id: Number(patient.id),
    userId: Number(patient.user_id),
    name: patient.name,
    email: patient.email,
    phone: patient.phone,
    isActive: Boolean(Number(patient.is_active)),
    age: patient.age === null ? null : Number(patient.age),
    gender: patient.gender,
    bloodGroup: patient.blood_group,
    createdAt: patient.created_at,
  }
}

function toAdminDoctor(doctor) {
  return {
    id: Number(doctor.id),
    userId: Number(doctor.user_id),
    name: doctor.name,
    email: doctor.email,
    phone: doctor.phone,
    specialization: doctor.specialization,
    qualifications: doctor.qualifications,
    experience: Number(doctor.experience_years),
    fee: Number(doctor.consultation_fee),
    rating: Number(doctor.rating),
    isActive: Boolean(Number(doctor.is_active)),
    isAvailable: Boolean(Number(doctor.is_available)),
  }
}

async function listPatients(query, adminUserId) {
  const pagination = getPaginationParams(query)
  const [total, rows] = await Promise.all([
    adminRepository.countPatients(query.search, adminUserId),
    adminRepository.findPatients(query.search, adminUserId, pagination),
  ])

  return paginate(
    rows.map(toPatient),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function updatePatientStatus(id, isActive) {
  const patient = await withTransaction(async (connection) => {
    const existing = await adminRepository.findPatientById(
      id,
      connection,
      true,
    )

    if (!existing) {
      throw new AppError(404, 'Patient not found.')
    }

    if (Boolean(Number(existing.is_active)) !== isActive) {
      const updated = await adminRepository.setPatientActive(
        id,
        isActive,
        connection,
      )

      if (!updated) {
        throw new AppError(409, 'Patient status changed. Please retry.')
      }
    }

    return adminRepository.findPatientById(id, connection)
  })

  return toPatient(patient)
}

async function listDoctors(query, adminUserId) {
  const pagination = getPaginationParams(query)
  const [total, rows] = await Promise.all([
    doctorsRepository.countAdminDoctors(query.search, adminUserId),
    doctorsRepository.findAdminDoctors(query.search, adminUserId, pagination),
  ])

  return paginate(
    rows.map(toAdminDoctor),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function updateDoctorStatus(id, isActive) {
  const doctor = await doctorsService.updateDoctorStatus(id, isActive)
  return {
    ...doctor,
    id: Number(doctor.id),
    isActive: Boolean(Number(doctor.is_active)),
    isAvailable: Boolean(Number(doctor.is_available)),
  }
}

function csvCell(value) {
  if (value === null || value === undefined) return ''
  let text = String(value)

  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`
  }

  return `"${text.replace(/"/g, '""')}"`
}

const EXPORT_FIELDS = {
  appointments: [
    ['id', 'Appointment ID'],
    ['appointment_date', 'Date'],
    ['slot_time', 'Time'],
    ['patient_name', 'Patient'],
    ['doctor_name', 'Doctor'],
    ['status', 'Status'],
    ['reason', 'Reason'],
  ],
  patients: [
    ['id', 'Patient ID'],
    ['name', 'Name'],
    ['email', 'Email'],
    ['phone', 'Phone'],
    ['is_active', 'Active'],
    ['created_at', 'Registered at'],
  ],
  orders: [
    ['id', 'Order ID'],
    ['patient_name', 'Patient'],
    ['patient_email', 'Email'],
    ['total_amount', 'Total amount'],
    ['status', 'Status'],
    ['created_at', 'Created at'],
  ],
}

async function exportCsv(type, adminUserId) {
  const fields = EXPORT_FIELDS[type]
  if (!fields) {
    throw new AppError(400, 'Unsupported export type.')
  }

  const rows = await adminRepository.findExportRows(type, adminUserId)
  const lines = [
    fields.map(([, heading]) => csvCell(heading)).join(','),
    ...rows.map((row) =>
      fields.map(([field]) => csvCell(row[field])).join(','),
    ),
  ]

  return lines.join('\r\n')
}

module.exports = {
  exportCsv,
  listDoctors,
  listPatients,
  updateDoctorStatus,
  updatePatientStatus,
}
