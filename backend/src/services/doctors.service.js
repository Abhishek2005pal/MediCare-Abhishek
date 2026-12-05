const bcrypt = require('bcrypt')
const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const { getPaginationParams, paginate } = require('../utils/pagination')
const {
  addDays,
  formatDate,
  formatTime,
  getSlotsForDate,
  parseTimings,
} = require('../utils/doctorSchedule')
const doctorsRepository = require('../repositories/doctors.repository')
const patientsRepository = require('../repositories/patients.repository')
const usersRepository = require('../repositories/users.repository')

const BCRYPT_COST = 10
const SYMPTOM_SPECIALIZATIONS = new Map([
  ['fever', ['General Physician']],
  ['cold', ['General Physician']],
  ['chest pain', ['Cardiologist']],
  ['rash', ['Dermatologist']],
  ['acne', ['Dermatologist']],
  ['child', ['Pediatrician']],
  ['vaccination', ['Pediatrician']],
  ['bone pain', ['Orthopedic']],
  ['joint pain', ['Orthopedic']],
  ['headache', ['Neurologist']],
  ['migraine', ['Neurologist']],
])

function createBookingMap(bookings) {
  const byDoctor = new Map()

  for (const booking of bookings) {
    const doctorId = Number(booking.doctor_id)
    const date = formatDate(booking.appointment_date)
    const doctorBookings = byDoctor.get(doctorId) || new Map()
    const bookedTimes = doctorBookings.get(date) || new Set()
    bookedTimes.add(formatTime(booking.slot_time))
    doctorBookings.set(date, bookedTimes)
    byDoctor.set(doctorId, doctorBookings)
  }

  return byDoctor
}

function getFreeSlots(doctor, date, bookingMap, currentTime) {
  const timings = parseTimings(doctor.timings)
  const bookedTimes = bookingMap.get(Number(doctor.id))?.get(date) || new Set()
  return getSlotsForDate(timings, date, bookedTimes, currentTime)
    .filter((slot) => slot.available)
    .map((slot) => slot.time)
}

function getNextAvailableSlot(doctor, today, currentTime, bookingMap) {
  const doctorBookings = bookingMap.get(Number(doctor.id))
  const lastBookedDate = doctorBookings
    ? Array.from(doctorBookings.keys()).sort().at(-1)
    : today
  const finalDate = addDays(lastBookedDate > today ? lastBookedDate : today, 7)

  for (let date = today; date <= finalDate; date = addDays(date, 1)) {
    const freeSlots = getFreeSlots(
      doctor,
      date,
      bookingMap,
      date === today ? currentTime : null,
    )

    if (freeSlots.length > 0) {
      return { date, time: freeSlots[0] }
    }
  }

  return null
}

function getSymptomSpecializations(search) {
  if (!search) {
    return []
  }

  const normalizedSearch = search.trim().toLowerCase()
  const matches = new Set()

  for (const [symptom, specializations] of SYMPTOM_SPECIALIZATIONS) {
    if (normalizedSearch.includes(symptom)) {
      specializations.forEach((specialization) => matches.add(specialization))
    }
  }

  return Array.from(matches)
}

function toDoctorListItem(doctor, nextAvailableSlot) {
  return {
    id: Number(doctor.id),
    name: doctor.name,
    specialization: doctor.specialization,
    experience: Number(doctor.experience_years),
    rating: Number(doctor.rating),
    fee: Number(doctor.consultation_fee),
    nextAvailableSlot,
  }
}

function toDoctorProfile(doctor) {
  return {
    id: Number(doctor.id),
    name: doctor.name,
    specialization: doctor.specialization,
    experience: Number(doctor.experience_years),
    qualifications: doctor.qualifications,
    fee: Number(doctor.consultation_fee),
    rating: Number(doctor.rating),
    bio: doctor.bio,
    timings: parseTimings(doctor.timings),
    is_available: Boolean(
      Number(doctor.is_available) && Number(doctor.is_active),
    ),
  }
}

function toAdminDoctor(doctor) {
  return {
    ...toDoctorProfile(doctor),
    email: doctor.email,
    phone: doctor.phone,
    is_active: Boolean(Number(doctor.is_active)),
    is_available: Boolean(Number(doctor.is_available)),
  }
}

async function loadBookingMap(doctors, today) {
  const doctorIds = doctors.map((doctor) => Number(doctor.id))
  const bookings = await doctorsRepository.findUpcomingBookings(doctorIds, today)
  return createBookingMap(bookings)
}

async function listDoctors(query) {
  const pagination = getPaginationParams(query)
  const clock = await doctorsRepository.getDatabaseClock()
  const today = formatDate(clock.today)
  const currentTime = formatTime(clock.clock_time)
  const filters = {
    ...query,
    symptomSpecializations: getSymptomSpecializations(query.search),
  }
  if (query.availability) {
    const candidates = await doctorsRepository.findMatchingPublic(filters)
    const bookingMap = await loadBookingMap(candidates, today)
    const targetDate =
      query.availability === 'today' ? today : addDays(today, 1)

    const availableDoctors = candidates.filter(
      (doctor) =>
        getFreeSlots(
          doctor,
          targetDate,
          bookingMap,
          targetDate === today ? currentTime : null,
        ).length > 0,
    )
    const total = availableDoctors.length
    const doctors = availableDoctors.slice(
      pagination.offset,
      pagination.offset + pagination.limit,
    )

    return paginate(
      doctors.map((doctor) =>
        toDoctorListItem(
          doctor,
          {
            date: targetDate,
            time: getFreeSlots(
              doctor,
              targetDate,
              bookingMap,
              targetDate === today ? currentTime : null,
            )[0],
          },
        ),
      ),
      total,
      pagination.page,
      pagination.limit,
    )
  }

  const [total, doctors] = await Promise.all([
    doctorsRepository.countPublic(filters),
    doctorsRepository.findPublic(filters, pagination),
  ])
  const bookingMap = await loadBookingMap(doctors, today)

  return paginate(
    doctors.map((doctor) =>
      toDoctorListItem(
        doctor,
        getNextAvailableSlot(doctor, today, currentTime, bookingMap),
      ),
    ),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function getSpecializations(query) {
  const pagination = getPaginationParams(query)
  const [data, total] = await Promise.all([
    doctorsRepository.findSpecializations(query.search, pagination),
    doctorsRepository.countSpecializations(query.search),
  ])

  return paginate(data, total, pagination.page, pagination.limit)
}

async function getDoctor(id, query, role) {
  const doctor = await doctorsRepository.findPublicById(id, role === 'ADMIN')

  if (!doctor) {
    throw new AppError(404, 'Doctor not found.')
  }

  const pagination = getPaginationParams(query)
  const [reviews, total] = await Promise.all([
    doctorsRepository.findReviews(id, query.search, pagination),
    doctorsRepository.countReviews(id, query.search),
  ])

  return {
    ...toDoctorProfile(doctor),
    reviews: paginate(
      reviews.map((review) => ({
        id: Number(review.id),
        rating: Number(review.rating),
        comment: review.comment,
        createdAt: review.created_at,
      })),
      total,
      pagination.page,
      pagination.limit,
    ),
  }
}

async function createReview(doctorId, patientUserId, input) {
  try {
    return await withTransaction(async (connection) => {
      const patient = await patientsRepository.findByUserId(
        patientUserId,
        connection,
      )

      if (!patient) {
        throw new AppError(404, 'Patient profile not found.')
      }

      await doctorsRepository.lockDoctorForReview(doctorId, connection)

      const appointment =
        await doctorsRepository.findCompletedAppointmentForReview(
          input.appointmentId,
          doctorId,
          patientUserId,
          connection,
        )

      if (!appointment) {
        throw new AppError(
          404,
          'Completed appointment not found for this doctor and patient.',
        )
      }

      const reviewId = await doctorsRepository.createReview(
        {
          appointmentId: input.appointmentId,
          doctorId,
          patientId: patient.id,
          rating: input.rating,
          comment: input.comment || null,
        },
        connection,
      )

      await doctorsRepository.updateRatingFromReviews(doctorId, connection)
      const review = await doctorsRepository.findReviewById(
        reviewId,
        connection,
      )

      return {
        id: Number(review.id),
        rating: Number(review.rating),
        comment: review.comment,
        createdAt: review.created_at,
      }
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'This appointment has already been reviewed.')
    }

    throw error
  }
}

async function getAdminDoctor(id) {
  const doctor = await doctorsRepository.findPublicById(id, true)

  if (!doctor) {
    throw new AppError(404, 'Doctor not found.')
  }

  return toAdminDoctor(doctor)
}

async function createDoctor(input) {
  const existingUser = await usersRepository.findByEmail(input.email)

  if (existingUser) {
    throw new AppError(409, 'Email is already registered.')
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST)

  try {
    const doctorId = await withTransaction(async (connection) => {
      const userId = await usersRepository.createUser(
        {
          name: input.name,
          email: input.email,
          passwordHash,
          phone: input.phone,
          role: 'DOCTOR',
        },
        connection,
      )

      return doctorsRepository.createDoctor(userId, input, connection)
    })

    return getAdminDoctor(doctorId)
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'Email is already registered.')
    }

    throw error
  }
}

async function updateDoctor(id, input) {
  const existingDoctor = await doctorsRepository.findPublicById(id, true)

  if (!existingDoctor) {
    throw new AppError(404, 'Doctor not found.')
  }

  const accountFields = {}
  const doctorFields = {}

  for (const [field, value] of Object.entries(input)) {
    if (['name', 'email', 'phone'].includes(field)) {
      accountFields[field] = value
    } else {
      doctorFields[field] = value
    }
  }

  try {
    await withTransaction(async (connection) => {
      if (Object.keys(accountFields).length > 0) {
        await usersRepository.updateProfile(
          existingDoctor.user_id,
          accountFields,
          connection,
        )
      }

      await doctorsRepository.updateAdminDoctor(id, doctorFields, connection)
    })

    return getAdminDoctor(id)
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'Email is already registered.')
    }

    throw error
  }
}

async function updateDoctorStatus(id, isActive) {
  const doctor = await doctorsRepository.findPublicById(id, true)

  if (!doctor) {
    throw new AppError(404, 'Doctor not found.')
  }

  await withTransaction((connection) =>
    doctorsRepository.updateDoctorStatus(id, isActive, connection),
  )

  return getAdminDoctor(id)
}

module.exports = {
  createDoctor,
  createReview,
  getAdminDoctor,
  getDoctor,
  getSpecializations,
  listDoctors,
  updateDoctor,
  updateDoctorStatus,
}
