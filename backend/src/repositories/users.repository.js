const { pool } = require('../config/db')

async function findByEmail(email, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, name, email, phone, role, is_active, created_at, updated_at
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email],
  )

  return rows[0] || null
}

async function findAuthByEmail(email, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, name, email, phone, role, password_hash, is_active
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email],
  )

  return rows[0] || null
}

async function findById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, name, email, phone, role, is_active, created_at, updated_at
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [id],
  )

  return rows[0] || null
}

async function findAuthById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, password_hash, is_active
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [id],
  )

  return rows[0] || null
}

async function createUser(user, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO users (name, email, password_hash, phone, role)
     VALUES (?, ?, ?, ?, ?)`,
    [user.name, user.email, user.passwordHash, user.phone, user.role],
  )

  return Number(result.insertId)
}

async function updateProfile(id, fields, executor = pool) {
  const columns = {
    name: 'name',
    email: 'email',
    phone: 'phone',
  }
  const updates = Object.entries(columns)
    .filter(([field]) => Object.hasOwn(fields, field))
    .map(([field, column]) => [column, fields[field]])

  if (updates.length === 0) {
    return
  }

  const assignments = updates.map(([column]) => `${column} = ?`).join(', ')
  await executor.execute(
    `UPDATE users SET ${assignments}, updated_at = NOW() WHERE id = ?`,
    [...updates.map(([, value]) => value), id],
  )
}

async function updatePasswordHash(id, passwordHash, executor = pool) {
  await executor.execute(
    'UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?',
    [passwordHash, id],
  )
}

module.exports = {
  createUser,
  findAuthByEmail,
  findAuthById,
  findByEmail,
  findById,
  updatePasswordHash,
  updateProfile,
}
