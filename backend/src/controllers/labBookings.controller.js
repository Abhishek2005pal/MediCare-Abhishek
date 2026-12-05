const labBookingsService = require('../services/labBookings.service')

async function create(req, res) {
  const booking = await labBookingsService.createPatientLabBooking(
    req.user.id,
    req.body,
  )

  res.status(201).json({ booking })
}

async function list(req, res) {
  const result = await labBookingsService.listLabBookings(
    req.validated.query,
    req.user,
  )

  res.status(200).json(result)
}

async function order(req, res) {
  const booking = await labBookingsService.orderLabBooking(
    req.user.id,
    req.body,
  )

  res.status(201).json({ booking })
}

async function updateStatus(req, res) {
  const booking = await labBookingsService.updateLabBookingStatus(
    req.validated.params.id,
    req.user.id,
    req.body.status,
  )

  res.status(200).json({ booking })
}

async function report(req, res) {
  const booking = await labBookingsService.getLabReport(
    req.validated.params.id,
    req.user,
  )
  const pdf = labBookingsService.createLabReportPdf(booking)

  res
    .status(200)
    .type('application/pdf')
    .set('Content-Disposition', `inline; filename="lab-report-${booking.id}.pdf"`)
    .send(pdf)
}

module.exports = { create, list, order, report, updateStatus }
