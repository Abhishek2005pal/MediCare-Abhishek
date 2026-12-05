const jwt = require('jsonwebtoken')
const { z } = require('zod')
const AppError = require('./AppError')

const ROLES = ['PATIENT', 'DOCTOR', 'PHARMACIST', 'ADMIN']
const userClaimsSchema = z.object({
  id: z.number().int().positive(),
  email: z.string().email(),
  role: z.enum(ROLES),
})

function getSecret() {
  if (!process.env.JWT_SECRET) {
    throw new AppError(500, 'JWT_SECRET is not configured.')
  }

  return process.env.JWT_SECRET
}

function signToken(payload) {
  const claims = userClaimsSchema.parse(payload)

  return jwt.sign(claims, getSecret(), {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  })
}

function verifyToken(token) {
  return jwt.verify(token, getSecret(), { algorithms: ['HS256'] })
}

module.exports = { ROLES, signToken, userClaimsSchema, verifyToken }
