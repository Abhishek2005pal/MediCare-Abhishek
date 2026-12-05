const express = require('express')
const doctorsController = require('../controllers/doctors.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const asyncHandler = require('../utils/asyncHandler')
const validate = require('../middleware/validate')
const {
  doctorAvailabilityQuerySchema,
  doctorDetailQuerySchema,
  doctorIdParamsSchema,
  doctorListQuerySchema,
  doctorSlotsQuerySchema,
  reviewSchema,
} = require('../utils/requestSchemas')
const appointmentsController = require('../controllers/appointments.controller')

const router = express.Router()
const canReadDoctors = authorize('PATIENT', 'ADMIN')

router.get(
  '/',
  authenticate,
  canReadDoctors,
  validate(doctorListQuerySchema, 'query'),
  asyncHandler(doctorsController.list),
)
router.get(
  '/specializations',
  authenticate,
  canReadDoctors,
  validate(doctorDetailQuerySchema, 'query'),
  asyncHandler(doctorsController.specializations),
)
router.get(
  '/:id/slots',
  authenticate,
  canReadDoctors,
  validate(doctorIdParamsSchema, 'params'),
  validate(doctorSlotsQuerySchema, 'query'),
  asyncHandler(appointmentsController.getSlots),
)
router.get(
  '/:id/availability',
  authenticate,
  canReadDoctors,
  validate(doctorIdParamsSchema, 'params'),
  validate(doctorAvailabilityQuerySchema, 'query'),
  asyncHandler(appointmentsController.getAvailability),
)
router.get(
  '/:id',
  authenticate,
  canReadDoctors,
  validate(doctorIdParamsSchema, 'params'),
  validate(doctorDetailQuerySchema, 'query'),
  asyncHandler(doctorsController.getById),
)
router.post(
  '/:id/reviews',
  authenticate,
  authorize('PATIENT'),
  validate(doctorIdParamsSchema, 'params'),
  validate(reviewSchema),
  asyncHandler(doctorsController.createReview),
)

module.exports = router
