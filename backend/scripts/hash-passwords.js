const bcrypt = require('bcrypt')

const COST_FACTOR = 10

async function main() {
  const entries = process.argv.slice(2).map((argument) => {
    const separator = argument.indexOf('=')

    if (separator <= 0 || separator === argument.length - 1) {
      throw new Error('Use label=password arguments, for example admin@medicare.in=admin123.')
    }

    return {
      label: argument.slice(0, separator),
      password: argument.slice(separator + 1),
    }
  })

  if (entries.length === 0) {
    throw new Error('Provide one or more label=password arguments to hash.')
  }

  const labels = entries.map(({ label }) => label)

  if (new Set(labels).size !== labels.length) {
    throw new Error('Each password label must be unique.')
  }

  const hashes = await Promise.all(
    entries.map(async ({ label, password }) => [
      label,
      await bcrypt.hash(password, COST_FACTOR),
    ]),
  )

  console.log(JSON.stringify(Object.fromEntries(hashes), null, 2))
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
