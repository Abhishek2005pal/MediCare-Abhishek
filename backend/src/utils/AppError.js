class AppError extends Error {
  constructor(status, message, errors) {
    super(message)

    if (!Number.isInteger(status) || status < 400 || status > 599) {
      throw new TypeError('AppError status must be an HTTP error status.')
    }

    this.name = 'AppError'
    this.status = status

    if (errors) {
      this.errors = errors
    }
  }
}

module.exports = AppError
