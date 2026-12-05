const express = require('express')
const adminController = require('../controllers/admin.controller')
const adminService = require('../services/admin.service')
const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const validate = require('../middleware/validate')
const asyncHandler = require('../utils/asyncHandler')
const {
  adminExportParamsSchema,
  adminListQuerySchema,
  appointmentListQuerySchema,
  doctorIdParamsSchema,
  doctorStatusSchema,
  orderListQuerySchema,
  prescriptionListQuerySchema,
} = require('../utils/requestSchemas')

const router = express.Router()

router.use(authenticate, authorize('ADMIN'))

router.get(
  '/patients',
  validate(adminListQuerySchema, 'query'),
  asyncHandler(adminController.listPatients),
)
router.patch(
  '/patients/:id/status',
  validate(doctorIdParamsSchema, 'params'),
  validate(doctorStatusSchema),
  asyncHandler(adminController.updatePatientStatus),
)
router.get(
  '/doctors',
  validate(adminListQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const result = await adminService.listDoctors(
      req.validated.query,
      req.user.id,
    )
    res.status(200).json(result)
  }),
)
router.get(
  '/appointments',
  validate(appointmentListQuerySchema, 'query'),
  asyncHandler(adminController.listAppointments),
)
router.get(
  '/prescriptions',
  validate(prescriptionListQuerySchema, 'query'),
  asyncHandler(adminController.listPrescriptions),
)
router.get(
  '/orders',
  validate(orderListQuerySchema, 'query'),
  asyncHandler(adminController.listOrders),
)
router.get(
  '/export/:type',
  validate(adminExportParamsSchema, 'params'),
  asyncHandler(adminController.exportCsv),
)

module.exports = router
