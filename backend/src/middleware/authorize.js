const AppError = require('../utils/AppError')
const { ROLES } = require('../utils/jwt')

function authorize(...roles) {
  if (roles.length === 0 || roles.some((role) => !ROLES.includes(role))) {
    throw new TypeError('authorize requires one or more valid user roles.')
  }

  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.'))
    }

    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'You do not have permission to access this resource.'))
    }

    return next()
  }
}

module.exports = authorize
