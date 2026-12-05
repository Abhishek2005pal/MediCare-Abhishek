const { pool } = require('../config/db')

const ORDER_JOINS = `FROM orders o
  JOIN patients p ON p.id = o.patient_id
  JOIN users pu ON pu.id = p.user_id`

function buildListConditions(filters, user) {
  const conditions = []
  const values = []

  if (user.role === 'PATIENT') {
    conditions.push('p.user_id = ?')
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
    conditions.push('o.status = ?')
    values.push(filters.status)
  }

  if (filters.search) {
    conditions.push(
      `(LOWER(pu.name) LIKE ?
        OR EXISTS (
          SELECT 1
          FROM order_items oi
          JOIN medicines m ON m.id = oi.medicine_id
          WHERE oi.order_id = o.id
            AND LOWER(m.name) LIKE ?
        ))`,
    )
    const pattern = `%${filters.search.toLowerCase()}%`
    values.push(pattern, pattern)
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    values,
  }
}

async function findPatientByUserIdForOrdering(userId, executor = pool) {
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

async function findOwnedPrescription(id, patientId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id
     FROM prescriptions
     WHERE id = ? AND patient_id = ?
     LIMIT 1
     FOR UPDATE`,
    [id, patientId],
  )

  return rows[0] || null
}

async function createOrder(order, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO orders (patient_id, prescription_id, total_amount, status)
     VALUES (?, ?, ?, 'PENDING')`,
    [order.patientId, order.prescriptionId ?? null, order.totalAmount],
  )

  return Number(result.insertId)
}

async function createItems(orderId, items, executor = pool) {
  if (items.length === 0) {
    return
  }

  const values = []
  const placeholders = items.map((item) => {
    values.push(orderId, item.medicineId, item.qty, item.price)
    return '(?, ?, ?, ?)'
  })

  await executor.execute(
    `INSERT INTO order_items (order_id, medicine_id, qty, price)
     VALUES ${placeholders.join(', ')}`,
    values,
  )
}

async function countOrders(filters, user, executor = pool) {
  const { where, values } = buildListConditions(filters, user)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     ${ORDER_JOINS}
     ${where}`,
    values,
  )

  return Number(rows[0].total)
}

async function findMany(filters, user, pagination, executor = pool) {
  const { where, values } = buildListConditions(filters, user)
  const [rows] = await executor.execute(
    `SELECT o.id, o.patient_id, o.prescription_id, o.total_amount,
            o.status, o.created_at, pu.name AS patient_name,
            (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
     ${ORDER_JOINS}
     ${where}
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

async function findByIdForUser(id, user, executor = pool) {
  const conditions = ['o.id = ?']
  const values = [id]

  if (user.role === 'PATIENT') {
    conditions.push('p.user_id = ?')
    values.push(user.id)
  }

  const [rows] = await executor.execute(
    `SELECT o.id, o.patient_id, o.prescription_id, o.total_amount,
            o.status, o.created_at, pu.name AS patient_name
     ${ORDER_JOINS}
     WHERE ${conditions.join(' AND ')}
     LIMIT 1`,
    values,
  )

  return rows[0] || null
}

async function findOrderForUpdate(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, patient_id, status
     FROM orders
     WHERE id = ?
     LIMIT 1
     FOR UPDATE`,
    [id],
  )

  return rows[0] || null
}

async function findItems(id, executor = pool, lock = false) {
  const [rows] = await executor.execute(
    `SELECT oi.id, oi.medicine_id, oi.qty, oi.price,
            m.name AS medicine_name
     FROM order_items oi
     LEFT JOIN medicines m ON m.id = oi.medicine_id
     WHERE oi.order_id = ?
     ORDER BY oi.id ASC
     ${lock ? 'FOR UPDATE' : ''}`,
    [id],
  )

  return rows
}

async function findItemsForRestore(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, medicine_id, qty
     FROM order_items
     WHERE order_id = ?
     ORDER BY medicine_id ASC, id ASC
     FOR UPDATE`,
    [id],
  )

  return rows
}

async function updatePendingStatus(id, status, executor = pool) {
  const [result] = await executor.execute(
    `UPDATE orders
     SET status = ?, updated_at = NOW()
     WHERE id = ? AND status = 'PENDING'`,
    [status, id],
  )

  return result.affectedRows === 1
}

module.exports = {
  countOrders,
  createItems,
  createOrder,
  findByIdForUser,
  findItems,
  findItemsForRestore,
  findMany,
  findOrderForUpdate,
  findOwnedPrescription,
  findPatientByUserIdForOrdering,
  updatePendingStatus,
}
