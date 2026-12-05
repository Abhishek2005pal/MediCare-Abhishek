const express = require('express')
const labBookingsController = require('../controllers/labBookings.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const validate = require('../middleware/validate')
const asyncHandler = require('../utils/asyncHandler')
const { labBookingOrderSchema } = require('../utils/requestSchemas')

const router = express.Router()

router.post(
  '/order',
  authenticate,
  authorize('DOCTOR'),
  validate(labBookingOrderSchema),
  asyncHandler(labBookingsController.order),
)

module.exports = router
