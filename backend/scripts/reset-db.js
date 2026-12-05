const fs = require('node:fs/promises')
const path = require('node:path')
const dotenv = require('dotenv')
const mysql = require('mysql2/promise')
const { getDatabaseErrorHint } = require('../src/utils/databaseErrorHints')

const backendRoot = path.resolve(__dirname, '..')
const repositoryRoot = path.resolve(backendRoot, '..')
const retryableConnectionErrors = new Set(['ETIMEDOUT', 'ECONNRESET'])

dotenv.config({ path: path.resolve(backendRoot, '.env') })

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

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
    multipleStatements: true,
  }

  if (String(process.env.DB_SSL).toLowerCase() === 'true') {
    options.ssl = { rejectUnauthorized: false }
  }

  return options
}

async function connectWithRetries(options) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      return await mysql.createConnection(options)
    } catch (error) {
      if (!retryableConnectionErrors.has(error.code) || attempt === 4) {
        throw error
      }

      console.warn(`Connection failed (${error.code}); retrying in 2 seconds (${attempt}/3).`)
      await delay(2000)
    }
  }
}

function splitSqlStatements(sql) {
  const statements = []
  let statement = ''
  let quote = null
  let lineComment = false
  let blockComment = false
  let escaped = false

  for (let index = 0; index < sql.length; index += 1) {
    const character = sql[index]
    const nextCharacter = sql[index + 1]

    if (lineComment) {
      statement += character
      if (character === '\n') lineComment = false
      continue
    }

    if (blockComment) {
      statement += character
      if (character === '*' && nextCharacter === '/') {
        statement += nextCharacter
        index += 1
        blockComment = false
      }
      continue
    }

    if (quote) {
      statement += character
      if (escaped) {
        escaped = false
        continue
      }
      if (character === '\\') {
        escaped = true
        continue
      }
      if (character === quote) {
        if (nextCharacter === quote) {
          statement += nextCharacter
          index += 1
        } else {
          quote = null
        }
      }
      continue
    }

    if (character === '-' && nextCharacter === '-' && /\s/.test(sql[index + 2] || ' ')) {
      statement += '--'
      index += 1
      lineComment = true
      continue
    }
    if (character === '#') {
      statement += character
      lineComment = true
      continue
    }
    if (character === '/' && nextCharacter === '*') {
      statement += '/*'
      index += 1
      blockComment = true
      continue
    }
    if (character === "'" || character === '"' || character === '`') {
      quote = character
      statement += character
      continue
    }
    if (character === ';') {
      if (statement.trim()) statements.push(statement.trim())
      statement = ''
      continue
    }

    statement += character
  }

  if (statement.trim()) statements.push(statement.trim())
  return statements
}

async function executeStatement(connection, statement, values) {
  try {
    return await connection.query(statement, values)
  } catch (error) {
    error.failedStatement = statement
    throw error
  }
}

async function executeSqlFile(connection, filePath, label) {
  const sql = await fs.readFile(filePath, 'utf8')
  const statements = splitSqlStatements(sql)

  for (const statement of statements) {
    try {
      await executeStatement(connection, statement)
    } catch (error) {
      error.sqlFile = path.basename(filePath)
      throw error
    }
  }

  console.log(`${label}: executed ${statements.length} statements.`)
}

async function dropExistingTables(connection, databaseName) {
  await executeStatement(connection, 'SET FOREIGN_KEY_CHECKS = 0')

  try {
    const [tables] = await executeStatement(
      connection,
      `SELECT TABLE_NAME AS tableName
       FROM information_schema.tables
       WHERE table_schema = ? AND table_type = 'BASE TABLE'`,
      [databaseName],
    )

    console.log(`Dropping ${tables.length} existing tables from the configured database...`)

    for (const table of tables) {
      const escapedName = table.tableName.replace(/`/g, '``')
      await executeStatement(connection, `DROP TABLE IF EXISTS \`${escapedName}\``)
    }
  } finally {
    await executeStatement(connection, 'SET FOREIGN_KEY_CHECKS = 1')
  }
}

async function main() {
  if (!process.argv.includes('--yes')) {
    console.log(
      'No changes made. With --yes, this script will drop every table in the configured database, recreate the schema, and insert the seed data.',
    )
    return
  }

  console.log('Loading database configuration from backend/.env...')
  const options = getConnectionOptions()
  let connection

  try {
    console.log('Connecting to the configured database...')
    connection = await connectWithRetries(options)
    console.log('Connected to the configured database.')

    await dropExistingTables(connection, options.database)

    const schemaPath = path.resolve(repositoryRoot, 'database', 'schema.sql')
    const seedPath = path.resolve(repositoryRoot, 'database', 'seed.sql')

    console.log('Applying database/schema.sql...')
    await executeSqlFile(connection, schemaPath, 'Schema')
    console.log('Applying database/seed.sql...')
    await executeSqlFile(connection, seedPath, 'Seed data')

    console.log('Verifying seeded row counts...')
    const counts = {}
    for (const table of ['users', 'doctors', 'medicines', 'appointments']) {
      const [[row]] = await executeStatement(
        connection,
        `SELECT COUNT(*) AS rowCount FROM \`${table}\``,
      )
      counts[table] = row.rowCount
    }

    console.log(
      `Setup complete. users=${counts.users}, doctors=${counts.doctors}, medicines=${counts.medicines}, appointments=${counts.appointments}.`,
    )
  } finally {
    if (connection) await connection.end()
  }
}

main().catch((error) => {
  if (error.code) {
    console.error(`Database setup failed (${error.code}): ${getDatabaseErrorHint(error.code)}.`)
  } else {
    console.error(`Database setup failed: ${error.message}`)
  }

  if (error.failedStatement) {
    const fileContext = error.sqlFile ? ` in ${error.sqlFile}` : ''
    console.error(`Failed SQL statement${fileContext}:\n${error.failedStatement}`)
  }

  process.exitCode = 1
})
