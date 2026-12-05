const AppError = require('../utils/AppError')

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  let status = error instanceof AppError ? error.status : Number(error.status || error.statusCode)

  if (error.code === 'ER_DUP_ENTRY') {
    status = 409
  } else if (!Number.isInteger(status) || status < 400 || status > 599) {
    status = 500
  }

  if (status >= 500) {
    console.error(error)
  }

  const message =
    error.code === 'ER_DUP_ENTRY'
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
