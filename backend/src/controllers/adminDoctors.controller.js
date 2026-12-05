const doctorsService = require('../services/doctors.service')

async function create(req, res) {
  const doctor = await doctorsService.createDoctor(req.body)
  res.status(201).json({ doctor })
}

async function update(req, res) {
  const doctor = await doctorsService.updateDoctor(
    req.validated.params.id,
    req.body,
  )

  res.status(200).json({ doctor })
}

async function updateStatus(req, res) {
  const doctor = await doctorsService.updateDoctorStatus(
    req.validated.params.id,
    req.body.isActive,
  )

  res.status(200).json({ doctor })
}

module.exports = { create, update, updateStatus }
