const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const appointmentsRepository = require('../repositories/appointments.repository')
const labBookingsRepository = require('../repositories/labBookings.repository')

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

module.exports = { orderLabBooking }
