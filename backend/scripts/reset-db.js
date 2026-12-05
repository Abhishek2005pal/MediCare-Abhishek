const fs = require('node:fs/promises')
const path = require('node:path')
const dotenv = require('dotenv')
const mysql = require('mysql2/promise')

const backendRoot = path.resolve(__dirname, '..')
const repositoryRoot = path.resolve(backendRoot, '..')
const databaseName = 'medicare'

dotenv.config({ path: path.join(backendRoot, '.env') })

async function main() {
  if (!process.argv.includes('--confirm')) {
    throw new Error('This drops and recreates medicare. Rerun with --confirm to proceed.')
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to reset the database when NODE_ENV is production.')
  }

  if (process.env.DB_NAME && process.env.DB_NAME !== databaseName) {
    throw new Error(`DB_NAME must be "${databaseName}" because the schema targets that database.`)
  }

  const port = Number(process.env.DB_PORT || 3306)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port.')
  }

  const [schema, seed] = await Promise.all([
    fs.readFile(path.join(repositoryRoot, 'database', 'schema.sql'), 'utf8'),
    fs.readFile(path.join(repositoryRoot, 'database', 'seed.sql'), 'utf8'),
  ])
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  })

  try {
    await connection.query('SELECT 1')
    await connection.query('DROP DATABASE IF EXISTS `medicare`')
    await connection.query(schema)
    await connection.query(seed)
    console.log('Database medicare was recreated from schema.sql and seed.sql.')
  } finally {
    await connection.end()
  }
}

main().catch((error) => {
  console.error('Database reset failed:', error)
  process.exitCode = 1
})
