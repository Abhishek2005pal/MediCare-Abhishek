const { pool } = require('../config/db')

function buildDoctorFilters(filters = {}) {
  const conditions = ['d.is_available = 1', 'u.is_active = 1']
  const values = []

  if (filters.search) {
    const searchTerm = `%${filters.search.toLowerCase()}%`
    const symptomSpecializations = filters.symptomSpecializations || []
    const symptomCondition = symptomSpecializations.length
      ? ` OR LOWER(d.specialization) IN (${symptomSpecializations
          .map(() => '?')
          .join(', ')})`
      : ''

    conditions.push(
      `(LOWER(u.name) LIKE ? OR LOWER(d.specialization) LIKE ?${symptomCondition})`,
    )
    values.push(searchTerm, searchTerm, ...symptomSpecializations.map((item) => item.toLowerCase()))
  }

  if (filters.specialization) {
    conditions.push('LOWER(d.specialization) = LOWER(?)')
    values.push(filters.specialization)
  }

  if (filters.minExperience !== undefined) {
    conditions.push('d.experience_years >= ?')
    values.push(filters.minExperience)
  }

  if (filters.minRating !== undefined) {
    conditions.push('d.rating >= ?')
    values.push(filters.minRating)
  }

  if (filters.minFee !== undefined) {
    conditions.push('d.consultation_fee >= ?')
    values.push(filters.minFee)
  }

  if (filters.maxFee !== undefined) {
    conditions.push('d.consultation_fee <= ?')
    values.push(filters.maxFee)
  }

  return {
    where: conditions.join(' AND '),
    values,
  }
}

const DOCTOR_SELECT = `SELECT d.id, d.user_id, u.name, u.email, u.phone,
                              u.is_active, d.specialization, d.qualifications,
                              d.experience_years, d.consultation_fee, d.rating,
                              d.bio, d.timings, d.is_available
                       FROM doctors d
                       JOIN users u ON u.id = d.user_id`

function getDoctorOrderBy(sort) {
  const sortColumns = {
    rating: 'd.rating DESC, d.experience_years DESC',
    fees: 'd.consultation_fee ASC, d.rating DESC',
    experience: 'd.experience_years DESC, d.rating DESC',
  }

  return sortColumns[sort] || sortColumns.rating
}

async function findByUserId(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, specialization, qualifications, experience_years,
            consultation_fee, rating, bio, timings, is_available
     FROM doctors
     WHERE user_id = ?
     LIMIT 1`,
    [userId],
  )

  return rows[0] || null
}

async function updateByUserId(userId, fields, executor = pool) {
  const columns = {
    timings: 'timings',
    consultation_fee: 'consultation_fee',
    experience_years: 'experience_years',
    specialization: 'specialization',
    bio: 'bio',
    qualifications: 'qualifications',
  }
  const updates = Object.entries(columns)
    .filter(([field]) => Object.hasOwn(fields, field))
    .map(([field, column]) => [column, fields[field]])

  if (updates.length === 0) {
    return
  }

  const assignments = updates.map(([column]) => `${column} = ?`).join(', ')
  await executor.execute(
    `UPDATE doctors SET ${assignments}, updated_at = NOW() WHERE user_id = ?`,
    [...updates.map(([, value]) => value), userId],
  )
}

async function countPublic(filters = {}, executor = pool) {
  const { where, values } = buildDoctorFilters(filters)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM doctors d
     JOIN users u ON u.id = d.user_id
     WHERE ${where}`,
    values,
  )

  return Number(rows[0].total)
}

async function findPublic(filters = {}, pagination, executor = pool) {
  const { where, values } = buildDoctorFilters(filters)
  const orderBy = getDoctorOrderBy(filters.sort)
  const [rows] = await executor.execute(
    `${DOCTOR_SELECT}
     WHERE ${where}
     ORDER BY ${orderBy}, u.name ASC, d.id ASC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

function buildAdminDoctorConditions(search, adminUserId) {
  const conditions = [
    `EXISTS (
      SELECT 1 FROM users admin
      WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
    )`,
  ]
  const values = [adminUserId]

  if (search) {
    conditions.push(
      `LOWER(CONCAT_WS(' ', u.name, u.email, u.phone, d.specialization, d.qualifications)) LIKE ?`,
    )
    values.push(`%${search.toLowerCase()}%`)
  }

  return { where: `WHERE ${conditions.join(' AND ')}`, values }
}

async function countAdminDoctors(search, adminUserId, executor = pool) {
  const { where, values } = buildAdminDoctorConditions(search, adminUserId)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM doctors d
     JOIN users u ON u.id = d.user_id
     ${where}`,
    values,
  )

  return Number(rows[0].total)
}

async function findAdminDoctors(search, adminUserId, pagination, executor = pool) {
  const { where, values } = buildAdminDoctorConditions(search, adminUserId)
  const [rows] = await executor.execute(
    `${DOCTOR_SELECT}
     ${where}
     ORDER BY u.name ASC, d.id ASC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

async function findMatchingPublic(filters = {}, executor = pool) {
  const { where, values } = buildDoctorFilters(filters)
  const [rows] = await executor.execute(
    `${DOCTOR_SELECT}
     WHERE ${where}
     ORDER BY ${getDoctorOrderBy(filters.sort)}, u.name ASC, d.id ASC`,
    values,
  )

  return rows
}

async function findPublicById(id, includeInactive = false, executor = pool) {
  const statusCondition = includeInactive
    ? ''
    : 'AND d.is_available = 1 AND u.is_active = 1'
  const [rows] = await executor.execute(
    `${DOCTOR_SELECT}
     WHERE d.id = ? ${statusCondition}
     LIMIT 1`,
    [id],
  )

  return rows[0] || null
}

async function countSpecializations(search, executor = pool) {
  const searchClause = search ? 'AND LOWER(d.specialization) LIKE ?' : ''
  const values = search ? [`%${search.toLowerCase()}%`] : []
  const [rows] = await executor.execute(
    `SELECT COUNT(DISTINCT d.specialization) AS total
     FROM doctors d
     JOIN users u ON u.id = d.user_id
     WHERE d.is_available = 1 AND u.is_active = 1 ${searchClause}`,
    values,
  )

  return Number(rows[0].total)
}

async function findSpecializations(search, pagination, executor = pool) {
  const searchClause = search ? 'AND LOWER(d.specialization) LIKE ?' : ''
  const values = search ? [`%${search.toLowerCase()}%`] : []
  const [rows] = await executor.execute(
    `SELECT DISTINCT d.specialization
     FROM doctors d
     JOIN users u ON u.id = d.user_id
     WHERE d.is_available = 1 AND u.is_active = 1 ${searchClause}
     ORDER BY d.specialization ASC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows.map((row) => row.specialization)
}

async function findUpcomingBookings(doctorIds, fromDate, executor = pool) {
  if (doctorIds.length === 0) {
    return []
  }

  const placeholders = doctorIds.map(() => '?').join(', ')
  const [rows] = await executor.execute(
    `SELECT doctor_id, appointment_date, slot_time
     FROM appointments
     WHERE doctor_id IN (${placeholders})
       AND appointment_date >= ?
       AND active_slot = 1
     ORDER BY appointment_date ASC, slot_time ASC`,
    [...doctorIds, fromDate],
  )

  return rows
}

async function getDatabaseClock(executor = pool) {
  const [rows] = await executor.execute(
    'SELECT CURDATE() AS today, CURRENT_TIME() AS clock_time',
  )

  return rows[0] || null
}

function buildReviewSearch(search) {
  if (!search) {
    return { condition: '', values: [] }
  }

  return {
    condition: 'AND LOWER(COALESCE(r.comment, \'\')) LIKE ?',
    values: [`%${search.toLowerCase()}%`],
  }
}

async function countReviews(doctorId, search, executor = pool) {
  const { condition, values } = buildReviewSearch(search)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM reviews r
     WHERE r.doctor_id = ? ${condition}`,
    [doctorId, ...values],
  )

  return Number(rows[0].total)
}

async function findReviews(doctorId, search, pagination, executor = pool) {
  const { condition, values } = buildReviewSearch(search)
  const [rows] = await executor.execute(
    `SELECT r.id, r.rating, r.comment, r.created_at
     FROM reviews r
     WHERE r.doctor_id = ? ${condition}
     ORDER BY r.created_at DESC, r.id DESC
     LIMIT ? OFFSET ?`,
    [doctorId, ...values, pagination.limit, pagination.offset],
  )

  return rows
}

async function findCompletedAppointmentForReview(
  appointmentId,
  doctorId,
  patientUserId,
  executor = pool,
) {
  const [rows] = await executor.execute(
    `SELECT a.id
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     WHERE a.id = ?
       AND a.doctor_id = ?
       AND p.user_id = ?
       AND a.status = 'COMPLETED'
     LIMIT 1
     FOR UPDATE`,
    [appointmentId, doctorId, patientUserId],
  )

  return rows[0] || null
}

async function lockDoctorForReview(doctorId, executor = pool) {
  const [rows] = await executor.execute(
    'SELECT id FROM doctors WHERE id = ? FOR UPDATE',
    [doctorId],
  )

  return rows[0] || null
}

async function createReview(review, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO reviews (appointment_id, doctor_id, patient_id, rating, comment)
     VALUES (?, ?, ?, ?, ?)`,
    [
      review.appointmentId,
      review.doctorId,
      review.patientId,
      review.rating,
      review.comment,
    ],
  )

  return Number(result.insertId)
}

async function updateRatingFromReviews(doctorId, executor = pool) {
  await executor.execute(
    `UPDATE doctors
     SET rating = (
       SELECT ROUND(AVG(rating), 2)
       FROM reviews
       WHERE doctor_id = ?
     ), updated_at = NOW()
     WHERE id = ?`,
    [doctorId, doctorId],
  )
}

async function findReviewById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT r.id, r.doctor_id, r.rating, r.comment, r.created_at
     FROM reviews r
     WHERE r.id = ?
     LIMIT 1`,
    [id],
  )

  return rows[0] || null
}

async function createDoctor(userId, doctor, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO doctors
       (user_id, specialization, qualifications, experience_years,
        consultation_fee, bio, timings)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      doctor.specialization,
      doctor.qualifications,
      doctor.experience_years,
      doctor.consultation_fee,
      doctor.bio ?? null,
      JSON.stringify(doctor.timings),
    ],
  )

  return Number(result.insertId)
}

async function updateAdminDoctor(id, fields, executor = pool) {
  const columns = {
    specialization: 'specialization',
    qualifications: 'qualifications',
    experience_years: 'experience_years',
    consultation_fee: 'consultation_fee',
    bio: 'bio',
    timings: 'timings',
  }
  const updates = Object.entries(columns)
    .filter(([field]) => Object.hasOwn(fields, field))
    .map(([field, column]) => [
      column,
      field === 'timings' ? JSON.stringify(fields[field]) : fields[field],
    ])

  if (updates.length === 0) {
    return
  }

  const assignments = updates.map(([column]) => `${column} = ?`).join(', ')
  await executor.execute(
    `UPDATE doctors SET ${assignments}, updated_at = NOW() WHERE id = ?`,
    [...updates.map(([, value]) => value), id],
  )
}

async function updateDoctorStatus(id, isActive, executor = pool) {
  await executor.execute(
    `UPDATE doctors d
     JOIN users u ON u.id = d.user_id
     SET d.is_available = ?, u.is_active = ?, d.updated_at = NOW(), u.updated_at = NOW()
     WHERE d.id = ?`,
    [isActive ? 1 : 0, isActive ? 1 : 0, id],
  )
}

module.exports = {
  countAdminDoctors,
  countPublic,
  countReviews,
  countSpecializations,
  createDoctor,
  createReview,
  findByUserId,
  findAdminDoctors,
  findCompletedAppointmentForReview,
  findMatchingPublic,
  findPublic,
  findPublicById,
  findReviewById,
  findReviews,
  findSpecializations,
  findUpcomingBookings,
  getDatabaseClock,
  lockDoctorForReview,
  updateAdminDoctor,
  updateByUserId,
  updateDoctorStatus,
  updateRatingFromReviews,
}
