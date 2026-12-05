const { pool } = require('../config/db')

const APPOINTMENT_JOINS = `FROM appointments a
  JOIN patients p ON p.id = a.patient_id
  JOIN users pu ON pu.id = p.user_id
  JOIN doctors d ON d.id = a.doctor_id
  JOIN users du ON du.id = d.user_id`

const APPOINTMENT_SELECT = `SELECT a.id, a.patient_id, a.doctor_id,
                                   a.appointment_date, a.slot_time, a.reason,
                                   a.status, a.created_at, pu.name AS patient_name,
                                   du.name AS doctor_name, d.specialization
                            ${APPOINTMENT_JOINS}`

async function findScheduleById(doctorId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT d.id, d.timings, d.is_available, u.is_active
     FROM doctors d
     JOIN users u ON u.id = d.user_id
     WHERE d.id = ?
     LIMIT 1`,
    [doctorId],
  )

  return rows[0] || null
}

async function findBookableDoctorForUpdate(doctorId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT d.id, d.timings, d.is_available, u.is_active
     FROM doctors d
     JOIN users u ON u.id = d.user_id
     WHERE d.id = ?
     LIMIT 1
     FOR UPDATE`,
    [doctorId],
  )

  return rows[0] || null
}

async function findPatientByIdForBooking(patientId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT p.id
     FROM patients p
     JOIN users u ON u.id = p.user_id
     WHERE p.id = ? AND u.is_active = 1
     LIMIT 1
     FOR UPDATE`,
    [patientId],
  )

  return rows[0] || null
}

async function findPatientByUserIdForBooking(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT p.id
     FROM patients p
     JOIN users u ON u.id = p.user_id
     WHERE p.user_id = ? AND u.is_active = 1
     LIMIT 1
     FOR UPDATE`,
    [userId],
  )

  return rows[0] || null
}

async function findActiveDoctorBooking(
  doctorId,
  date,
  slotTime,
  excludeAppointmentId,
  executor = pool,
) {
  const excludeClause =
    excludeAppointmentId === undefined ? '' : 'AND id <> ?'
  const values = [doctorId, date, slotTime]

  if (excludeAppointmentId !== undefined) {
    values.push(excludeAppointmentId)
  }

  const [rows] = await executor.execute(
    `SELECT id
     FROM appointments
     WHERE doctor_id = ?
       AND appointment_date = ?
       AND slot_time = ?
       AND active_slot = 1
       ${excludeClause}
     LIMIT 1`,
    values,
  )

  return rows[0] || null
}

async function findActivePatientBooking(
  patientId,
  date,
  slotTime,
  excludeAppointmentId,
  executor = pool,
) {
  const excludeClause =
    excludeAppointmentId === undefined ? '' : 'AND id <> ?'
  const values = [patientId, date, slotTime]

  if (excludeAppointmentId !== undefined) {
    values.push(excludeAppointmentId)
  }

  const [rows] = await executor.execute(
    `SELECT id
     FROM appointments
     WHERE patient_id = ?
       AND appointment_date = ?
       AND slot_time = ?
       AND status = 'CONFIRMED'
       AND active_slot = 1
       ${excludeClause}
     LIMIT 1`,
    values,
  )

  return rows[0] || null
}

async function findBookedSlots(doctorId, startDate, endDate, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT appointment_date, slot_time
     FROM appointments
     WHERE doctor_id = ?
       AND appointment_date BETWEEN ? AND ?
       AND active_slot = 1
     ORDER BY appointment_date ASC, slot_time ASC`,
    [doctorId, startDate, endDate],
  )

  return rows
}

async function create(appointment, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO appointments
       (patient_id, doctor_id, appointment_date, slot_time, reason, status, active_slot)
     VALUES (?, ?, ?, ?, ?, 'CONFIRMED', 1)`,
    [
      appointment.patientId,
      appointment.doctorId,
      appointment.date,
      appointment.slotTime,
      appointment.reason ?? null,
    ],
  )

  return Number(result.insertId)
}

async function findById(id, executor = pool) {
  const [rows] = await executor.execute(
    `${APPOINTMENT_SELECT}
     WHERE a.id = ?
     LIMIT 1`,
    [id],
  )

  return rows[0] || null
}

async function findVisitForDoctor(appointmentId, doctorUserId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT a.id, a.patient_id, a.doctor_id, a.status,
            a.appointment_date, a.slot_time, a.reason
     FROM appointments a
     JOIN doctors d ON d.id = a.doctor_id
     WHERE a.id = ? AND d.user_id = ?
     LIMIT 1
     FOR UPDATE`,
    [appointmentId, doctorUserId],
  )

  return rows[0] || null
}

async function findForMutation(
  id,
  { patientUserId, doctorUserId } = {},
  executor = pool,
) {
  const conditions = ['a.id = ?']
  const values = [id]

  if (patientUserId !== undefined) {
    conditions.push('p.user_id = ?')
    values.push(patientUserId)
  }

  if (doctorUserId !== undefined) {
    conditions.push('d.user_id = ?')
    values.push(doctorUserId)
  }

  const [rows] = await executor.execute(
    `${APPOINTMENT_SELECT}
     WHERE ${conditions.join(' AND ')}
     LIMIT 1
     FOR UPDATE`,
    values,
  )

  return rows[0] || null
}

function buildListConditions(filters, user) {
  const conditions = []
  const values = []

  if (user.role === 'PATIENT') {
    conditions.push('p.user_id = ?')
    values.push(user.id)
  } else if (user.role === 'DOCTOR') {
    conditions.push('d.user_id = ?')
    values.push(user.id)
  } else if (user.role === 'ADMIN') {
    conditions.push(
      `EXISTS (
        SELECT 1 FROM users admin
        WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
      )`,
    )
    values.push(user.id)
  }

  if (filters.status) {
    conditions.push('a.status = ?')
    values.push(filters.status)
  }

  if (filters.date) {
    conditions.push('a.appointment_date = ?')
    values.push(filters.date)
  }

  if (filters.period === 'upcoming') {
    conditions.push(
      '(a.appointment_date > CURDATE() OR (a.appointment_date = CURDATE() AND a.slot_time >= CURRENT_TIME()))',
    )
  } else if (filters.period === 'past') {
    conditions.push(
      '(a.appointment_date < CURDATE() OR (a.appointment_date = CURDATE() AND a.slot_time < CURRENT_TIME()))',
    )
  }

  if (filters.search) {
    conditions.push(
      `LOWER(CONCAT_WS(' ', pu.name, du.name, d.specialization, COALESCE(a.reason, ''))) LIKE ?`,
    )
    values.push(`%${filters.search.toLowerCase()}%`)
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    values,
  }
}

async function count(filters, user, executor = pool) {
  const { where, values } = buildListConditions(filters, user)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     ${APPOINTMENT_JOINS}
     ${where}`,
    values,
  )

  return Number(rows[0].total)
}

async function findMany(filters, user, pagination, executor = pool) {
  const { where, values } = buildListConditions(filters, user)
  const dateOrder = filters.period === 'upcoming' ? 'ASC' : 'DESC'
  const [rows] = await executor.execute(
    `${APPOINTMENT_SELECT}
     ${where}
     ORDER BY a.appointment_date ${dateOrder}, a.slot_time ${dateOrder}, a.id ${dateOrder}
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

function buildQueueConditions(user, search) {
  const conditions = [
    'a.appointment_date = CURDATE()',
    "a.status <> 'CANCELLED'",
  ]
  const values = []

  if (user.role === 'DOCTOR') {
    conditions.push('d.user_id = ?')
    values.push(user.id)
  }

  if (search) {
    conditions.push(
      `LOWER(CONCAT_WS(' ', pu.name, du.name, d.specialization, COALESCE(a.reason, ''))) LIKE ?`,
    )
    values.push(`%${search.toLowerCase()}%`)
  }

  return { where: conditions.join(' AND '), values }
}

async function countTodayQueue(user, search, executor = pool) {
  const { where, values } = buildQueueConditions(user, search)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     ${APPOINTMENT_JOINS}
     WHERE ${where}`,
    values,
  )

  return Number(rows[0].total)
}

async function findTodayQueue(user, search, pagination, executor = pool) {
  const { where, values } = buildQueueConditions(user, search)
  const [rows] = await executor.execute(
    `${APPOINTMENT_SELECT}
     WHERE ${where}
     ORDER BY a.slot_time ASC, a.id ASC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

async function cancel(id, executor = pool) {
  await executor.execute(
    `UPDATE appointments
     SET status = 'CANCELLED', active_slot = NULL, updated_at = NOW()
     WHERE id = ? AND status = 'CONFIRMED'`,
    [id],
  )
}

async function reschedule(id, appointment, executor = pool) {
  await executor.execute(
    `UPDATE appointments
     SET doctor_id = ?, appointment_date = ?, slot_time = ?, reason = ?, active_slot = 1,
         updated_at = NOW()
     WHERE id = ? AND status = 'CONFIRMED'`,
    [
      appointment.doctorId,
      appointment.date,
      appointment.slotTime,
      appointment.reason ?? null,
      id,
    ],
  )
}

async function updateStatus(id, status, executor = pool) {
  await executor.execute(
    `UPDATE appointments
     SET status = ?, updated_at = NOW()
     WHERE id = ? AND status = 'CONFIRMED'`,
    [status, id],
  )
}

module.exports = {
  cancel,
  count,
  countTodayQueue,
  create,
  findActiveDoctorBooking,
  findActivePatientBooking,
  findBookableDoctorForUpdate,
  findBookedSlots,
  findById,
  findForMutation,
  findMany,
  findPatientByIdForBooking,
  findPatientByUserIdForBooking,
  findScheduleById,
  findTodayQueue,
  findVisitForDoctor,
  reschedule,
  updateStatus,
}
