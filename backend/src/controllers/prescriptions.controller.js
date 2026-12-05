const prescriptionsService = require('../services/prescriptions.service')

async function create(req, res) {
  const prescription = await prescriptionsService.createPrescription(
    req.user.id,
    req.body,
  )

  res.status(201).json({ prescription })
}

async function list(req, res) {
  const result = await prescriptionsService.listPrescriptions(
    req.validated.query,
    req.user,
  )

  res.status(200).json(result)
}

async function getById(req, res) {
  const prescription = await prescriptionsService.getPrescription(
    req.validated.params.id,
    req.user,
  )

  res.status(200).json({ prescription })
}

async function update(req, res) {
  const prescription = await prescriptionsService.updatePrescription(
    req.validated.params.id,
    req.user.id,
    req.body,
  )

  res.status(200).json({ prescription })
}

module.exports = {
  create,
  getById,
  list,
  update,
}
