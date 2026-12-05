const { pool } = require('../config/db')

function buildSearchCondition(search) {
  if (!search) {
    return { condition: '', values: [] }
  }

  return {
    condition: `WHERE LOWER(CONCAT_WS(' ', name, COALESCE(description, ''))) LIKE ?`,
    values: [`%${search.toLowerCase()}%`],
  }
}

async function count(search, executor = pool) {
  const { condition, values } = buildSearchCondition(search)
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM lab_tests
     ${condition}`,
    values,
  )

  return Number(rows[0].total)
}

async function findMany(search, pagination, executor = pool) {
  const { condition, values } = buildSearchCondition(search)
  const [rows] = await executor.execute(
    `SELECT id, name, description, price, turnaround_hours
     FROM lab_tests
     ${condition}
     ORDER BY name ASC, id ASC
     LIMIT ? OFFSET ?`,
    [...values, pagination.limit, pagination.offset],
  )

  return rows
}

async function findById(id, executor = pool, lock = false) {
  const [rows] = await executor.execute(
    `SELECT id, name, description, price, turnaround_hours,
            created_at, updated_at
     FROM lab_tests
     WHERE id = ?
     LIMIT 1
     ${lock ? 'FOR UPDATE' : ''}`,
    [id],
  )

  return rows[0] || null
}

async function create(test, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO lab_tests (name, description, price, turnaround_hours)
     VALUES (?, ?, ?, ?)`,
    [
      test.name,
      test.description ?? null,
      test.price,
      test.turnaroundHours,
    ],
  )

  return Number(result.insertId)
}

async function update(id, changes, executor = pool) {
  const columns = {
    name: ['name', changes.name],
    description: ['description', changes.description],
    price: ['price', changes.price],
    turnaroundHours: ['turnaround_hours', changes.turnaroundHours],
  }
  const entries = Object.values(columns).filter(([, value]) => value !== undefined)
  const assignments = entries.map(([column]) => `${column} = ?`)
  const values = entries.map(([, value]) => value)

  const [result] = await executor.execute(
    `UPDATE lab_tests
     SET ${assignments.join(', ')}, updated_at = NOW()
     WHERE id = ?`,
    [...values, id],
  )

  return result.affectedRows === 1
}

async function remove(id, executor = pool) {
  const [result] = await executor.execute(
    'DELETE FROM lab_tests WHERE id = ?',
    [id],
  )

  return result.affectedRows === 1
}

module.exports = {
  count,
  create,
  findById,
  findMany,
  remove,
  update,
}
