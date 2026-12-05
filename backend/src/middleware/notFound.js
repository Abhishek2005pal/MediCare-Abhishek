const AppError = require('../utils/AppError')

function notFound(req, res, next) {
  return next(new AppError(404, 'Route not found.'))
}

module.exports = notFound
