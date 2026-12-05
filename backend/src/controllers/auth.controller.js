const authService = require('../services/auth.service')
const profileService = require('../services/profile.service')

async function register(req, res) {
  const user = await authService.register(req.body)
  res.status(201).json({ user })
}

async function login(req, res) {
  const result = await authService.login(req.body)
  res.status(200).json(result)
}

async function me(req, res) {
  const user = await profileService.getMe(req.user.id)
  res.status(200).json({ user })
}

module.exports = { login, me, register }
