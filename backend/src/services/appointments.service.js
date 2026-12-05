const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const { getPaginationParams, paginate } = require('../utils/pagination')
const doctorsRepository = require('../repositories/doctors.repository')
const appointmentsRepository = require('../repositories/appointments.repository')
const {
  dateInMonth,
  daysInMonth,
  formatDate,
  formatTime,
  getSlotsForDate,
  isWorkingDay,
  parseTimings,
} = require('../utils/doctorSchedule')

function isDoctorActive(doctor) {
  return Boolean(Number(doctor.is_available) && Number(doctor.is_active))
}

function toAppointment(appointment) {
  return {
    id: Number(appointment.id),
    patientId: Number(appointment.patient_id),
    doctorId: Number(appointment.doctor_id),
    patientName: appointment.patient_name,
    doctorName: appointment.doctor_name,
    specialization: appointment.specialization,
    date: formatDate(appointment.appointment_date),
    slotTime: formatTime(appointment.slot_time),
    reason: appointment.reason,
    status: appointment.status,
    createdAt: appointment.created_at,
  }
}

function toBookedTimes(bookings) {
  return new Set(bookings.map((booking) => formatTime(booking.slot_time)))
}

function assertValidSlot(timings, date, slotTime, today, currentTime) {
  if (date < today) {
    throw new AppError(400, 'Invalid date/slot.')
  }

  const slots = getSlotsForDate(
    timings,
    date,
    new Set(),
    date === today ? currentTime : undefined,
  )

  if (!slots.some((slot) => slot.time === slotTime)) {
    throw new AppError(400, 'Invalid date/slot.')
  }
}

async function getDoctorSlots(doctorId, date) {
  const doctor = await appointmentsRepository.findScheduleById(doctorId)

  if (!doctor) {
    throw new AppError(404, 'Doctor not found.')
  }

  const clock = await doctorsRepository.getDatabaseClock()
  const today = formatDate(clock.today)

  if (date < today) {
    return { date, slots: [], reason: 'past_date' }
  }

  if (!isDoctorActive(doctor)) {
    return { date, slots: [], reason: 'doctor_unavailable' }
  }

  const timings = parseTimings(doctor.timings)

  if (!isWorkingDay(timings, date)) {
    return { date, slots: [], reason: 'day_off' }
  }

  const bookings = await appointmentsRepository.findBookedSlots(
    doctorId,
    date,
    date,
  )
  const slots = getSlotsForDate(
    timings,
    date,
    toBookedTimes(bookings),
    date === today ? formatTime(clock.clock_time) : undefined,
  )

  return {
    date,
    slots,
    ...(slots.length === 0 ? { reason: 'no_remaining_slots' } : {}),
  }
}

async function getDoctorAvailability(doctorId, month) {
  const doctor = await appointmentsRepository.findScheduleById(doctorId)

  if (!doctor || !isDoctorActive(doctor)) {
    throw new AppError(404, 'Doctor not found.')
  }

  const clock = await doctorsRepository.getDatabaseClock()
  const today = formatDate(clock.today)
  const currentTime = formatTime(clock.clock_time)
  const timings = parseTimings(doctor.timings)
  const startDate = dateInMonth(month, 1)
  const endDate = dateInMonth(month, daysInMonth(month))
  const bookings = await appointmentsRepository.findBookedSlots(
    doctorId,
    startDate,
    endDate,
  )
  const bookingsByDate = new Map()

  for (const booking of bookings) {
    const date = formatDate(booking.appointment_date)
    const times = bookingsByDate.get(date) || new Set()
    times.add(formatTime(booking.slot_time))
    bookingsByDate.set(date, times)
  }

  const days = []
  for (let day = 1; day <= daysInMonth(month); day += 1) {
    const date = dateInMonth(month, day)

    if (date < today) {
      days.push({ date, status: 'past' })
      continue
    }

    if (!isWorkingDay(timings, date)) {
      days.push({ date, status: 'off' })
      continue
    }

    const slots = getSlotsForDate(
      timings,
      date,
      bookingsByDate.get(date) || new Set(),
      date === today ? currentTime : undefined,
    )
    const status = slots.some((slot) => slot.available)
      ? 'available'
      : 'fully_booked'
    days.push({ date, status })
  }

  return { month, days }
}

async function createAppointment(user, input) {
  let appointmentId

  try {
    appointmentId = await withTransaction(async (connection) => {
      let patient

      if (user.role === 'PATIENT') {
        patient = await appointmentsRepository.findPatientByUserIdForBooking(
          user.id,
          connection,
        )

        if (!patient) {
          throw new AppError(404, 'Patient profile not found.')
        }

        if (input.patientId !== undefined && input.patientId !== Number(patient.id)) {
          throw new AppError(403, 'Patients can only book for themselves.')
        }
      } else {
        if (input.patientId === undefined) {
          throw new AppError(400, 'patientId is required for admin bookings.')
        }

        patient = await appointmentsRepository.findPatientByIdForBooking(
          input.patientId,
          connection,
        )

        if (!patient) {
          throw new AppError(404, 'Patient not found or inactive.')
        }
      }

      const doctor = await appointmentsRepository.findBookableDoctorForUpdate(
        input.doctorId,
        connection,
      )

      if (!doctor) {
        throw new AppError(404, 'Doctor not found.')
      }

      if (!isDoctorActive(doctor)) {
        throw new AppError(409, 'Doctor is unavailable.')
      }

      const clock = await doctorsRepository.getDatabaseClock(connection)
      const today = formatDate(clock.today)
      const currentTime = formatTime(clock.clock_time)
      const timings = parseTimings(doctor.timings)
      assertValidSlot(timings, input.date, input.slotTime, today, currentTime)

      const doctorBooking =
        await appointmentsRepository.findActiveDoctorBooking(
          input.doctorId,
          input.date,
          input.slotTime,
          undefined,
          connection,
        )

      if (doctorBooking) {
        throw new AppError(409, 'Slot already booked')
      }

      const patientBooking =
        await appointmentsRepository.findActivePatientBooking(
          patient.id,
          input.date,
          input.slotTime,
          undefined,
          connection,
        )

      if (patientBooking) {
        throw new AppError(
          409,
          'You already have an active appointment at this date and time.',
        )
      }

      return appointmentsRepository.create(
        {
          patientId: patient.id,
          doctorId: input.doctorId,
          date: input.date,
          slotTime: input.slotTime,
          reason: input.reason,
        },
        connection,
      )
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'Slot already booked')
    }

    throw error
  }

  const appointment = await appointmentsRepository.findById(appointmentId)
  return toAppointment(appointment)
}

async function listAppointments(filters, user) {
  const pagination = getPaginationParams(filters)
  const [rows, total] = await Promise.all([
    appointmentsRepository.findMany(filters, user, pagination),
    appointmentsRepository.count(filters, user),
  ])

  return paginate(
    rows.map(toAppointment),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function getTodayQueue(filters, user) {
  const pagination = getPaginationParams(filters)
  const [rows, total] = await Promise.all([
    appointmentsRepository.findTodayQueue(
      user,
      filters.search,
      pagination,
    ),
    appointmentsRepository.countTodayQueue(user, filters.search),
  ])

  return paginate(
    rows.map(toAppointment),
    total,
    pagination.page,
    pagination.limit,
  )
}

function getMutationScope(user, field) {
  if (user.role === 'PATIENT') {
    return { patientUserId: user.id }
  }

  if (field === 'doctor' && user.role === 'DOCTOR') {
    return { doctorUserId: user.id }
  }

  return {}
}

function assertAppointmentIsConfirmed(appointment, action) {
  if (appointment.status === 'COMPLETED') {
    throw new AppError(400, `Completed appointments cannot be ${action}.`)
  }

  if (appointment.status !== 'CONFIRMED') {
    throw new AppError(409, `Only confirmed appointments can be ${action}.`)
  }
}

async function cancelAppointment(id, user) {
  const result = await withTransaction(async (connection) => {
    const appointment = await appointmentsRepository.findForMutation(
      id,
      getMutationScope(user),
      connection,
    )

    if (!appointment) {
      throw new AppError(404, 'Appointment not found.')
    }

    assertAppointmentIsConfirmed(appointment, 'cancelled')
    await appointmentsRepository.findPatientByIdForBooking(
      appointment.patient_id,
      connection,
    )
    await appointmentsRepository.cancel(id, connection)

    return appointmentsRepository.findById(id, connection)
  })

  return toAppointment(result)
}

async function rescheduleAppointment(id, user, input) {
  let result

  try {
    result = await withTransaction(async (connection) => {
      const appointment = await appointmentsRepository.findForMutation(
        id,
        getMutationScope(user),
        connection,
      )

      if (!appointment) {
        throw new AppError(404, 'Appointment not found.')
      }

      assertAppointmentIsConfirmed(appointment, 'rescheduled')
      const patient = await appointmentsRepository.findPatientByIdForBooking(
        appointment.patient_id,
        connection,
      )

      if (!patient) {
        throw new AppError(404, 'Patient not found or inactive.')
      }

      const doctorId = input.doctorId || Number(appointment.doctor_id)
      const doctor = await appointmentsRepository.findBookableDoctorForUpdate(
        doctorId,
        connection,
      )

      if (!doctor) {
        throw new AppError(404, 'Doctor not found.')
      }

      if (!isDoctorActive(doctor)) {
        throw new AppError(409, 'Doctor is unavailable.')
      }

      const clock = await doctorsRepository.getDatabaseClock(connection)
      const today = formatDate(clock.today)
      const currentTime = formatTime(clock.clock_time)
      assertValidSlot(
        parseTimings(doctor.timings),
        input.date,
        input.slotTime,
        today,
        currentTime,
      )

      const doctorBooking =
        await appointmentsRepository.findActiveDoctorBooking(
          doctorId,
          input.date,
          input.slotTime,
          id,
          connection,
        )

      if (doctorBooking) {
        throw new AppError(409, 'Slot already booked')
      }

      const patientBooking =
        await appointmentsRepository.findActivePatientBooking(
          patient.id,
          input.date,
          input.slotTime,
          id,
          connection,
        )

      if (patientBooking) {
        throw new AppError(
          409,
          'You already have an active appointment at this date and time.',
        )
      }

      await appointmentsRepository.reschedule(
        id,
        {
          doctorId,
          date: input.date,
          slotTime: input.slotTime,
          reason:
            input.reason === undefined ? appointment.reason : input.reason,
        },
        connection,
      )

      return appointmentsRepository.findById(id, connection)
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'Slot already booked')
    }

    throw error
  }

  return toAppointment(result)
}

async function updateAppointmentStatus(id, user, status) {
  const result = await withTransaction(async (connection) => {
    const appointment = await appointmentsRepository.findForMutation(
      id,
      getMutationScope(user, 'doctor'),
      connection,
    )

    if (!appointment) {
      throw new AppError(404, 'Appointment not found.')
    }

    if (appointment.status !== 'CONFIRMED') {
      throw new AppError(409, 'Only confirmed appointments can be updated.')
    }

    await appointmentsRepository.updateStatus(id, status, connection)
    return appointmentsRepository.findById(id, connection)
  })

  return toAppointment(result)
}

module.exports = {
  cancelAppointment,
  createAppointment,
  getDoctorAvailability,
  getDoctorSlots,
  getTodayQueue,
  listAppointments,
  rescheduleAppointment,
  updateAppointmentStatus,
}
