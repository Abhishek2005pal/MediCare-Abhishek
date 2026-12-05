const AppError = require('../utils/AppError')
const { withTransaction } = require('../config/db')
const { getPaginationParams, paginate } = require('../utils/pagination')
const medicinesRepository = require('../repositories/medicines.repository')
const ordersRepository = require('../repositories/orders.repository')

const MAX_STOCK = 4294967295
const MAX_TOTAL_CENTS = 9999999999n

function aggregateItems(items) {
  const quantities = new Map()

  for (const item of items) {
    const quantity = (quantities.get(item.medicineId) || 0) + item.qty

    if (quantity > MAX_STOCK) {
      throw new AppError(400, 'Requested quantity exceeds the supported limit.')
    }

    quantities.set(item.medicineId, quantity)
  }

  return [...quantities.entries()]
    .map(([medicineId, qty]) => ({ medicineId, qty }))
    .sort((left, right) => left.medicineId - right.medicineId)
}

function priceToCents(price) {
  const [whole, fraction = ''] = String(price).split('.')
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2))
}

function centsToPrice(cents) {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`
}

function toSummary(order) {
  return {
    id: Number(order.id),
    patientId: Number(order.patient_id),
    patientName: order.patient_name,
    prescriptionId:
      order.prescription_id === null ? null : Number(order.prescription_id),
    totalAmount: Number(order.total_amount),
    status: order.status,
    itemCount: Number(order.item_count),
    createdAt: order.created_at,
  }
}

async function loadDetails(id, user, executor) {
  const order = await ordersRepository.findByIdForUser(id, user, executor)

  if (!order) {
    throw new AppError(404, 'Order not found.')
  }

  const items = await ordersRepository.findItems(id, executor)

  return {
    id: Number(order.id),
    patientId: Number(order.patient_id),
    patientName: order.patient_name,
    prescriptionId:
      order.prescription_id === null ? null : Number(order.prescription_id),
    totalAmount: Number(order.total_amount),
    status: order.status,
    createdAt: order.created_at,
    items: items.map((item) => ({
      id: Number(item.id),
      medicineId: Number(item.medicine_id),
      medicineName: item.medicine_name,
      qty: Number(item.qty),
      unitPrice: Number(item.price),
    })),
  }
}

async function createOrder(patientUserId, input) {
  return withTransaction(async (connection) => {
    const patient = await ordersRepository.findPatientByUserIdForOrdering(
      patientUserId,
      connection,
    )

    if (!patient) {
      throw new AppError(404, 'Patient profile not found.')
    }

    if (input.prescriptionId !== undefined && input.prescriptionId !== null) {
      const prescription = await ordersRepository.findOwnedPrescription(
        input.prescriptionId,
        patient.id,
        connection,
      )

      if (!prescription) {
        throw new AppError(404, 'Prescription not found.')
      }
    }

    const items = aggregateItems(input.items)
    const medicineIds = items.map((item) => item.medicineId)
    const lockedMedicines = await medicinesRepository.findForOrdering(
      medicineIds,
      connection,
    )
    const medicinesById = new Map(
      lockedMedicines.map((medicine) => [Number(medicine.id), medicine]),
    )

    if (lockedMedicines.length !== medicineIds.length) {
      throw new AppError(404, 'Medicine not found.')
    }

    let totalCents = 0n
    const orderItems = []

    for (const item of items) {
      const medicine = medicinesById.get(item.medicineId)

      if (!Number(medicine.is_active)) {
        throw new AppError(404, 'Medicine not found.')
      }

      if (Number(medicine.is_expired)) {
        throw new AppError(400, `${medicine.name} is expired and cannot be ordered.`)
      }

      const stock = Number(medicine.stock)

      if (stock === 0) {
        throw new AppError(400, `${medicine.name} is out of stock.`)
      }

      if (item.qty > stock) {
        throw new AppError(400, `Only ${stock} left in stock.`)
      }

      const unitPriceCents = priceToCents(medicine.price)
      totalCents += unitPriceCents * BigInt(item.qty)

      if (totalCents > MAX_TOTAL_CENTS) {
        throw new AppError(400, 'Order total exceeds the supported limit.')
      }

      orderItems.push({
        medicineId: item.medicineId,
        qty: item.qty,
        price: medicine.price,
      })
    }

    for (const item of items) {
      const updated = await medicinesRepository.decrementStock(
        item.medicineId,
        item.qty,
        connection,
      )

      if (!updated) {
        throw new AppError(409, 'Stock changed while creating the order. Please retry.')
      }
    }

    const orderId = await ordersRepository.createOrder(
      {
        patientId: patient.id,
        prescriptionId: input.prescriptionId,
        totalAmount: centsToPrice(totalCents),
      },
      connection,
    )
    await ordersRepository.createItems(orderId, orderItems, connection)

    return loadDetails(
      orderId,
      { id: patientUserId, role: 'PATIENT' },
      connection,
    )
  })
}

async function listOrders(query, user) {
  const pagination = getPaginationParams(query)
  const [total, rows] = await Promise.all([
    ordersRepository.countOrders(query, user),
    ordersRepository.findMany(query, user, pagination),
  ])

  return paginate(
    rows.map(toSummary),
    total,
    pagination.page,
    pagination.limit,
  )
}

async function getOrder(id, user) {
  return loadDetails(id, user)
}

async function updateOrderStatus(id, status) {
  return withTransaction(async (connection) => {
    const order = await ordersRepository.findOrderForUpdate(id, connection)

    if (!order) {
      throw new AppError(404, 'Order not found.')
    }

    if (order.status !== 'PENDING') {
      throw new AppError(409, 'Only pending orders can be updated.')
    }

    if (status === 'CANCELLED') {
      const items = await ordersRepository.findItemsForRestore(id, connection)
      const quantities = new Map()

      for (const item of items) {
        const medicineId = Number(item.medicine_id)
        const quantity = (quantities.get(medicineId) || 0) + Number(item.qty)
        quantities.set(medicineId, quantity)
      }

      const medicineIds = [...quantities.keys()].sort((left, right) => left - right)
      const medicines = await medicinesRepository.findForStockRestore(
        medicineIds,
        connection,
      )
      const medicinesById = new Map(
        medicines.map((medicine) => [Number(medicine.id), medicine]),
      )

      if (medicines.length !== medicineIds.length) {
        throw new AppError(409, 'Order stock could not be restored.')
      }

      for (const medicineId of medicineIds) {
        const currentStock = Number(medicinesById.get(medicineId).stock)
        const restoredStock = currentStock + quantities.get(medicineId)

        if (restoredStock > MAX_STOCK) {
          throw new AppError(409, 'Order stock cannot be restored without exceeding the stock limit.')
        }

        const updated = await medicinesRepository.increaseStock(
          medicineId,
          quantities.get(medicineId),
          connection,
        )

        if (!updated) {
          throw new AppError(409, 'Order stock could not be restored.')
        }
      }
    }

    const updated = await ordersRepository.updatePendingStatus(
      id,
      status,
      connection,
    )

    if (!updated) {
      throw new AppError(409, 'Order status changed. Please retry.')
    }

    return loadDetails(id, { role: 'ADMIN' }, connection)
  })
}

module.exports = {
  createOrder,
  getOrder,
  listOrders,
  updateOrderStatus,
}
