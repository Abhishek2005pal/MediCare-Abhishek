const adminService = require('../services/admin.service')
const appointmentsService = require('../services/appointments.service')
const prescriptionsService = require('../services/prescriptions.service')
const ordersService = require('../services/orders.service')

async function listPatients(req, res) {
  const result = await adminService.listPatients(
    req.validated.query,
    req.user.id,
  )
  res.status(200).json(result)
}

async function updatePatientStatus(req, res) {
  const patient = await adminService.updatePatientStatus(
    req.validated.params.id,
    req.body.isActive,
  )
  res.status(200).json({ patient })
}

async function listAppointments(req, res) {
  const result = await appointmentsService.listAppointments(
    req.validated.query,
    req.user,
  )
  res.status(200).json(result)
}

async function listPrescriptions(req, res) {
  const result = await prescriptionsService.listPrescriptions(
    req.validated.query,
    req.user,
  )
  res.status(200).json(result)
}

async function listOrders(req, res) {
  const result = await ordersService.listOrders(req.validated.query, req.user)
  res.status(200).json(result)
}

async function exportCsv(req, res) {
  const { type } = req.validated.params
  const csv = await adminService.exportCsv(type, req.user.id)
  res
    .status(200)
    .type('text/csv')
    .set('Content-Disposition', `attachment; filename="medicare-${type}.csv"`)
    .send(csv)
}

module.exports = {
  exportCsv,
  listAppointments,
  listOrders,
  listPatients,
  listPrescriptions,
  updatePatientStatus,
}
