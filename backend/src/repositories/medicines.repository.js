const { pool } = require('../config/db')

async function findActiveByIds(ids, executor = pool) {
  if (ids.length === 0) {
    return []
  }

  const placeholders = ids.map(() => '?').join(', ')
  const [rows] = await executor.execute(
    `SELECT id
     FROM medicines
     WHERE is_active = 1 AND id IN (${placeholders})
     FOR UPDATE`,
    ids,
  )

  return rows
}

async function countActiveSearch(query, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM medicines
     WHERE is_active = 1
       AND (LOWER(name) LIKE ? OR LOWER(category) LIKE ?)`,
    [`%${query.toLowerCase()}%`, `%${query.toLowerCase()}%`],
  )

  return Number(rows[0].total)
}

async function searchActive(query, pagination, executor = pool) {
  const pattern = `%${query.toLowerCase()}%`
  const [rows] = await executor.execute(
    `SELECT id, name, category, price, stock
     FROM medicines
     WHERE is_active = 1
       AND (LOWER(name) LIKE ? OR LOWER(category) LIKE ?)
     ORDER BY name ASC, id ASC
     LIMIT ? OFFSET ?`,
    [pattern, pattern, pagination.limit, pagination.offset],
  )

  return rows
}

function buildListConditions(filters, lowStockOnly = false) {
  const conditions = ['m.is_active = 1']
  const values = []

  if (lowStockOnly || filters.lowStock === true) {
    conditions.push('m.stock < 10')
  }

  if (filters.outOfStock === true) {
    conditions.push('m.stock = 0')
  }

  if (filters.expired === true) {
    conditions.push('m.expiry_date < CURDATE()')
  }

  if (filters.category) {
    conditions.push('LOWER(m.category) = LOWER(?)')
    values.push(filters.category)
  }

  if (filters.search) {
    conditions.push(
      `LOWER(CONCAT_WS(' ', m.name, m.category, COALESCE(m.description, ''))) LIKE ?`,
    )
    values.push(`%${filters.search.toLowerCase()}%`)
  }

  return { where: `WHERE ${conditions.join(' AND ')}`, values }
}

async function countMedicines(filters, executor = pool, lowStockOnly = false) {
  const { where, values } = buildListConditions(filters, lowStockOnly)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM medicines m
     ${where}`,
    values,
  )

  return Number(rows[0].total)
}

async function findMedicines(
  filters,
  pagination,
  executor = pool,
  lowStockOnly = false,
) {
  const { where, values } = buildListConditions(filters, lowStockOnly)
  const [rows] = await executor.execute(
    `SELECT m.id, m.name, m.category, m.description, m.price, m.stock,
            m.expiry_date, m.is_active, m.created_at, m.updated_at,
            (m.expiry_date IS NOT NULL AND m.expiry_date < CURDATE()) AS is_expired
     FROM medicines m
     ${where}
     ORDER BY m.name ASC, m.id ASC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

async function findById(id, executor = pool, lock = false) {
  const [rows] = await executor.execute(
    `SELECT id, name, category, description, price, stock, expiry_date,
            is_active, created_at, updated_at,
            (expiry_date IS NOT NULL AND expiry_date < CURDATE()) AS is_expired
     FROM medicines
     WHERE id = ?
     LIMIT 1
     ${lock ? 'FOR UPDATE' : ''}`,
    [id],
  )

  return rows[0] || null
}

async function findForOrdering(ids, executor = pool) {
  if (ids.length === 0) {
    return []
  }

  const placeholders = ids.map(() => '?').join(', ')
  const [rows] = await executor.execute(
    `SELECT id, name, price, stock, expiry_date, is_active,
            (expiry_date IS NOT NULL AND expiry_date < CURDATE()) AS is_expired
     FROM medicines
     WHERE id IN (${placeholders})
     ORDER BY id ASC
     FOR UPDATE`,
    ids,
  )

  return rows
}

async function createMedicine(medicine, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO medicines
       (name, category, description, price, stock, expiry_date, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [
      medicine.name,
      medicine.category,
      medicine.description ?? null,
      medicine.price,
      medicine.stock,
      medicine.expiryDate ?? null,
    ],
  )

  return Number(result.insertId)
}

async function updateMedicine(id, changes, executor = pool) {
  const fields = {
    name: ['name', changes.name],
    category: ['category', changes.category],
    description: ['description', changes.description],
    price: ['price', changes.price],
    stock: ['stock', changes.stock],
    expiryDate: ['expiry_date', changes.expiryDate],
  }
  const entries = Object.entries(fields).filter(([, [, value]]) => value !== undefined)
  const assignments = entries.map(([, [column]]) => `${column} = ?`)
  const values = entries.map(([, [, value]]) => value)

  await executor.execute(
    `UPDATE medicines
     SET ${assignments.join(', ')}, updated_at = NOW()
     WHERE id = ? AND is_active = 1`,
    [...values, id],
  )
}

async function softDeleteMedicine(id, executor = pool) {
  const [result] = await executor.execute(
    'UPDATE medicines SET is_active = 0, updated_at = NOW() WHERE id = ? AND is_active = 1',
    [id],
  )

  return result.affectedRows === 1
}

async function decrementStock(id, quantity, executor = pool) {
  const [result] = await executor.execute(
    `UPDATE medicines
     SET stock = stock - ?, updated_at = NOW()
     WHERE id = ? AND is_active = 1 AND stock >= ?
       AND (expiry_date IS NULL OR expiry_date >= CURDATE())`,
    [quantity, id, quantity],
  )

  return result.affectedRows === 1
}

async function findForStockRestore(ids, executor = pool) {
  if (ids.length === 0) {
    return []
  }

  const placeholders = ids.map(() => '?').join(', ')
  const [rows] = await executor.execute(
    `SELECT id, stock
     FROM medicines
     WHERE id IN (${placeholders})
     ORDER BY id ASC
     FOR UPDATE`,
    ids,
  )

  return rows
}

async function increaseStock(id, quantity, executor = pool) {
  const [result] = await executor.execute(
    'UPDATE medicines SET stock = stock + ?, updated_at = NOW() WHERE id = ?',
    [quantity, id],
  )

  return result.affectedRows === 1
}

module.exports = {
  countActiveSearch,
  countMedicines,
  createMedicine,
  decrementStock,
  findActiveByIds,
  findById,
  findForOrdering,
  findForStockRestore,
  findMedicines,
  increaseStock,
  searchActive,
  softDeleteMedicine,
  updateMedicine,
}
