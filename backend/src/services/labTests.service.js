const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const { getPaginationParams, paginate } = require('../utils/pagination')
const labTestsRepository = require('../repositories/labTests.repository')

function toLabTest(test) {
  return {
    id: Number(test.id),
    name: test.name,
    description: test.description,
    price: Number(test.price),
    turnaroundHours: Number(test.turnaround_hours),
    createdAt: test.created_at,
    updatedAt: test.updated_at,
  }
}

async function listLabTests(query) {
  const pagination = getPaginationParams(query)
  const [total, rows] = await Promise.all([
    labTestsRepository.count(query.search),
    labTestsRepository.findMany(query.search, pagination),
  ])

  return paginate(
    rows.map(toLabTest),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function createLabTest(input) {
  const id = await labTestsRepository.create(input)
  const test = await labTestsRepository.findById(id)
  return toLabTest(test)
}

async function updateLabTest(id, changes) {
  return withTransaction(async (connection) => {
    const existing = await labTestsRepository.findById(
      id,
      connection,
      true,
    )

    if (!existing) {
      throw new AppError(404, 'Lab test not found.')
    }

    await labTestsRepository.update(id, changes, connection)
    const updated = await labTestsRepository.findById(id, connection)
    return toLabTest(updated)
  })
}

async function deleteLabTest(id) {
  try {
    return await withTransaction(async (connection) => {
      const existing = await labTestsRepository.findById(
        id,
        connection,
        true,
      )

      if (!existing) {
        throw new AppError(404, 'Lab test not found.')
      }

      await labTestsRepository.remove(id, connection)
      return toLabTest(existing)
    })
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      throw new AppError(409, 'Lab test has bookings and cannot be deleted.')
    }

    throw error
  }
}

module.exports = {
  createLabTest,
  deleteLabTest,
  listLabTests,
  updateLabTest,
}
