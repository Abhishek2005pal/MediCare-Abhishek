const { pool } = require('../config/db')

async function createForUser(userId, executor = pool) {
  await executor.execute(
    'INSERT INTO patients (user_id) VALUES (?)',
    [userId],
  )
}

async function findByUserId(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, age, gender, blood_group, address, allergies, emergency_contact
     FROM patients
     WHERE user_id = ?
     LIMIT 1`,
    [userId],
  )

  return rows[0] || null
}

async function updateByUserId(userId, fields, executor = pool) {
  const columns = {
    address: 'address',
    age: 'age',
    gender: 'gender',
    blood_group: 'blood_group',
    allergies: 'allergies',
    emergency_contact: 'emergency_contact',
  }
  const updates = Object.entries(columns)
    .filter(([field]) => Object.hasOwn(fields, field))
    .map(([field, column]) => [column, fields[field]])

  if (updates.length === 0) {
    return
  }

  const assignments = updates.map(([column]) => `${column} = ?`).join(', ')
  await executor.execute(
    `UPDATE patients SET ${assignments}, updated_at = NOW() WHERE user_id = ?`,
    [...updates.map(([, value]) => value), userId],
  )
}

module.exports = { createForUser, findByUserId, updateByUserId }
