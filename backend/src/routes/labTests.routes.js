const express = require('express')
const labTestsController = require('../controllers/labTests.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const validate = require('../middleware/validate')
const asyncHandler = require('../utils/asyncHandler')
const {
  labTestCreateSchema,
  labTestListQuerySchema,
  labTestUpdateSchema,
  resourceIdParamsSchema,
} = require('../utils/requestSchemas')

const router = express.Router()

router.get(
  '/',
  authenticate,
  authorize('PATIENT', 'DOCTOR', 'ADMIN'),
  validate(labTestListQuerySchema, 'query'),
  asyncHandler(labTestsController.list),
)
router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validate(labTestCreateSchema),
  asyncHandler(labTestsController.create),
)
router.put(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validate(resourceIdParamsSchema, 'params'),
  validate(labTestUpdateSchema),
  asyncHandler(labTestsController.update),
)
router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validate(resourceIdParamsSchema, 'params'),
  asyncHandler(labTestsController.remove),
)

module.exports = router
