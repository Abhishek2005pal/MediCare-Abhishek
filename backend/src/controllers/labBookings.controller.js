const labBookingsService = require('../services/labBookings.service')

async function order(req, res) {
  const booking = await labBookingsService.orderLabBooking(
    req.user.id,
    req.body,
  )

  res.status(201).json({ booking })
}

module.exports = { order }
