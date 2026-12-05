const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const { getPaginationParams, paginate } = require('../utils/pagination')
const appointmentsRepository = require('../repositories/appointments.repository')
const medicinesRepository = require('../repositories/medicines.repository')
const prescriptionsRepository = require('../repositories/prescriptions.repository')
const { formatDate, formatTime } = require('../utils/doctorSchedule')

function assertVisitCanBePrescribed(appointment) {
  if (!appointment) {
    throw new AppError(404, 'Appointment not found.')
  }

  if (!['CONFIRMED', 'COMPLETED'].includes(appointment.status)) {
    throw new AppError(400, 'Prescription requires a confirmed or completed visit.')
  }
}

async function assertActiveMedicines(items, executor) {
  const medicineIds = [...new Set(items.map((item) => item.medicineId))].sort(
    (left, right) => left - right,
  )
  const activeMedicines = await medicinesRepository.findActiveByIds(
    medicineIds,
    executor,
  )
  const activeIds = new Set(activeMedicines.map((medicine) => Number(medicine.id)))

  if (medicineIds.some((id) => !activeIds.has(id))) {
    throw new AppError(400, 'One or more medicines are missing or inactive.')
  }
}

function toSummary(prescription) {
  return {
    id: Number(prescription.id),
    appointmentId: Number(prescription.appointment_id),
    patientId: Number(prescription.patient_id),
    doctorId: Number(prescription.doctor_id),
    patientName: prescription.patient_name,
    doctorName: prescription.doctor_name,
    specialization: prescription.specialization,
    appointment: {
      date: formatDate(prescription.appointment_date),
      slotTime: formatTime(prescription.slot_time),
      status: prescription.appointment_status,
    },
    notes: prescription.notes,
    createdAt: prescription.created_at,
    medicineCount: Number(prescription.medicine_count || 0),
  }
}

async function loadDetails(id, user, executor) {
  const prescription = await prescriptionsRepository.findByIdForUser(
    id,
    user,
    executor,
  )

  if (!prescription) {
    throw new AppError(404, 'Prescription not found.')
  }

  const items = await prescriptionsRepository.findItems(id, executor)

  return {
    id: Number(prescription.id),
    notes: prescription.notes,
    createdAt: prescription.created_at,
    appointment: {
      id: Number(prescription.appointment_id),
      date: formatDate(prescription.appointment_date),
      slotTime: formatTime(prescription.slot_time),
      status: prescription.appointment_status,
      reason: prescription.reason,
    },
    doctor: {
      id: Number(prescription.doctor_id),
      name: prescription.doctor_name,
      specialization: prescription.specialization,
    },
    patient: {
      id: Number(prescription.patient_id),
      name: prescription.patient_name,
    },
    items: items.map((item) => ({
      id: Number(item.id),
      medicineId: Number(item.medicine_id),
      medicineName: item.medicine_name,
      medicineCategory: item.medicine_category,
      medicineActive: Boolean(Number(item.medicine_is_active)),
      dose: item.dose,
      frequency: item.frequency,
      duration: item.duration,
      quantity: Number(item.quantity),
    })),
  }
}

async function createPrescription(doctorUserId, input) {
  try {
    return await withTransaction(async (connection) => {
      const appointment = await appointmentsRepository.findVisitForDoctor(
        input.appointmentId,
        doctorUserId,
        connection,
      )
      assertVisitCanBePrescribed(appointment)

      const existing = await prescriptionsRepository.findVisitPrescription(
        appointment.id,
        connection,
      )

      if (existing) {
        throw new AppError(409, 'A prescription already exists for this appointment.')
      }

      await assertActiveMedicines(input.items, connection)

      const id = await prescriptionsRepository.create(
        {
          appointmentId: appointment.id,
          doctorId: appointment.doctor_id,
          patientId: appointment.patient_id,
          notes: input.notes,
        },
        connection,
      )
      await prescriptionsRepository.createItems(id, input.items, connection)

      return loadDetails(id, { id: doctorUserId, role: 'DOCTOR' }, connection)
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'A prescription already exists for this appointment.')
    }

    throw error
  }
}

async function updatePrescription(id, doctorUserId, input) {
  return withTransaction(async (connection) => {
    const prescription = await prescriptionsRepository.findForDoctorUpdate(
      id,
      doctorUserId,
      connection,
    )

    if (!prescription) {
      throw new AppError(404, 'Prescription not found.')
    }

    if (input.items !== undefined) {
      await assertActiveMedicines(input.items, connection)
    }

    if (Object.prototype.hasOwnProperty.call(input, 'notes')) {
      await prescriptionsRepository.updateNotes(id, input.notes, connection)
    }

    if (input.items !== undefined) {
      await prescriptionsRepository.deleteItems(id, connection)
      await prescriptionsRepository.createItems(id, input.items, connection)
    }

    return loadDetails(
      id,
      { id: doctorUserId, role: 'DOCTOR' },
      connection,
    )
  })
}

async function listPrescriptions(query, user) {
  const pagination = getPaginationParams(query)
  const [total, rows] = await Promise.all([
    prescriptionsRepository.count(query, user),
    prescriptionsRepository.findMany(query, user, pagination),
  ])

  return paginate(rows.map(toSummary), total, pagination.page, pagination.limit)
}

async function getPrescription(id, user) {
  return loadDetails(id, user)
}

module.exports = {
  createPrescription,
  getPrescription,
  listPrescriptions,
  updatePrescription,
}
