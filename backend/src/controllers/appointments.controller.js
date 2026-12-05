const appointmentsService = require('../services/appointments.service')

async function getSlots(req, res) {
  const result = await appointmentsService.getDoctorSlots(
    req.validated.params.id,
    req.validated.query.date,
  )

  res.status(200).json(result)
}

async function getAvailability(req, res) {
  const result = await appointmentsService.getDoctorAvailability(
    req.validated.params.id,
    req.validated.query.month,
  )

  res.status(200).json(result)
}

async function create(req, res) {
  const appointment = await appointmentsService.createAppointment(
    req.user,
    req.body,
  )

  res.status(201).json({ appointment })
}

async function list(req, res) {
  const result = await appointmentsService.listAppointments(
    req.validated.query,
    req.user,
  )

  res.status(200).json(result)
}

async function cancel(req, res) {
  const appointment = await appointmentsService.cancelAppointment(
    req.validated.params.id,
    req.user,
  )

  res.status(200).json({ appointment })
}

async function reschedule(req, res) {
  const appointment = await appointmentsService.rescheduleAppointment(
    req.validated.params.id,
    req.user,
    req.body,
  )

  res.status(200).json({ appointment })
}

async function updateStatus(req, res) {
  const appointment = await appointmentsService.updateAppointmentStatus(
    req.validated.params.id,
    req.user,
    req.body.status,
  )

  res.status(200).json({ appointment })
}

async function todayQueue(req, res) {
  const result = await appointmentsService.getTodayQueue(
    req.validated.query,
    req.user,
  )

  res.status(200).json(result)
}

module.exports = {
  cancel,
  create,
  getAvailability,
  getSlots,
  list,
  reschedule,
  todayQueue,
  updateStatus,
}
