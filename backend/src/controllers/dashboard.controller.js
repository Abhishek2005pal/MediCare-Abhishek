const dashboardService = require('../services/dashboard.service')

async function patient(req, res) {
  const dashboard = await dashboardService.getPatientDashboard(req.user.id)
  res.status(200).json({ dashboard })
}

async function doctor(req, res) {
  const dashboard = await dashboardService.getDoctorDashboard(req.user.id)
  res.status(200).json({ dashboard })
}

async function pharmacist(req, res) {
  const dashboard = await dashboardService.getPharmacistDashboard(req.user.id)
  res.status(200).json({ dashboard })
}

async function admin(req, res) {
  const dashboard = await dashboardService.getAdminDashboard(req.user.id)
  res.status(200).json({ dashboard })
}

module.exports = { patient, doctor, pharmacist, admin }
