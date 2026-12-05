const ordersService = require('../services/orders.service')

async function create(req, res) {
  const order = await ordersService.createOrder(req.user.id, req.body)
  res.status(201).json({ order })
}

async function list(req, res) {
  const result = await ordersService.listOrders(req.validated.query, req.user)
  res.status(200).json(result)
}

async function getById(req, res) {
  const order = await ordersService.getOrder(
    req.validated.params.id,
    req.user,
  )
  res.status(200).json({ order })
}

async function updateStatus(req, res) {
  const order = await ordersService.updateOrderStatus(
    req.validated.params.id,
    req.body.status,
  )
  res.status(200).json({ order })
}

module.exports = {
  create,
  getById,
  list,
  updateStatus,
}
