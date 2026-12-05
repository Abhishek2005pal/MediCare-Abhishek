import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Pagination from '../components/Pagination'
import { Skeleton } from '../components/Spinner'

function dateLabel(value) {
  if (!value) return null
  const date = typeof value === 'string' ? parseISO(value) : new Date(value)
  return isValid(date) ? format(date, 'MMM d, yyyy') : null
}

function ProfileSkeleton() {
  return (
    <div className="doctor-profile-skeleton">
      <div className="doctor-profile-header">
        <span className="skeleton-circle skeleton-circle-large" />
        <Skeleton rows={3} />
      </div>
      <Skeleton rows={5} />
      <Skeleton rows={3} />
    </div>
  )
}

function DoctorRating({ rating }) {
  const value = Number(rating) || 0
  const filled = Math.max(0, Math.min(5, Math.round(value)))

  return (
    <span className="profile-rating" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      <span className="doctor-stars" aria-hidden="true">
        {'★'.repeat(filled)}{'☆'.repeat(5 - filled)}
      </span>
      <strong>{value.toFixed(1)}</strong>
    </span>
  )
}

export default function DoctorProfilePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const pageValue = Number(searchParams.get('page') || 1)
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1
  const [doctor, setDoctor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    api
      .get(`/doctors/${id}`, {
        params: { page, limit: 10 },
        signal: controller.signal,
      })
      .then(({ data }) => setDoctor(data.doctor))
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message ||
            'Unable to load this doctor profile.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id, page, retry])

  function changeReviewPage(nextPage) {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next, { replace: true })
  }

  if (loading) {
    return (
      <section className="doctor-profile-page">
        <ProfileSkeleton />
      </section>
    )
  }

  if (error) {
    return (
      <section className="doctor-profile-page">
        <ErrorState
          title="Couldn't load doctor profile"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      </section>
    )
  }

  if (!doctor) return null

  const fee = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(doctor.fee)
  const timings = doctor.timings
  const reviews = doctor.reviews?.data || []

  return (
    <section className="doctor-profile-page">
      <button
        type="button"
        className="back-link"
        onClick={() => navigate('/patient/doctors')}
      >
        <span aria-hidden="true">←</span> Back to doctors
      </button>

      <article className="profile-hero">
        <div className="profile-avatar" aria-hidden="true">
          {doctor.name?.trim()?.charAt(0)?.toUpperCase() || 'D'}
        </div>
        <div className="profile-hero-copy">
          <p className="eyebrow">{doctor.specialization}</p>
          <h1>{doctor.name}</h1>
          <p className="profile-qualifications">
            {doctor.qualifications || 'Qualifications not listed'}
          </p>
          <div className="profile-hero-facts">
            <span>{doctor.experience} years experience</span>
            <DoctorRating rating={doctor.rating} />
          </div>
        </div>
        <div className="profile-hero-action">
          <span className="profile-fee-label">Consultation fee</span>
          <strong>{fee}</strong>
          <Button onClick={() => navigate(`/patient/book/${doctor.id}`)}>
            Book Appointment
          </Button>
        </div>
      </article>

      <div className="profile-content-grid">
        <article className="profile-panel">
          <h2>About</h2>
          <p className="profile-bio">
            {doctor.bio || 'This doctor has not added a bio yet.'}
          </p>
          <div className="profile-detail-row">
            <span>Qualifications</span>
            <strong>{doctor.qualifications || 'Not listed'}</strong>
          </div>
        </article>

        <article className="profile-panel">
          <h2>Consultation timings</h2>
          {timings ? (
            <dl className="timings-list">
              <div>
                <dt>Days</dt>
                <dd>{Array.isArray(timings.days) ? timings.days.join(', ') : 'Not listed'}</dd>
              </div>
              <div>
                <dt>Hours</dt>
                <dd>
                  {timings.start && timings.end
                    ? `${timings.start} – ${timings.end}`
                    : 'Not listed'}
                </dd>
              </div>
              {timings.slotMinutes && (
                <div>
                  <dt>Appointment length</dt>
                  <dd>{timings.slotMinutes} minutes</dd>
                </div>
              )}
              {timings.lunch && (
                <div>
                  <dt>Break</dt>
                  <dd>{timings.lunch[0]} – {timings.lunch[1]}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="profile-muted">Timings are not available.</p>
          )}
        </article>
      </div>

      <section className="profile-reviews">
        <div className="profile-reviews-heading">
          <div>
            <h2>Patient reviews</h2>
            <p>Feedback from patients after their visits.</p>
          </div>
          <DoctorRating rating={doctor.rating} />
        </div>

        {reviews.length ? (
          <div className="review-list">
            {reviews.map((review) => (
              <article className="review-card" key={review.id}>
                <div className="review-card-top">
                  <DoctorRating rating={review.rating} />
                  {dateLabel(review.createdAt) && (
                    <time>{dateLabel(review.createdAt)}</time>
                  )}
                </div>
                <p>{review.comment || 'No written comment.'}</p>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No reviews yet"
            description="Patient reviews will appear here after completed visits."
          />
        )}

        {doctor.reviews?.totalPages > 1 && (
          <Pagination
            page={doctor.reviews.page || page}
            totalPages={doctor.reviews.totalPages}
            onPageChange={changeReviewPage}
            className="review-pagination"
          />
        )}
      </section>
    </section>
  )
}
