const path = require('node:path')
const dotenv = require('dotenv')
const mysql = require('mysql2/promise')
const { getDatabaseErrorHint } = require('../src/utils/databaseErrorHints')

dotenv.config({ path: path.resolve(__dirname, '..', '.env') })

function getConnectionOptions() {
  const requiredVariables = ['DB_HOST', 'DB_USER', 'DB_NAME']
  const missingVariables = requiredVariables.filter(
    (name) => !process.env[name]?.trim(),
  )

  if (missingVariables.length > 0) {
    throw new Error(`Missing required environment variable(s): ${missingVariables.join(', ')}.`)
  }

  const port = Number(process.env.DB_PORT || 3306)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port.')
  }

  const options = {
    host: process.env.DB_HOST,
    port,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    connectTimeout: 20000,
  }

  if (String(process.env.DB_SSL).toLowerCase() === 'true') {
    options.ssl = { rejectUnauthorized: false }
  }

  return options
}

async function main() {
  let connection

  try {
    connection = await mysql.createConnection(getConnectionOptions())
    const [[version]] = await connection.query('SELECT VERSION() AS version')
    const [[database]] = await connection.query('SELECT DATABASE() AS databaseName')
    const [[tables]] = await connection.query(
      `SELECT COUNT(*) AS tableCount
       FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'`,
    )

    console.log(`MySQL version: ${version.version}`)
    const versionParts = version.version.match(/^(\d+)\.(\d+)/)
    if (
      versionParts &&
      (Number(versionParts[1]) < 5 ||
        (Number(versionParts[1]) === 5 && Number(versionParts[2]) < 6))
    ) {
      console.log(
        `Hosted MySQL ${version.version}: the schema is written for MySQL 5.5 compatibility`,
      )
    }
    console.log(`Current database: ${database.databaseName}`)
    console.log(`Table count: ${tables.tableCount}`)

    try {
      const [[users]] = await connection.query('SELECT COUNT(*) AS userCount FROM users')
      console.log(`User count: ${users.userCount}`)
    } catch (error) {
      if (error.code === 'ER_NO_SUCH_TABLE') {
        console.log('User count: unavailable (the users table does not exist)')
      }
      throw error
    }
  } finally {
    if (connection) await connection.end()
  }
}

main().catch((error) => {
  if (error.code) {
    console.error(`Database check failed (${error.code}): ${getDatabaseErrorHint(error.code)}.`)
  } else {
    console.error(`Database check failed: ${error.message}`)
  }
  process.exitCode = 1
})
