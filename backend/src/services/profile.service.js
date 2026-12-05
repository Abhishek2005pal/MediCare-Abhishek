const bcrypt = require('bcrypt')
const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const doctorsRepository = require('../repositories/doctors.repository')
const patientsRepository = require('../repositories/patients.repository')
const usersRepository = require('../repositories/users.repository')

const BCRYPT_COST = 10
const COMMON_PROFILE_FIELDS = ['name', 'phone']
const PROFILE_FIELDS_BY_ROLE = {
  PATIENT: [
    'address',
    'age',
    'gender',
    'blood_group',
    'allergies',
    'emergency_contact',
  ],
  DOCTOR: [
    'timings',
    'consultation_fee',
    'experience_years',
    'specialization',
    'bio',
    'qualifications',
  ],
  PHARMACIST: [],
  ADMIN: [],
}

function selectFields(source, fields) {
  return Object.fromEntries(
    Object.entries(source).filter(([field]) => fields.includes(field)),
  )
}

async function getMe(userId) {
  const account = await usersRepository.findById(userId)

  if (!account) {
    throw new AppError(404, 'User account not found.')
  }

  const user = {
    id: Number(account.id),
    name: account.name,
    email: account.email,
    phone: account.phone,
    role: account.role,
  }

  if (account.role === 'PATIENT') {
    user.profile = await patientsRepository.findByUserId(userId)
  } else if (account.role === 'DOCTOR') {
    const profile = await doctorsRepository.findByUserId(userId)

    if (profile) {
      profile.timings = JSON.parse(profile.timings)
    }

    user.profile = profile
  }

  if (
    (account.role === 'PATIENT' || account.role === 'DOCTOR') &&
    !user.profile
  ) {
    throw new AppError(404, 'User profile not found.')
  }

  return user
}

async function updateProfile(userId, input) {
  const account = await usersRepository.findById(userId)

  if (!account) {
    throw new AppError(404, 'User account not found.')
  }

  const allowedFields = [
    ...COMMON_PROFILE_FIELDS,
    ...(PROFILE_FIELDS_BY_ROLE[account.role] || []),
  ]
  const unsupportedFields = Object.keys(input).filter(
    (field) => !allowedFields.includes(field),
  )

  if (unsupportedFields.length > 0) {
    throw new AppError(
      400,
      'Some profile fields are not supported for this account role.',
      unsupportedFields.map((field) => ({
        field,
        message: 'This field cannot be updated for this account role.',
      })),
    )
  }

  const userFields = selectFields(input, COMMON_PROFILE_FIELDS)
  const roleFields = selectFields(
    input,
    PROFILE_FIELDS_BY_ROLE[account.role] || [],
  )

  if (account.role === 'DOCTOR' && Object.hasOwn(roleFields, 'timings')) {
    roleFields.timings = JSON.stringify(roleFields.timings)
  }

  await withTransaction(async (connection) => {
    if (Object.keys(userFields).length > 0) {
      await usersRepository.updateProfile(userId, userFields, connection)
    }

    if (Object.keys(roleFields).length === 0) {
      return
    }

    if (account.role === 'PATIENT') {
      const patient = await patientsRepository.findByUserId(userId, connection)

      if (!patient) {
        throw new AppError(404, 'Patient profile not found.')
      }

      await patientsRepository.updateByUserId(userId, roleFields, connection)
    } else if (account.role === 'DOCTOR') {
      const doctor = await doctorsRepository.findByUserId(userId, connection)

      if (!doctor) {
        throw new AppError(404, 'Doctor profile not found.')
      }

      await doctorsRepository.updateByUserId(userId, roleFields, connection)
    }
  })

  return getMe(userId)
}

async function updatePassword(userId, currentPassword, newPassword) {
  const user = await usersRepository.findAuthById(userId)

  if (!user || !user.is_active) {
    throw new AppError(401, 'User account is inactive or unavailable.')
  }

  const currentPasswordMatches = await bcrypt.compare(
    currentPassword,
    user.password_hash,
  )

  if (!currentPasswordMatches) {
    throw new AppError(401, 'Current password is incorrect.')
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST)
  await usersRepository.updatePasswordHash(userId, passwordHash)

  return { message: 'Password updated successfully.' }
}

module.exports = { getMe, updatePassword, updateProfile }
