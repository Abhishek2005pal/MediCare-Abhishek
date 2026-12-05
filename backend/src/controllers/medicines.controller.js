const medicinesService = require('../services/medicines.service')

async function list(req, res) {
  const result = await medicinesService.listMedicines(req.validated.query)
  res.status(200).json(result)
}

async function search(req, res) {
  const result = await medicinesService.searchMedicines(req.validated.query)
  res.status(200).json(result)
}

async function lowStock(req, res) {
  const result = await medicinesService.listLowStockMedicines(
    req.validated.query,
  )
  res.status(200).json(result)
}

async function create(req, res) {
  const medicine = await medicinesService.createMedicine(req.body)
  res.status(201).json({ medicine })
}

async function update(req, res) {
  const medicine = await medicinesService.updateMedicine(
    req.validated.params.id,
    req.body,
  )
  res.status(200).json({ medicine })
}

async function remove(req, res) {
  const medicine = await medicinesService.deleteMedicine(
    req.validated.params.id,
  )
  res.status(200).json({ medicine })
}

module.exports = {
  create,
  list,
  lowStock,
  remove,
  search,
  update,
}
