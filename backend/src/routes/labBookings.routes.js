const express = require('express')
const labBookingsController = require('../controllers/labBookings.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const validate = require('../middleware/validate')
const asyncHandler = require('../utils/asyncHandler')
const {
  labBookingCreateSchema,
  labBookingListQuerySchema,
  labBookingOrderSchema,
  labBookingStatusSchema,
  resourceIdParamsSchema,
} = require('../utils/requestSchemas')

const router = express.Router()

router.post(
  '/order',
  authenticate,
  authorize('DOCTOR'),
  validate(labBookingOrderSchema),
  asyncHandler(labBookingsController.order),
)
router.post(
  '/',
  authenticate,
  authorize('PATIENT'),
  validate(labBookingCreateSchema),
  asyncHandler(labBookingsController.create),
)
router.get(
  '/',
  authenticate,
  authorize('PATIENT', 'DOCTOR', 'ADMIN'),
  validate(labBookingListQuerySchema, 'query'),
  asyncHandler(labBookingsController.list),
)
router.patch(
  '/:id/status',
  authenticate,
  authorize('ADMIN'),
  validate(resourceIdParamsSchema, 'params'),
  validate(labBookingStatusSchema),
  asyncHandler(labBookingsController.updateStatus),
)
router.get(
  '/:id/report',
  authenticate,
  authorize('PATIENT', 'DOCTOR', 'ADMIN'),
  validate(resourceIdParamsSchema, 'params'),
  asyncHandler(labBookingsController.report),
)

module.exports = router
