const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const { getPaginationParams, paginate } = require('../utils/pagination')
const appointmentsRepository = require('../repositories/appointments.repository')
const patientsRepository = require('../repositories/patients.repository')
const labBookingsRepository = require('../repositories/labBookings.repository')

function toLabBooking(booking) {
  return {
    id: Number(booking.id),
    patientId: Number(booking.patient_id),
    patientName: booking.patient_name,
    doctorId: booking.doctor_id === null ? null : Number(booking.doctor_id),
    doctorName: booking.doctor_name || null,
    labTestId: Number(booking.lab_test_id),
    labTestName: booking.lab_test_name,
    price: Number(booking.lab_test_price),
    turnaroundHours: Number(booking.turnaround_hours),
    bookingDate: booking.booking_date,
    status: booking.status,
    reportUrl: booking.report_url,
  }
}

async function orderLabBooking(doctorUserId, input) {
  return withTransaction(async (connection) => {
    const appointment = await appointmentsRepository.findVisitForDoctor(
      input.appointmentId,
      doctorUserId,
      connection,
    )

    if (!appointment) {
      throw new AppError(404, 'Appointment not found.')
    }

    if (!['CONFIRMED', 'COMPLETED'].includes(appointment.status)) {
      throw new AppError(400, 'Lab tests require a confirmed or completed visit.')
    }

    const labTest = await labBookingsRepository.findTestById(
      input.labTestId,
      connection,
    )

    if (!labTest) {
      throw new AppError(404, 'Lab test not found.')
    }

    const id = await labBookingsRepository.create(
      {
        patientId: appointment.patient_id,
        doctorId: appointment.doctor_id,
        labTestId: labTest.id,
      },
      connection,
    )

    const booking = await labBookingsRepository.findById(id, connection)

    return {
      id: Number(booking.id),
      patientId: Number(booking.patient_id),
      doctorId: Number(booking.doctor_id),
      labTest: {
        id: Number(booking.lab_test_id),
        name: booking.lab_test_name,
        price: Number(booking.lab_test_price),
        turnaroundHours: Number(booking.turnaround_hours),
      },
      bookingDate: booking.booking_date,
      status: booking.status,
    }
  })
}

async function createPatientLabBooking(patientUserId, input) {
  return withTransaction(async (connection) => {
    const patient = await patientsRepository.findByUserId(
      patientUserId,
      connection,
    )

    if (!patient) {
      throw new AppError(404, 'Patient profile not found.')
    }

    if (await labBookingsRepository.isDateInPast(input.bookingDate, connection)) {
      throw new AppError(400, 'Booking date cannot be in the past.')
    }

    const labTest = await labBookingsRepository.findTestById(
      input.labTestId,
      connection,
    )

    if (!labTest) {
      throw new AppError(404, 'Lab test not found.')
    }

    const id = await labBookingsRepository.createScheduled(
      {
        patientId: patient.id,
        labTestId: labTest.id,
        bookingDate: input.bookingDate,
      },
      connection,
    )
    const booking = await labBookingsRepository.findById(id, connection)

    return {
      id: Number(booking.id),
      patientId: Number(booking.patient_id),
      labTest: {
        id: Number(booking.lab_test_id),
        name: booking.lab_test_name,
        price: Number(booking.lab_test_price),
        turnaroundHours: Number(booking.turnaround_hours),
      },
      bookingDate: booking.booking_date,
      status: booking.status,
      reportUrl: booking.report_url,
    }
  })
}

async function listLabBookings(query, user) {
  const pagination = getPaginationParams(query)
  const [total, rows] = await Promise.all([
    labBookingsRepository.count(query, user),
    labBookingsRepository.findMany(query, user, pagination),
  ])

  return paginate(
    rows.map(toLabBooking),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function updateLabBookingStatus(id, adminUserId, status) {
  return withTransaction(async (connection) => {
    const booking = await labBookingsRepository.findForAdminUpdate(
      id,
      adminUserId,
      connection,
    )

    if (!booking) {
      throw new AppError(404, 'Lab booking not found.')
    }

    const nextStatuses = {
      BOOKED: 'SAMPLE_COLLECTED',
      SAMPLE_COLLECTED: 'REPORT_READY',
    }

    if (nextStatuses[booking.status] !== status) {
      throw new AppError(
        409,
        'Lab booking status must progress from BOOKED to SAMPLE_COLLECTED to REPORT_READY.',
      )
    }

    const reportUrl =
      status === 'REPORT_READY' ? `/api/lab-bookings/${id}/report` : null
    const updated = await labBookingsRepository.updateStatus(
      id,
      booking.status,
      status,
      reportUrl,
      connection,
    )

    if (!updated) {
      throw new AppError(409, 'Lab booking status changed. Please retry.')
    }

    return toLabBooking(
      await labBookingsRepository.findById(id, connection),
    )
  })
}

async function getLabReport(id, user) {
  const booking = await labBookingsRepository.findReportForUser(id, user)

  if (!booking) {
    throw new AppError(404, 'Lab booking not found.')
  }

  if (booking.status !== 'REPORT_READY' || !booking.report_url) {
    throw new AppError(409, 'Lab report is not ready.')
  }

  return booking
}

function escapePdfText(value) {
  return String(value ?? '')
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/([\\()])/g, '\\$1')
}

function createLabReportPdf(booking) {
  const lines = [
    'MediCare - Laboratory Report',
    `Report ID: ${booking.id}`,
    `Patient: ${booking.patient_name}`,
    `Test: ${booking.lab_test_name}`,
    `Booking date: ${booking.booking_date}`,
    'Status: REPORT_READY',
    'Generated report placeholder; diagnostic results are not included.',
  ]
  const stream = lines
    .map(
      (line, index) =>
        `BT /F1 12 Tf 50 ${780 - index * 24} Td (${escapePdfText(line)}) Tj ET`,
    )
    .join('\n')
    .concat('\n')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(stream, 'ascii')} >>\nstream\n${stream}endstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, 'ascii'))
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  })

  const xrefOffset = Buffer.byteLength(pdf, 'ascii')
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`

  return Buffer.from(pdf, 'ascii')
}

module.exports = {
  createLabReportPdf,
  createPatientLabBooking,
  getLabReport,
  listLabBookings,
  orderLabBooking,
  updateLabBookingStatus,
}
