const { pool } = require('../config/db')

function buildPatientConditions(search, adminUserId) {
  const conditions = [
    `EXISTS (
      SELECT 1 FROM users admin
      WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
    )`,
  ]
  const values = [adminUserId]

  if (search) {
    conditions.push(
      `LOWER(CONCAT_WS(' ', u.name, u.email, u.phone)) LIKE ?`,
    )
    values.push(`%${search.toLowerCase()}%`)
  }

  return { where: `WHERE ${conditions.join(' AND ')}`, values }
}

async function countPatients(search, adminUserId, executor = pool) {
  const { where, values } = buildPatientConditions(search, adminUserId)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM patients p
     JOIN users u ON u.id = p.user_id
     ${where}`,
    values,
  )

  return Number(rows[0].total)
}

async function findPatients(search, adminUserId, pagination, executor = pool) {
  const { where, values } = buildPatientConditions(search, adminUserId)
  const [rows] = await executor.execute(
    `SELECT p.id, p.user_id, u.name, u.email, u.phone, u.is_active,
            p.age, p.gender, p.blood_group, p.created_at
     FROM patients p
     JOIN users u ON u.id = p.user_id
     ${where}
     ORDER BY p.created_at DESC, p.id DESC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

async function findPatientById(id, executor = pool, lock = false) {
  const [rows] = await executor.execute(
    `SELECT p.id, p.user_id, u.name, u.email, u.phone, u.is_active,
            p.age, p.gender, p.blood_group, p.created_at
     FROM patients p
     JOIN users u ON u.id = p.user_id
     WHERE p.id = ?
     LIMIT 1
     ${lock ? 'FOR UPDATE' : ''}`,
    [id],
  )

  return rows[0] || null
}

async function setPatientActive(id, isActive, executor = pool) {
  const [result] = await executor.execute(
    `UPDATE users u
     JOIN patients p ON p.user_id = u.id
     SET u.is_active = ?, u.updated_at = NOW()
     WHERE p.id = ? AND u.role = 'PATIENT'`,
    [isActive ? 1 : 0, id],
  )

  return result.affectedRows === 1
}

async function findExportRows(type, adminUserId, executor = pool) {
  const queries = {
    appointments: {
      sql: `SELECT a.id, a.appointment_date, a.slot_time, pu.name AS patient_name,
                   du.name AS doctor_name, a.status, a.reason
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            JOIN users pu ON pu.id = p.user_id
            JOIN doctors d ON d.id = a.doctor_id
            JOIN users du ON du.id = d.user_id
            WHERE EXISTS (
              SELECT 1 FROM users admin
              WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
            )
            ORDER BY a.appointment_date DESC, a.slot_time DESC, a.id DESC`,
      values: [adminUserId],
    },
    patients: {
      sql: `SELECT p.id, u.name, u.email, u.phone, u.is_active, p.created_at
            FROM patients p
            JOIN users u ON u.id = p.user_id
            WHERE EXISTS (
              SELECT 1 FROM users admin
              WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
            )
            ORDER BY p.created_at DESC, p.id DESC`,
      values: [adminUserId],
    },
    orders: {
      sql: `SELECT o.id, pu.name AS patient_name, pu.email AS patient_email,
                   o.total_amount, o.status, o.created_at
            FROM orders o
            JOIN patients p ON p.id = o.patient_id
            JOIN users pu ON pu.id = p.user_id
            WHERE EXISTS (
              SELECT 1 FROM users admin
              WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
            )
            ORDER BY o.created_at DESC, o.id DESC`,
      values: [adminUserId],
    },
  }
  const query = queries[type]
  const [rows] = await executor.execute(query.sql, query.values)
  return rows
}

module.exports = {
  countPatients,
  findExportRows,
  findPatientById,
  findPatients,
  setPatientActive,
}
