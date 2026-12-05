const bcrypt = require('bcrypt')
const AppError = require('../utils/AppError')
const { signToken } = require('../utils/jwt')
const { withTransaction } = require('../config/db')
const doctorsRepository = require('../repositories/doctors.repository')
const patientsRepository = require('../repositories/patients.repository')
const usersRepository = require('../repositories/users.repository')

const BCRYPT_COST = 10
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.'

async function register(input) {
  const existingUser = await usersRepository.findByEmail(input.email)

  if (existingUser) {
    throw new AppError(409, 'Email is already registered.')
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST)

  try {
    return await withTransaction(async (connection) => {
      const id = await usersRepository.createUser(
        {
          name: input.name,
          email: input.email,
          passwordHash,
          phone: input.phone,
          role: 'PATIENT',
        },
        connection,
      )

      await patientsRepository.createForUser(id, connection)

      return {
        id,
        name: input.name,
        email: input.email,
        role: 'PATIENT',
      }
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'Email is already registered.')
    }

    throw error
  }
}

async function login(input) {
  const user = await usersRepository.findAuthByEmail(input.email)

  if (!user || !user.is_active) {
    throw new AppError(401, INVALID_CREDENTIALS_MESSAGE)
  }

  const passwordMatches = await bcrypt.compare(input.password, user.password_hash)

  if (!passwordMatches || (input.role && input.role !== user.role)) {
    throw new AppError(401, INVALID_CREDENTIALS_MESSAGE)
  }

  const publicUser = {
    id: Number(user.id),
    name: user.name,
    email: user.email,
    role: user.role,
  }

  return {
    token: signToken(publicUser),
    user: publicUser,
  }
}

module.exports = { login, register }
