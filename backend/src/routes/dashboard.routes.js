const express = require('express')
const dashboardController = require('../controllers/dashboard.controller')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const asyncHandler = require('../utils/asyncHandler')

const router = express.Router()

router.get(
  '/patient',
  authenticate,
  authorize('PATIENT'),
  asyncHandler(dashboardController.patient),
)

router.get(
  '/doctor',
  authenticate,
  authorize('DOCTOR'),
  asyncHandler(dashboardController.doctor),
)

router.get(
  '/pharmacist',
  authenticate,
  authorize('PHARMACIST'),
  asyncHandler(dashboardController.pharmacist),
)

router.get(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  asyncHandler(dashboardController.admin),
)

module.exports = router
