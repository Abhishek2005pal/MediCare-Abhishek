const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const { getPaginationParams, paginate } = require('../utils/pagination')
const medicinesRepository = require('../repositories/medicines.repository')
const { formatDate } = require('../utils/doctorSchedule')

function toMedicine(medicine) {
  return {
    id: Number(medicine.id),
    name: medicine.name,
    category: medicine.category,
    description: medicine.description,
    price: Number(medicine.price),
    stock: Number(medicine.stock),
    expiryDate: medicine.expiry_date ? formatDate(medicine.expiry_date) : null,
    isActive: Boolean(Number(medicine.is_active)),
    flags: {
      lowStock: Number(medicine.stock) < 10,
      outOfStock: Number(medicine.stock) === 0,
      expired: Boolean(Number(medicine.is_expired)),
    },
    createdAt: medicine.created_at,
    updatedAt: medicine.updated_at,
  }
}

async function searchMedicines(query) {
  const pagination = getPaginationParams(query)
  const [total, rows] = await Promise.all([
    medicinesRepository.countActiveSearch(query.q),
    medicinesRepository.searchActive(query.q, pagination),
  ])

  return paginate(
    rows.map((medicine) => ({
      id: Number(medicine.id),
      name: medicine.name,
      category: medicine.category,
      price: Number(medicine.price),
      stock: Number(medicine.stock),
    })),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function listMedicines(query) {
  const pagination = getPaginationParams(query)
  const [total, rows] = await Promise.all([
    medicinesRepository.countMedicines(query),
    medicinesRepository.findMedicines(query, pagination),
  ])

  return paginate(
    rows.map(toMedicine),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function listLowStockMedicines(query) {
  const pagination = getPaginationParams(query)
  const [total, rows] = await Promise.all([
    medicinesRepository.countMedicines(query, undefined, true),
    medicinesRepository.findMedicines(query, pagination, undefined, true),
  ])

  return paginate(
    rows.map(toMedicine),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function createMedicine(input) {
  const id = await medicinesRepository.createMedicine(input)
  const medicine = await medicinesRepository.findById(id)
  return toMedicine(medicine)
}

async function updateMedicine(id, changes) {
  return withTransaction(async (connection) => {
    const existing = await medicinesRepository.findById(
      id,
      connection,
      true,
    )

    if (!existing || !Number(existing.is_active)) {
      throw new AppError(404, 'Medicine not found.')
    }

    await medicinesRepository.updateMedicine(id, changes, connection)
    const updated = await medicinesRepository.findById(id, connection)
    return toMedicine(updated)
  })
}

async function deleteMedicine(id) {
  return withTransaction(async (connection) => {
    const existing = await medicinesRepository.findById(
      id,
      connection,
      true,
    )

    if (!existing) {
      throw new AppError(404, 'Medicine not found.')
    }

    if (Number(existing.is_active)) {
      const deleted = await medicinesRepository.softDeleteMedicine(
        id,
        connection,
      )

      if (!deleted) {
        throw new AppError(409, 'Medicine status changed. Please retry.')
      }
    }

    const medicine = await medicinesRepository.findById(id, connection)
    return toMedicine(medicine)
  })
}

module.exports = {
  createMedicine,
  deleteMedicine,
  listLowStockMedicines,
  listMedicines,
  searchMedicines,
  updateMedicine,
}
