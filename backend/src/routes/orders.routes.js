const express = require('express')
const ordersController = require('../controllers/orders.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const validate = require('../middleware/validate')
const asyncHandler = require('../utils/asyncHandler')
const {
  orderCreateSchema,
  orderListQuerySchema,
  orderStatusSchema,
  resourceIdParamsSchema,
} = require('../utils/requestSchemas')

const router = express.Router()

router.get(
  '/',
  authenticate,
  authorize('PATIENT', 'PHARMACIST', 'ADMIN'),
  validate(orderListQuerySchema, 'query'),
  asyncHandler(ordersController.list),
)
router.post(
  '/',
  authenticate,
  authorize('PATIENT'),
  validate(orderCreateSchema),
  asyncHandler(ordersController.create),
)
router.get(
  '/:id',
  authenticate,
  authorize('PATIENT', 'PHARMACIST', 'ADMIN'),
  validate(resourceIdParamsSchema, 'params'),
  asyncHandler(ordersController.getById),
)
router.patch(
  '/:id/status',
  authenticate,
  authorize('PHARMACIST', 'ADMIN'),
  validate(resourceIdParamsSchema, 'params'),
  validate(orderStatusSchema),
  asyncHandler(ordersController.updateStatus),
)

module.exports = router
