const AppError = require('../utils/AppError')

const DATABASE_CONNECTION_CODES = new Set([
  'ETIMEDOUT',
  'ECONNREFUSED',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
  'ENOTFOUND',
  'ECONNRESET',
  'EPIPE',
  'PROTOCOL_CONNECTION_LOST',
  'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'ER_NOT_SUPPORTED_AUTH_MODE',
  'ER_CON_COUNT_ERROR',
  'ER_TOO_MANY_USER_CONNECTIONS',
])

function isDatabaseConnectionError(error) {
  return (
    DATABASE_CONNECTION_CODES.has(error.code) ||
    (error.fatal && error.syscall === 'connect')
  )
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  const databaseUnavailable = isDatabaseConnectionError(error)
  const databaseSchemaMissing = error.code === 'ER_NO_SUCH_TABLE'
  let status = databaseUnavailable || databaseSchemaMissing
    ? 503
    : error instanceof AppError
      ? error.status
      : Number(error.status || error.statusCode)

  if (error.code === 'ER_DUP_ENTRY') {
    status = 409
  } else if (!Number.isInteger(status) || status < 400 || status > 599) {
    status = 500
  }

  if (status >= 500) {
    console.error(error)
  }

  const message =
    databaseSchemaMissing
      ? 'Database schema is not initialized'
      : databaseUnavailable
      ? 'Database unavailable'
      : error.code === 'ER_DUP_ENTRY'
      ? 'A record with that value already exists.'
      : status >= 500
        ? 'Internal server error.'
        : error.message || 'Request failed.'

  const response = {
    message,
    status,
    timestamp: new Date().toISOString(),
  }

  if (status < 500 && Array.isArray(error.errors)) {
    response.errors = error.errors
  }

  return res.status(status).json(response)
}

module.exports = errorHandler
