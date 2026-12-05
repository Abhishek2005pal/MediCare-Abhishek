const labTestsService = require('../services/labTests.service')

async function list(req, res) {
  const result = await labTestsService.listLabTests(req.validated.query)
  res.status(200).json(result)
}

async function create(req, res) {
  const labTest = await labTestsService.createLabTest(req.body)
  res.status(201).json({ labTest })
}

async function update(req, res) {
  const labTest = await labTestsService.updateLabTest(
    req.validated.params.id,
    req.body,
  )
  res.status(200).json({ labTest })
}

async function remove(req, res) {
  const labTest = await labTestsService.deleteLabTest(
    req.validated.params.id,
  )
  res.status(200).json({ labTest })
}

module.exports = { create, list, remove, update }
