const profileService = require('../services/profile.service')

async function update(req, res) {
  const user = await profileService.updateProfile(req.user.id, req.body)
  res.status(200).json({ user })
}

async function updatePassword(req, res) {
  const result = await profileService.updatePassword(
    req.user.id,
    req.body.currentPassword,
    req.body.newPassword,
  )

  res.status(200).json(result)
}

module.exports = { update, updatePassword }
