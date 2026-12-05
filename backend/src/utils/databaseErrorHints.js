const errorHints = {
  ETIMEDOUT: 'the host or port is unreachable or blocked by the network',
  ECONNRESET: 'the connection was reset by the host or network',
  ECONNREFUSED: 'MySQL is not running or the configured port is refusing connections',
  ER_ACCESS_DENIED_ERROR: 'the configured database user or password is incorrect',
  ER_BAD_DB_ERROR: 'DB_NAME is incorrect or the database does not exist',
  ER_NOT_SUPPORTED_AUTH_MODE: 'the MySQL authentication mode is not supported by this mysql2 client',
  ER_NO_SUCH_TABLE: 'the database schema is not initialized; run db:setup or import the SQL dump',
  ER_PARSE_ERROR: 'a SQL syntax error occurred; inspect the failed statement',
  ER_SYNTAX_ERROR: 'a SQL syntax error occurred; inspect the failed statement',
}

function getDatabaseErrorHint(code) {
  return errorHints[code] || 'check the configured database host, port, user, database, and provider access'
}

module.exports = { getDatabaseErrorHint }
