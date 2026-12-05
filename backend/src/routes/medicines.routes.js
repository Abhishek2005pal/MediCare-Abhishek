const express = require('express')
const medicinesController = require('../controllers/medicines.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const validate = require('../middleware/validate')
const asyncHandler = require('../utils/asyncHandler')
const {
  medicineCreateSchema,
  medicineListQuerySchema,
  medicineLowStockQuerySchema,
  medicineSearchQuerySchema,
  medicineUpdateSchema,
  resourceIdParamsSchema,
} = require('../utils/requestSchemas')

const router = express.Router()

router.get(
  '/',
  authenticate,
  authorize('PATIENT', 'PHARMACIST', 'ADMIN'),
  validate(medicineListQuerySchema, 'query'),
  asyncHandler(medicinesController.list),
)
router.get(
  '/low-stock',
  authenticate,
  authorize('PHARMACIST', 'ADMIN'),
  validate(medicineLowStockQuerySchema, 'query'),
  asyncHandler(medicinesController.lowStock),
)
router.get(
  '/search',
  authenticate,
  authorize('DOCTOR'),
  validate(medicineSearchQuerySchema, 'query'),
  asyncHandler(medicinesController.search),
)
router.post(
  '/',
  authenticate,
  authorize('PHARMACIST', 'ADMIN'),
  validate(medicineCreateSchema),
  asyncHandler(medicinesController.create),
)
router.put(
  '/:id',
  authenticate,
  authorize('PHARMACIST', 'ADMIN'),
  validate(resourceIdParamsSchema, 'params'),
  validate(medicineUpdateSchema),
  asyncHandler(medicinesController.update),
)
router.delete(
  '/:id',
  authenticate,
  authorize('PHARMACIST', 'ADMIN'),
  validate(resourceIdParamsSchema, 'params'),
  asyncHandler(medicinesController.remove),
)

module.exports = router
