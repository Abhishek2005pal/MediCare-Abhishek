const AppError = require('../utils/AppError')

const REQUEST_SOURCES = ['body', 'params', 'query']

function validate(schema, source = 'body') {
  if (!schema || typeof schema.safeParse !== 'function') {
    throw new TypeError('validate requires a Zod schema.')
  }

  if (!REQUEST_SOURCES.includes(source)) {
    throw new TypeError('Validation source must be body, params, or query.')
  }

  return (req, res, next) => {
    const result = schema.safeParse(req[source])

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : 'request',
        message: issue.message,
      }))

      return next(new AppError(400, 'Validation failed.', errors))
    }

    req.validated = Object.assign({}, req.validated, {
      [source]: result.data,
    })

    if (source === 'body') {
      req.body = result.data
    } else if (source === 'params') {
      req.params = result.data
    }

    return next()
  }
}

module.exports = validate
