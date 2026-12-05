const { pool } = require('../config/db')

const LAB_BOOKING_JOINS = `FROM lab_bookings lb
  JOIN patients p ON p.id = lb.patient_id
  JOIN users pu ON pu.id = p.user_id
  JOIN lab_tests lt ON lt.id = lb.lab_test_id
  LEFT JOIN doctors d ON d.id = lb.doctor_id
  LEFT JOIN users du ON du.id = d.user_id`

function buildBookingConditions(query, user) {
  const conditions = []
  const values = []

  if (user.role === 'PATIENT') {
    conditions.push('p.user_id = ?')
    values.push(user.id)
  } else if (user.role === 'DOCTOR') {
    conditions.push('d.user_id = ?')
    values.push(user.id)
  } else if (user.role === 'ADMIN') {
    conditions.push(`EXISTS (
      SELECT 1 FROM users admin
      WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
    )`)
    values.push(user.id)
  } else {
    conditions.push('1 = 0')
  }

  if (query?.search) {
    conditions.push(
      `LOWER(CONCAT_WS(' ', lt.name, pu.name, COALESCE(du.name, ''))) LIKE ?`,
    )
    values.push(`%${query.search.toLowerCase()}%`)
  }

  if (query?.status) {
    conditions.push('lb.status = ?')
    values.push(query.status)
  }

  return {
    where: `WHERE ${conditions.join(' AND ')}`,
    values,
  }
}

async function findTestById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, name, price, turnaround_hours
     FROM lab_tests
     WHERE id = ?
     LIMIT 1
     FOR UPDATE`,
    [id],
  )

  return rows[0] || null
}

async function create(booking, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO lab_bookings
       (patient_id, lab_test_id, doctor_id, booking_date, status)
     VALUES (?, ?, ?, CURRENT_TIMESTAMP, 'BOOKED')`,
    [booking.patientId, booking.labTestId, booking.doctorId],
  )

  return Number(result.insertId)
}

async function createScheduled(booking, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO lab_bookings
       (patient_id, lab_test_id, doctor_id, booking_date, status)
     VALUES (?, ?, NULL, ?, 'BOOKED')`,
    [booking.patientId, booking.labTestId, booking.bookingDate],
  )

  return Number(result.insertId)
}

async function isDateInPast(date, executor = pool) {
  const [rows] = await executor.execute(
    'SELECT ? < CURDATE() AS is_past',
    [date],
  )

  return Boolean(Number(rows[0].is_past))
}

async function findById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT lb.id, lb.patient_id, lb.lab_test_id, lb.doctor_id,
            lb.booking_date, lb.status, lb.report_url,
            lt.name AS lab_test_name, lt.price AS lab_test_price,
            lt.turnaround_hours, pu.name AS patient_name,
            du.name AS doctor_name
     ${LAB_BOOKING_JOINS}
     WHERE lb.id = ?
     LIMIT 1`,
    [id],
  )

  return rows[0] || null
}

async function count(query, user, executor = pool) {
  const { where, values } = buildBookingConditions(query, user)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     ${LAB_BOOKING_JOINS}
     ${where}`,
    values,
  )

  return Number(rows[0].total)
}

async function findMany(query, user, pagination, executor = pool) {
  const { where, values } = buildBookingConditions(query, user)
  const [rows] = await executor.execute(
    `SELECT lb.id, lb.patient_id, lb.lab_test_id, lb.doctor_id,
            lb.booking_date, lb.status, lb.report_url,
            lt.name AS lab_test_name, lt.price AS lab_test_price,
            lt.turnaround_hours, pu.name AS patient_name,
            du.name AS doctor_name
     ${LAB_BOOKING_JOINS}
     ${where}
     ORDER BY lb.booking_date DESC, lb.id DESC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

async function findForAdminUpdate(id, adminUserId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT lb.id, lb.status
     FROM lab_bookings lb
     WHERE lb.id = ?
       AND EXISTS (
         SELECT 1 FROM users admin
         WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
       )
     LIMIT 1
     FOR UPDATE`,
    [id, adminUserId],
  )

  return rows[0] || null
}

async function updateStatus(
  id,
  expectedStatus,
  status,
  reportUrl,
  executor = pool,
) {
  const [result] = await executor.execute(
    `UPDATE lab_bookings
     SET status = ?, report_url = COALESCE(?, report_url), updated_at = NOW()
     WHERE id = ? AND status = ?`,
    [status, reportUrl, id, expectedStatus],
  )

  return result.affectedRows === 1
}

async function findReportForUser(id, user, executor = pool) {
  const { where, values } = buildBookingConditions({}, user)
  const [rows] = await executor.execute(
    `SELECT lb.id, lb.patient_id, lb.lab_test_id, lb.doctor_id,
            lb.booking_date, lb.status, lb.report_url,
            lt.name AS lab_test_name, pu.name AS patient_name,
            du.name AS doctor_name
     ${LAB_BOOKING_JOINS}
     ${where} AND lb.id = ?
     LIMIT 1`,
    [...values, id],
  )

  return rows[0] || null
}

module.exports = {
  count,
  create,
  createScheduled,
  findForAdminUpdate,
  findById,
  findMany,
  findReportForUser,
  findTestById,
  isDateInPast,
  updateStatus,
}
