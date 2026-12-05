const express = require('express')
const profileController = require('../controllers/profile.controller')
const authenticate = require('../middleware/authenticate')
const asyncHandler = require('../utils/asyncHandler')
const validate = require('../middleware/validate')
const {
  passwordUpdateSchema,
  profileSchema,
} = require('../utils/requestSchemas')

const router = express.Router()

router.use(authenticate)
router.put('/', validate(profileSchema), asyncHandler(profileController.update))
router.put(
  '/password',
  validate(passwordUpdateSchema),
  asyncHandler(profileController.updatePassword),
)

module.exports = router
