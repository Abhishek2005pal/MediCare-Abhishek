const express = require('express')
const appointmentsController = require('../controllers/appointments.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const asyncHandler = require('../utils/asyncHandler')
const validate = require('../middleware/validate')
const { appointmentQueueQuerySchema } = require('../utils/requestSchemas')

const router = express.Router()

router.get(
  '/queue/today',
  authenticate,
  authorize('DOCTOR', 'ADMIN'),
  validate(appointmentQueueQuerySchema, 'query'),
  asyncHandler(appointmentsController.todayQueue),
)

module.exports = router
