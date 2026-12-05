const cors = require('cors')
const express = require('express')
const helmet = require('helmet')
const morgan = require('morgan')
const errorHandler = require('./middleware/errorHandler')
const notFound = require('./middleware/notFound')
const apiRoutes = require('./routes')

const app = express()
const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '')

app.use(helmet())
app.use(cors({ origin: clientUrl }))
app.use(morgan('dev'))
app.use(express.json())
app.use('/api', apiRoutes)
app.use(notFound)
app.use(errorHandler)

module.exports = app
