require('dotenv').config()

const API_BASE_URL = (
  process.env.API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')
const doctorId = Number(process.env.TEST_DOCTOR_ID || 1)

function assertLocalApi() {
  const { hostname } = new URL(API_BASE_URL)

  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname)) {
    throw new Error('This concurrency script only targets a local API server.')
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run booking concurrency checks in production.')
  }

  if (!Number.isSafeInteger(doctorId) || doctorId < 1) {
    throw new Error('TEST_DOCTOR_ID must be a positive integer.')
  }
}

async function request(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await response.text()
  let data

  try {
    data = text ? JSON.parse(text) : null
  } catch {
    throw new Error(`API returned a non-JSON response (${response.status}).`)
  }

  return { status: response.status, data }
}

async function login(email, password) {
  const response = await request('/auth/login', {
    method: 'POST',
    body: { email, password },
  })

  if (response.status !== 200 || !response.data.token) {
    throw new Error(`Could not log in ${email}: ${response.data.message}`)
  }

  return response.data.token
}

function formatMonth(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${date.getFullYear()}-${month}`
}

async function findFirstAvailableSlot(token) {
  const start = new Date()
  start.setDate(1)

  for (let monthOffset = 0; monthOffset < 3; monthOffset += 1) {
    const monthDate = new Date(start)
    monthDate.setMonth(monthDate.getMonth() + monthOffset)
    const month = formatMonth(monthDate)
    const calendar = await request(
      `/doctors/${doctorId}/availability?month=${month}`,
      { token },
    )

    if (calendar.status !== 200) {
      throw new Error(
        `Could not read the doctor calendar: ${calendar.data.message}`,
      )
    }

    for (const day of calendar.data.days) {
      if (day.status !== 'available') {
        continue
      }

      const dailySlots = await request(
        `/doctors/${doctorId}/slots?date=${day.date}`,
        { token },
      )

      if (dailySlots.status !== 200) {
        throw new Error(
          `Could not read slots for ${day.date}: ${dailySlots.data.message}`,
        )
      }

      const slot = dailySlots.data.slots.find((item) => item.available)

      if (slot) {
        return { date: day.date, slotTime: slot.time }
      }
    }
  }

  throw new Error('No available doctor slot was found in the next three months.')
}

async function main() {
  assertLocalApi()

  const [patientOneToken, patientTwoToken] = await Promise.all([
    login('priya@medicare.in', 'patient123'),
    login('rahul.verma@medicare.in', 'patient123'),
  ])
  const slot = await findFirstAvailableSlot(patientOneToken)
  const payload = {
    doctorId,
    date: slot.date,
    slotTime: slot.slotTime,
    reason: 'Automated concurrent-booking check.',
  }

  console.log(
    `Testing doctor ${doctorId} on ${slot.date} at ${slot.slotTime} with two patient accounts.`,
  )

  const results = await Promise.all([
    request('/appointments', {
      method: 'POST',
      token: patientOneToken,
      body: payload,
    }),
    request('/appointments', {
      method: 'POST',
      token: patientTwoToken,
      body: payload,
    }),
  ])

  for (const [index, result] of results.entries()) {
    const patientLabel = `Patient ${index + 1}`
    const message =
      result.data?.appointment?.id !== undefined
        ? `appointment ${result.data.appointment.id} created`
        : result.data?.message || 'request failed'
    console.log(`${patientLabel}: HTTP ${result.status} - ${message}`)
  }

  const winners = results.filter((result) => result.status === 201)
  const conflicts = results.filter(
    (result) =>
      result.status === 409 &&
      result.data?.message === 'Slot already booked',
  )

  if (winners.length !== 1 || conflicts.length !== 1) {
    throw new Error(
      'Expected exactly one successful booking and one "Slot already booked" conflict.',
    )
  }

  console.log(
    'PASS: the unique active-slot constraint allowed one booking and rejected the concurrent duplicate.',
  )
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
