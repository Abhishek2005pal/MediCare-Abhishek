import { useEffect, useState } from 'react'
import api from '../api/axios'
import Input from './Input'

export default function MedicineAutocomplete({
  value,
  onChange,
  error,
  label = 'Medicine',
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [open, setOpen] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const search = query.trim()

    if (search.length < 2 || value) {
      setResults([])
      setLoading(false)
      setSearchError('')
      return undefined
    }

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setLoading(true)
      setSearchError('')

      api
        .get('/medicines/search', {
          params: { q: search, page: 1, limit: 10 },
          signal: controller.signal,
        })
        .then(({ data }) => setResults(data.data))
        .catch((requestError) => {
          if (requestError.code === 'ERR_CANCELED') return
          setSearchError(
            requestError.response?.data?.message ||
              'Unable to search medicines.',
          )
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 300)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, value, retry])

  if (value) {
    return (
      <div className="medicine-selected">
        <div>
          <span>{label}</span>
          <strong>{value.name}</strong>
          {value.category && <small>{value.category}</small>}
        </div>
        <button
          type="button"
          className="medicine-change-button"
          onClick={() => onChange(null)}
        >
          Change
        </button>
        {error && <small className="field-error">{error}</small>}
      </div>
    )
  }

  return (
    <div className="medicine-autocomplete">
      <Input
        label={label}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        placeholder="Search medicines"
        autoComplete="off"
        error={error}
      />
      {open && query.trim() && (
        <div className="medicine-autocomplete-results" role="listbox">
          {loading && <div className="medicine-search-message">Searching…</div>}
          {searchError && (
            <div className="medicine-search-error" role="alert">
              <span>{searchError}</span>
              <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setRetry((current) => current + 1)}>
                Retry
              </button>
            </div>
          )}
          {!loading && !searchError && results.length === 0 && (
            <div className="medicine-search-message">
              {query.trim().length < 2
                ? 'Enter at least 2 characters.'
                : 'No medicines found.'}
            </div>
          )}
          {!loading && results.map((medicine) => (
            <button
              type="button"
              role="option"
              aria-selected="false"
              key={medicine.id}
              className="medicine-search-option"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onChange(medicine)
                setQuery('')
                setResults([])
                setOpen(false)
              }}
            >
              <span>
                <strong>{medicine.name}</strong>
                <small>{medicine.category}</small>
              </span>
              <span className="medicine-option-stock">
                {medicine.stock > 0 ? `${medicine.stock} in stock` : 'Out of stock'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
