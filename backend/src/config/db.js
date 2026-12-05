const path = require('node:path')
const dotenv = require('dotenv')
const mysql = require('mysql2/promise')

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const port = Number(process.env.DB_PORT || 3306)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DB_PORT must be a valid TCP port.')
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'medicare',
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
})

async function withTransaction(callback) {
  if (typeof callback !== 'function') {
    throw new TypeError('withTransaction requires a callback.')
  }

  const connection = await pool.getConnection()
  let transactionStarted = false

  try {
    await connection.beginTransaction()
    transactionStarted = true

    const result = await callback(connection)

    await connection.commit()
    transactionStarted = false
    return result
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        throw new AggregateError(
          [error, rollbackError],
          'The database transaction failed and could not be rolled back.',
          { cause: error },
        )
      }
    }

    throw error
  } finally {
    connection.release()
  }
}

module.exports = { pool, withTransaction }
