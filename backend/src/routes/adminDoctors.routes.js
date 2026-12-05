const express = require('express')
const adminDoctorsController = require('../controllers/adminDoctors.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const asyncHandler = require('../utils/asyncHandler')
const validate = require('../middleware/validate')
const {
  doctorCreateSchema,
  doctorIdParamsSchema,
  doctorStatusSchema,
  doctorUpdateSchema,
} = require('../utils/requestSchemas')

const router = express.Router()

router.use(authenticate, authorize('ADMIN'))
router.post('/', validate(doctorCreateSchema), asyncHandler(adminDoctorsController.create))
router.put(
  '/:id',
  validate(doctorIdParamsSchema, 'params'),
  validate(doctorUpdateSchema),
  asyncHandler(adminDoctorsController.update),
)
router.patch(
  '/:id/status',
  validate(doctorIdParamsSchema, 'params'),
  validate(doctorStatusSchema),
  asyncHandler(adminDoctorsController.updateStatus),
)

module.exports = router
