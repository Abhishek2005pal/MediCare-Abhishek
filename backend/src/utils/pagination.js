const DEFAULT_PAGE = 1
const DEFAULT_LIMIT = 10
const MAX_LIMIT = 50

function positiveInteger(value, fallback) {
  if (value === undefined || value === null || value === '') {
    return fallback
  }

  const number = Number(value)
  return Number.isSafeInteger(number) && number > 0 ? number : fallback
}

function getPaginationParams(query = {}) {
  const page = positiveInteger(query.page, DEFAULT_PAGE)
  const limit = Math.min(positiveInteger(query.limit, DEFAULT_LIMIT), MAX_LIMIT)

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  }
}

function paginate(data, total, page = DEFAULT_PAGE, limit = DEFAULT_LIMIT) {
  const params = getPaginationParams({ page, limit })
  const itemCount = Number.isFinite(Number(total)) ? Math.max(0, Number(total)) : 0

  return {
    data,
    page: params.page,
    limit: params.limit,
    total: itemCount,
    totalPages: Math.ceil(itemCount / params.limit),
  }
}

module.exports = { getPaginationParams, paginate }
