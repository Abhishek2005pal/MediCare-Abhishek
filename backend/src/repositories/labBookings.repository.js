const { pool } = require('../config/db')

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

async function findById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT lb.id, lb.patient_id, lb.lab_test_id, lb.doctor_id,
            lb.booking_date, lb.status, lt.name AS lab_test_name,
            lt.price AS lab_test_price, lt.turnaround_hours
     FROM lab_bookings lb
     JOIN lab_tests lt ON lt.id = lb.lab_test_id
     WHERE lb.id = ?
     LIMIT 1`,
    [id],
  )

  return rows[0] || null
}

module.exports = {
  create,
  findById,
  findTestById,
}
