import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Input from '../components/Input'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import Select from '../components/Select'
import { Skeleton } from '../components/Spinner'

const PAGE_SIZE = 10

function readFilters(params) {
  return {
    minExperience: params.get('minExperience') || '',
    minRating: params.get('minRating') || '',
    minFee: params.get('minFee') || '',
    maxFee: params.get('maxFee') || '',
    availability: params.get('availability') || '',
  }
}

function normalizePage(value) {
  const page = Number(value)
  return Number.isSafeInteger(page) && page > 0 ? page : 1
}

function DoctorCard({ doctor, onViewProfile, onBook }) {
  const rating = Number(doctor.rating) || 0
  const filledStars = Math.max(0, Math.min(5, Math.round(rating)))
  const nextSlot = doctor.nextAvailableSlot
  const fee = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(doctor.fee)

  return (
    <article className="doctor-card">
      <div className="doctor-card-main">
        <div className="doctor-avatar" aria-hidden="true">
          {doctor.name?.trim()?.charAt(0)?.toUpperCase() || 'D'}
        </div>
        <div className="doctor-card-heading">
          <h2>{doctor.name}</h2>
          <span>{doctor.specialization}</span>
        </div>
        <div className="doctor-rating" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
          <span className="doctor-stars" aria-hidden="true">
            {'★'.repeat(filledStars)}{'☆'.repeat(5 - filledStars)}
          </span>
          <strong>{rating.toFixed(1)}</strong>
        </div>
      </div>

      <div className="doctor-card-facts">
        <div>
          <span className="doctor-fact-label">Experience</span>
          <strong>{doctor.experience} years</strong>
        </div>
        <div>
          <span className="doctor-fact-label">Consultation</span>
          <strong>{fee}</strong>
        </div>
      </div>

      <div className="doctor-next-slot">
        <span className="doctor-fact-label">Next available</span>
        <strong>
          {nextSlot
            ? `${nextSlot.date} · ${nextSlot.time}`
            : 'No upcoming slot available'}
        </strong>
      </div>

      <div className="doctor-card-actions">
        <Button variant="outline" onClick={() => onViewProfile(doctor.id)}>
          View Profile
        </Button>
        <Button onClick={() => onBook(doctor.id)}>Book Now</Button>
      </div>
    </article>
  )
}

function DoctorCardSkeleton() {
  return (
    <div className="doctor-card doctor-card-skeleton" aria-hidden="true">
      <div className="doctor-card-main">
        <span className="skeleton-circle" />
        <div className="doctor-skeleton-heading">
          <Skeleton rows={2} />
        </div>
      </div>
      <Skeleton rows={3} className="doctor-skeleton-facts" />
      <Skeleton rows={1} />
      <div className="doctor-skeleton-actions">
        <span />
        <span />
      </div>
    </div>
  )
}

export default function FindDoctorsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryString = searchParams.toString()
  const page = normalizePage(searchParams.get('page'))
  const [searchText, setSearchText] = useState(searchParams.get('search') || '')
  const [filters, setFilters] = useState(() => readFilters(searchParams))
  const [filterError, setFilterError] = useState('')
  const [doctorsResult, setDoctorsResult] = useState(null)
  const [loadingDoctors, setLoadingDoctors] = useState(true)
  const [doctorsError, setDoctorsError] = useState('')
  const [specializations, setSpecializations] = useState([])
  const [loadingSpecializations, setLoadingSpecializations] = useState(true)
  const [specializationsError, setSpecializationsError] = useState('')
  const [specializationRetry, setSpecializationRetry] = useState(0)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const currentParams = new URLSearchParams(queryString)
      const currentSearch = currentParams.get('search') || ''
      const nextSearch = searchText.trim()

      if (currentSearch === nextSearch) return
      if (nextSearch) currentParams.set('search', nextSearch)
      else currentParams.delete('search')
      currentParams.set('page', '1')
      setSearchParams(currentParams, { replace: true })
    }, 350)

    return () => window.clearTimeout(timer)
  }, [searchText, queryString, setSearchParams])

  useEffect(() => {
    setSearchText(searchParams.get('search') || '')
    setFilters(readFilters(searchParams))
  }, [searchParams])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams(queryString)
    params.set('page', String(page))
    params.set('limit', String(PAGE_SIZE))
    setLoadingDoctors(true)
    setDoctorsError('')

    api
      .get(`/doctors?${params.toString()}`, { signal: controller.signal })
      .then(({ data }) => setDoctorsResult(data))
      .catch((error) => {
        if (error.code === 'ERR_CANCELED') return
        setDoctorsError(
          error.response?.data?.message || 'Unable to load doctors right now.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDoctors(false)
      })

    return () => controller.abort()
  }, [queryString, page, retry])

  useEffect(() => {
    const controller = new AbortController()
    setLoadingSpecializations(true)
    setSpecializationsError('')

    api
      .get('/doctors/specializations', {
        params: { page: 1, limit: 50 },
        signal: controller.signal,
      })
      .then(({ data }) => setSpecializations(data.data))
      .catch((error) => {
        if (error.code === 'ERR_CANCELED') return
        setSpecializationsError(
          error.response?.data?.message ||
            'Unable to load specializations right now.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSpecializations(false)
      })

    return () => controller.abort()
  }, [specializationRetry])

  const activeSpecialization = searchParams.get('specialization') || ''
  const currentSort = searchParams.get('sort') || 'rating'

  function updateParams(updates) {
    const next = new URLSearchParams(searchParams)

    for (const [key, value] of Object.entries(updates)) {
      if (value === '' || value === null || value === undefined) {
        next.delete(key)
      } else {
        next.set(key, String(value))
      }
    }

    next.set('page', '1')
    setSearchParams(next, { replace: true })
  }

  function changePage(nextPage) {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next, { replace: true })
  }

  function applyFilters(event) {
    event.preventDefault()
    setFilterError('')

    const minFee = filters.minFee === '' ? undefined : Number(filters.minFee)
    const maxFee = filters.maxFee === '' ? undefined : Number(filters.maxFee)
    if (minFee !== undefined && maxFee !== undefined && minFee > maxFee) {
      setFilterError('Maximum fee must be at least the minimum fee.')
      return
    }

    updateParams(filters)
  }

  function clearFilters() {
    setFilters(readFilters(new URLSearchParams()))
    setSearchText('')
    setFilterError('')
    setSearchParams(new URLSearchParams({ page: '1' }), { replace: true })
  }

  const resultCount = useMemo(
    () => Number(doctorsResult?.total || 0),
    [doctorsResult],
  )

  return (
    <section className="find-doctors-page">
      <div className="doctors-page-heading">
        <div>
          <p className="eyebrow">Care starts with the right doctor</p>
          <h2>Find a doctor</h2>
          <p>Search specialists and compare availability, experience, and fees.</p>
        </div>
        {!loadingDoctors && !doctorsError && (
          <span className="doctors-result-count">
            {resultCount} {resultCount === 1 ? 'doctor' : 'doctors'}
          </span>
        )}
      </div>

      <SearchBar
        value={searchText}
        onChange={setSearchText}
        placeholder="Search by doctor, specialty, or symptom"
        label="Search doctors by name, specialization, or symptom"
      />

      <div className="specialization-section">
        <span className="filter-label">Specialization</span>
        <div className="specialization-chips" aria-label="Filter by specialization">
          <button
            type="button"
            className={`specialization-chip${!activeSpecialization ? ' specialization-chip-active' : ''}`}
            aria-pressed={!activeSpecialization}
            onClick={() => updateParams({ specialization: '' })}
          >
            All
          </button>
          {specializations.map((specialization) => (
            <button
              type="button"
              key={specialization}
              className={`specialization-chip${activeSpecialization === specialization ? ' specialization-chip-active' : ''}`}
              aria-pressed={activeSpecialization === specialization}
              onClick={() => updateParams({ specialization })}
            >
              {specialization}
            </button>
          ))}
          {loadingSpecializations && <span className="chip-loading">Loading specialties…</span>}
          {specializationsError && (
            <span className="chip-error" role="alert">
              {specializationsError}
              <button
                type="button"
                onClick={() => setSpecializationRetry((value) => value + 1)}
              >
                Retry
              </button>
            </span>
          )}
        </div>
      </div>

      <form className="doctor-filters" onSubmit={applyFilters}>
        <div className="doctor-filters-title">
          <strong>Filters</strong>
          <button type="button" className="text-button" onClick={clearFilters}>
            Clear all
          </button>
        </div>
        <div className="doctor-filter-fields">
          <Input
            label="Minimum experience"
            type="number"
            min="0"
            step="1"
            placeholder="Any"
            value={filters.minExperience}
            onChange={(event) =>
              setFilters((current) => ({ ...current, minExperience: event.target.value }))
            }
          />
          <Input
            label="Minimum rating"
            type="number"
            min="0"
            max="5"
            step="0.1"
            placeholder="Any"
            value={filters.minRating}
            onChange={(event) =>
              setFilters((current) => ({ ...current, minRating: event.target.value }))
            }
          />
          <Input
            label="Minimum fee (₹)"
            type="number"
            min="0"
            step="1"
            placeholder="Any"
            value={filters.minFee}
            onChange={(event) =>
              setFilters((current) => ({ ...current, minFee: event.target.value }))
            }
          />
          <Input
            label="Maximum fee (₹)"
            type="number"
            min="0"
            step="1"
            placeholder="Any"
            value={filters.maxFee}
            onChange={(event) =>
              setFilters((current) => ({ ...current, maxFee: event.target.value }))
            }
          />
          <Select
            label="Availability"
            value={filters.availability}
            onChange={(event) =>
              setFilters((current) => ({ ...current, availability: event.target.value }))
            }
          >
            <option value="">Any day</option>
            <option value="today">Today</option>
            <option value="tomorrow">Tomorrow</option>
          </Select>
          <Button type="submit" className="filter-apply-button">Apply filters</Button>
        </div>
        {filterError && <p className="filter-validation-error" role="alert">{filterError}</p>}
      </form>

      <div className="doctor-results-toolbar">
        <span>{loadingDoctors ? 'Searching doctors…' : `Showing ${doctorsResult?.data?.length || 0} of ${resultCount}`}</span>
        <Select
          label="Sort by"
          value={currentSort}
          onChange={(event) => updateParams({ sort: event.target.value })}
          className="doctor-sort-select"
        >
          <option value="rating">Top rated</option>
          <option value="fees">Fee: low to high</option>
          <option value="experience">Most experienced</option>
        </Select>
      </div>

      {doctorsError ? (
        <ErrorState
          title="Couldn't load doctors"
          message={doctorsError}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loadingDoctors ? (
        <div className="doctor-card-grid" aria-label="Loading doctors">
          {Array.from({ length: 6 }, (_, index) => <DoctorCardSkeleton key={index} />)}
        </div>
      ) : doctorsResult?.data?.length ? (
        <>
          <div className="doctor-card-grid">
            {doctorsResult.data.map((doctor) => (
              <DoctorCard
                key={doctor.id}
                doctor={doctor}
                onViewProfile={(id) => navigate(`/patient/doctors/${id}`)}
                onBook={(id) => navigate(`/patient/book/${id}`)}
              />
            ))}
          </div>
          {doctorsResult.totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={doctorsResult.totalPages}
              onPageChange={changePage}
              className="doctor-pagination"
            />
          )}
        </>
      ) : (
        <EmptyState
          title="No doctors found"
          description="Try a different search or adjust your filters."
        />
      )}
    </section>
  )
}
