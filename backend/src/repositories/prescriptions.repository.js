const { pool } = require('../config/db')

const PRESCRIPTION_JOINS = `FROM prescriptions pr
  JOIN patients p ON p.id = pr.patient_id
  JOIN users pu ON pu.id = p.user_id
  JOIN doctors d ON d.id = pr.doctor_id
  JOIN users du ON du.id = d.user_id
  JOIN appointments a ON a.id = pr.appointment_id`

function buildScope(user) {
  if (user.role === 'PATIENT') {
    return { condition: 'p.user_id = ?', values: [user.id] }
  }

  if (user.role === 'DOCTOR') {
    return { condition: 'd.user_id = ?', values: [user.id] }
  }

  if (user.role === 'ADMIN') {
    return {
      condition: `EXISTS (
        SELECT 1 FROM users admin
        WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
      )`,
      values: [user.id],
    }
  }

  return { condition: '', values: [] }
}

function buildListConditions(filters, user) {
  const scope = buildScope(user)
  const conditions = scope.condition ? [scope.condition] : []
  const values = [...scope.values]

  if (filters.search) {
    conditions.push(
      `(LOWER(CONCAT_WS(' ', pu.name, du.name, COALESCE(pr.notes, ''), COALESCE(a.reason, ''))) LIKE ?
        OR EXISTS (
          SELECT 1
          FROM prescription_items pi
          JOIN medicines m ON m.id = pi.medicine_id
          WHERE pi.prescription_id = pr.id
            AND LOWER(m.name) LIKE ?
        ))`,
    )
    const pattern = `%${filters.search.toLowerCase()}%`
    values.push(pattern, pattern)
  }

  if (filters.status) {
    conditions.push('a.status = ?')
    values.push(filters.status)
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    values,
  }
}

async function findVisitPrescription(appointmentId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id
     FROM prescriptions
     WHERE appointment_id = ?
     LIMIT 1
     FOR UPDATE`,
    [appointmentId],
  )

  return rows[0] || null
}

async function create(prescription, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO prescriptions (appointment_id, doctor_id, patient_id, notes)
     VALUES (?, ?, ?, ?)`,
    [
      prescription.appointmentId,
      prescription.doctorId,
      prescription.patientId,
      prescription.notes ?? null,
    ],
  )

  return Number(result.insertId)
}

async function createItems(prescriptionId, items, executor = pool) {
  if (items.length === 0) {
    return
  }

  const values = []
  const placeholders = items.map((item) => {
    values.push(
      prescriptionId,
      item.medicineId,
      item.dose,
      item.frequency,
      item.duration,
      item.quantity,
    )
    return '(?, ?, ?, ?, ?, ?)'
  })

  await executor.execute(
    `INSERT INTO prescription_items
       (prescription_id, medicine_id, dose, frequency, duration, quantity)
     VALUES ${placeholders.join(', ')}`,
    values,
  )
}

async function findForDoctorUpdate(id, doctorUserId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT pr.id
     FROM prescriptions pr
     JOIN doctors d ON d.id = pr.doctor_id
     WHERE pr.id = ? AND d.user_id = ?
     LIMIT 1
     FOR UPDATE`,
    [id, doctorUserId],
  )

  return rows[0] || null
}

async function updateNotes(id, notes, executor = pool) {
  await executor.execute(
    'UPDATE prescriptions SET notes = ?, updated_at = NOW() WHERE id = ?',
    [notes, id],
  )
}

async function deleteItems(prescriptionId, executor = pool) {
  await executor.execute(
    'DELETE FROM prescription_items WHERE prescription_id = ?',
    [prescriptionId],
  )
}

async function count(filters, user, executor = pool) {
  const { where, values } = buildListConditions(filters, user)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     ${PRESCRIPTION_JOINS}
     ${where}`,
    values,
  )

  return Number(rows[0].total)
}

async function findMany(filters, user, pagination, executor = pool) {
  const { where, values } = buildListConditions(filters, user)
  const [rows] = await executor.execute(
    `SELECT pr.id, pr.appointment_id, pr.patient_id, pr.doctor_id,
            pr.notes, pr.created_at, a.appointment_date, a.slot_time,
            a.status AS appointment_status, pu.name AS patient_name,
            du.name AS doctor_name, d.specialization,
            (SELECT COUNT(*)
             FROM prescription_items pi
             WHERE pi.prescription_id = pr.id) AS medicine_count
     ${PRESCRIPTION_JOINS}
     ${where}
     ORDER BY pr.created_at DESC, pr.id DESC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

async function findByIdForUser(id, user, executor = pool) {
  const scope = buildScope(user)
  const conditions = ['pr.id = ?']
  const values = [id]

  if (scope.condition) {
    conditions.push(scope.condition)
    values.push(...scope.values)
  }

  const [rows] = await executor.execute(
    `SELECT pr.id, pr.appointment_id, pr.patient_id, pr.doctor_id,
            pr.notes, pr.created_at, a.appointment_date, a.slot_time,
            a.reason, a.status AS appointment_status,
            pu.name AS patient_name, du.name AS doctor_name,
            d.specialization
     ${PRESCRIPTION_JOINS}
     WHERE ${conditions.join(' AND ')}
     LIMIT 1`,
    values,
  )

  return rows[0] || null
}

async function findItems(prescriptionId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT pi.id, pi.medicine_id, pi.dose, pi.frequency, pi.duration,
            pi.quantity, m.name AS medicine_name, m.category AS medicine_category,
            m.is_active AS medicine_is_active
     FROM prescription_items pi
     LEFT JOIN medicines m ON m.id = pi.medicine_id
     WHERE pi.prescription_id = ?
     ORDER BY pi.id ASC`,
    [prescriptionId],
  )

  return rows
}

module.exports = {
  count,
  create,
  createItems,
  deleteItems,
  findByIdForUser,
  findItems,
  findMany,
  findVisitPrescription,
  findForDoctorUpdate,
  updateNotes,
}
