const { testConnection } = require('./config/db')
const { getDatabaseErrorHint } = require('./utils/databaseErrorHints')
const app = require('./app')

const port = process.env.PORT || 5000
const retryableConnectionErrors = new Set(['ETIMEDOUT', 'ECONNRESET'])

app.listen(port, () => {
  console.log(`MediCare API listening on port ${port}`)
})

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function checkDatabaseConnection() {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      await testConnection()
      console.log(
        `MySQL connected to ${process.env.DB_HOST}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME} as ${process.env.DB_USER}`,
      )
      return
    } catch (error) {
      const code = error.code || 'UNKNOWN'

      if (retryableConnectionErrors.has(code) && attempt < 4) {
        console.error(`MySQL connection failed (${code}); retrying in 2 seconds (${attempt}/3).`)
        await delay(2000)
        continue
      }

      console.error(`MySQL connection failed (${code}): ${getDatabaseErrorHint(code)}.`)
      return
    }
  }
}

checkDatabaseConnection()
