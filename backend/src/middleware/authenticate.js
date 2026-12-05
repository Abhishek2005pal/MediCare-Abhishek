const jwt = require('jsonwebtoken')
const AppError = require('../utils/AppError')
const { userClaimsSchema, verifyToken } = require('../utils/jwt')

function authenticate(req, res, next) {
  const authorization = req.get('authorization')
  const match = authorization && /^Bearer\s+(\S+)$/i.exec(authorization)

  if (!match) {
    return next(new AppError(401, 'Authentication required.'))
  }

  let decoded

  try {
    decoded = verifyToken(match[1])
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return next(new AppError(401, 'Invalid or expired token.'))
    }

    return next(error)
  }

  const result = userClaimsSchema.safeParse(decoded)

  if (!result.success) {
    return next(new AppError(401, 'Invalid or expired token.'))
  }

  req.user = result.data
  return next()
}

module.exports = authenticate
