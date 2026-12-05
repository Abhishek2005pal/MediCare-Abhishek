const express = require('express')
const authController = require('../controllers/auth.controller')
const authenticate = require('../middleware/authenticate')
const asyncHandler = require('../utils/asyncHandler')
const validate = require('../middleware/validate')
const { loginSchema, registerSchema } = require('../utils/requestSchemas')

const router = express.Router()

router.post('/register', validate(registerSchema), asyncHandler(authController.register))
router.post('/login', validate(loginSchema), asyncHandler(authController.login))
router.get('/me', authenticate, asyncHandler(authController.me))

module.exports = router
