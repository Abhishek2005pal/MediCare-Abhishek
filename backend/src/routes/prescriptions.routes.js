const express = require('express')
const prescriptionsController = require('../controllers/prescriptions.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const validate = require('../middleware/validate')
const asyncHandler = require('../utils/asyncHandler')
const {
  doctorIdParamsSchema,
  prescriptionCreateSchema,
  prescriptionListQuerySchema,
  prescriptionUpdateSchema,
} = require('../utils/requestSchemas')

const router = express.Router()

router.get(
  '/',
  authenticate,
  authorize('PATIENT', 'DOCTOR', 'ADMIN'),
  validate(prescriptionListQuerySchema, 'query'),
  asyncHandler(prescriptionsController.list),
)
router.post(
  '/',
  authenticate,
  authorize('DOCTOR'),
  validate(prescriptionCreateSchema),
  asyncHandler(prescriptionsController.create),
)
router.get(
  '/:id',
  authenticate,
  authorize('PATIENT', 'DOCTOR', 'ADMIN'),
  validate(doctorIdParamsSchema, 'params'),
  asyncHandler(prescriptionsController.getById),
)
router.put(
  '/:id',
  authenticate,
  authorize('DOCTOR'),
  validate(doctorIdParamsSchema, 'params'),
  validate(prescriptionUpdateSchema),
  asyncHandler(prescriptionsController.update),
)

module.exports = router
