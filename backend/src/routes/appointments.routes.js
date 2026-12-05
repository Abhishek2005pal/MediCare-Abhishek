const express = require('express')
const appointmentsController = require('../controllers/appointments.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const asyncHandler = require('../utils/asyncHandler')
const validate = require('../middleware/validate')
const {
  appointmentCreateSchema,
  appointmentListQuerySchema,
  appointmentRescheduleSchema,
  appointmentStatusSchema,
  doctorIdParamsSchema,
} = require('../utils/requestSchemas')

const router = express.Router()

router.get(
  '/',
  authenticate,
  authorize('PATIENT', 'DOCTOR', 'ADMIN'),
  validate(appointmentListQuerySchema, 'query'),
  asyncHandler(appointmentsController.list),
)
router.post(
  '/',
  authenticate,
  authorize('PATIENT', 'ADMIN'),
  validate(appointmentCreateSchema),
  asyncHandler(appointmentsController.create),
)
router.put(
  '/:id/cancel',
  authenticate,
  authorize('PATIENT', 'ADMIN'),
  validate(doctorIdParamsSchema, 'params'),
  asyncHandler(appointmentsController.cancel),
)
router.put(
  '/:id/reschedule',
  authenticate,
  authorize('PATIENT', 'ADMIN'),
  validate(doctorIdParamsSchema, 'params'),
  validate(appointmentRescheduleSchema),
  asyncHandler(appointmentsController.reschedule),
)
router.patch(
  '/:id/status',
  authenticate,
  authorize('DOCTOR', 'ADMIN'),
  validate(doctorIdParamsSchema, 'params'),
  validate(appointmentStatusSchema),
  asyncHandler(appointmentsController.updateStatus),
)

module.exports = router
