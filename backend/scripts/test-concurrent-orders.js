const { pool } = require('../src/config/db')

const apiBaseUrl = process.env.API_BASE_URL || 'http://localhost:5000/api'
const patientToken = process.env.PATIENT_TOKEN
const medicineId = Number(process.env.TEST_MEDICINE_ID)
const quantity = Number(process.env.TEST_ORDER_QTY)

async function main() {
  try {
    if (!patientToken) {
      throw new Error('Set PATIENT_TOKEN to a valid patient JWT.')
    }

    if (
      !Number.isSafeInteger(medicineId) ||
      medicineId < 1 ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1
    ) {
      throw new Error('Set TEST_MEDICINE_ID and a positive TEST_ORDER_QTY.')
    }

    const [beforeRows] = await pool.execute(
      `SELECT stock, is_active,
              (expiry_date IS NOT NULL AND expiry_date < CURDATE()) AS is_expired
       FROM medicines
       WHERE id = ?
       LIMIT 1`,
      [medicineId],
    )
    const before = beforeRows[0]

    if (!before || !Number(before.is_active) || Number(before.is_expired)) {
      throw new Error('The selected medicine must exist, be active, and not be expired.')
    }

    const initialStock = Number(before.stock)

    if (initialStock < quantity || initialStock >= quantity * 2) {
      throw new Error(
        'For a deterministic race, stock must be at least one requested quantity and less than two.',
      )
    }

    const requestOrder = async () => {
      const response = await fetch(`${apiBaseUrl}/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${patientToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [{ medicineId, qty: quantity }],
        }),
      })

      return {
        status: response.status,
        body: await response.json(),
      }
    }

    const results = await Promise.all([requestOrder(), requestOrder()])
    const [afterRows] = await pool.execute(
      'SELECT stock FROM medicines WHERE id = ? LIMIT 1',
      [medicineId],
    )
    const finalStock = Number(afterRows[0].stock)
    const successfulOrders = results.filter((result) => result.status === 201)
    const rejectedOrders = results.filter((result) => result.status === 400)
    const expectedStock = initialStock - quantity

    if (
      successfulOrders.length !== 1 ||
      rejectedOrders.length !== 1 ||
      finalStock < 0 ||
      finalStock !== expectedStock
    ) {
      throw new Error(
        `Race check failed: expected one success, one 400 rejection, and stock ${expectedStock}; observed ${JSON.stringify(
          {
            statuses: results.map((result) => result.status),
            finalStock,
          },
        )}.`,
      )
    }

    console.log(
      JSON.stringify(
        {
          result: 'passed',
          concurrentRequests: results.length,
          statuses: results.map((result) => result.status),
          initialStock,
          quantityPerOrder: quantity,
          finalStock,
          rejectedMessage: rejectedOrders[0].body.message,
        },
        null,
        2,
      ),
    )
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
