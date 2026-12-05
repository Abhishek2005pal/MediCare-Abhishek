const path = require('node:path')
const dotenv = require('dotenv')
const mysql = require('mysql2/promise')

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const requiredEnvironmentVariables = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET']
const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
  (name) => !process.env[name]?.trim(),
)

if (missingEnvironmentVariables.length > 0) {
  throw new Error(
    `Missing required environment variable(s): ${missingEnvironmentVariables.join(', ')}. Set them in backend/.env.`,
  )
}

const port = Number(process.env.DB_PORT || 3306)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DB_PORT must be a valid TCP port.')
}

const requestedConnectionLimit = Number(process.env.DB_CONNECTION_LIMIT || 3)

if (!Number.isInteger(requestedConnectionLimit) || requestedConnectionLimit < 1) {
  throw new Error('DB_CONNECTION_LIMIT must be a positive integer.')
}

const poolOptions = {
  host: process.env.DB_HOST,
  port,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: Math.min(requestedConnectionLimit, 5),
  queueLimit: 0,
  connectTimeout: 20000,
  enableKeepAlive: true,
}

if (String(process.env.DB_SSL).toLowerCase() === 'true') {
  poolOptions.ssl = { rejectUnauthorized: false }
}

const pool = mysql.createPool(poolOptions)

async function testConnection() {
  await pool.query('SELECT 1')
}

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

module.exports = { pool, testConnection, withTransaction }
