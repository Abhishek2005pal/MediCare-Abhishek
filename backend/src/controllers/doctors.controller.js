const doctorsService = require('../services/doctors.service')

async function list(req, res) {
  const result = await doctorsService.listDoctors(req.validated.query)
  res.status(200).json(result)
}

async function specializations(req, res) {
  const result = await doctorsService.getSpecializations(req.validated.query)
  res.status(200).json(result)
}

async function getById(req, res) {
  const doctor = await doctorsService.getDoctor(
    req.validated.params.id,
    req.validated.query,
    req.user.role,
  )

  res.status(200).json({ doctor })
}

async function createReview(req, res) {
  const review = await doctorsService.createReview(
    req.validated.params.id,
    req.user.id,
    req.body,
  )

  res.status(201).json({ review })
}

module.exports = { createReview, getById, list, specializations }
