import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isValid,
  parseISO,
  startOfMonth,
  subMonths,
} from 'date-fns'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import { Skeleton, Spinner } from '../components/Spinner'
import useToast from '../hooks/useToast'

const STEPS = [
  'Doctor',
  'Date',
  'Time',
  'Reason',
  'Confirm',
]
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function DoctorSummarySkeleton() {
  return (
    <div className="booking-doctor-summary booking-skeleton">
      <span className="skeleton-circle" />
      <Skeleton rows={3} />
    </div>
  )
}

function CalendarSkeleton() {
  return (
    <div className="booking-calendar-skeleton" aria-label="Loading availability">
      {Array.from({ length: 35 }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}

function formatFee(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

function monthDays(availability) {
  if (!availability?.days?.length) return []

  const firstDate = parseISO(availability.days[0].date)
  const lastDate = parseISO(availability.days[availability.days.length - 1].date)
  if (!isValid(firstDate) || !isValid(lastDate)) return []

  const days = eachDayOfInterval({ start: firstDate, end: lastDate })
  const offset = (getDay(firstDate) + 6) % 7
  return [...Array(offset).fill(null), ...days]
}

export default function BookingPage() {
  const { doctorId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [step, setStep] = useState(1)
  const [doctor, setDoctor] = useState(null)
  const [doctorLoading, setDoctorLoading] = useState(true)
  const [doctorError, setDoctorError] = useState('')
  const [doctorRetry, setDoctorRetry] = useState(0)
  const [monthDate, setMonthDate] = useState(() => startOfMonth(new Date()))
  const [availability, setAvailability] = useState(null)
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [availabilityError, setAvailabilityError] = useState('')
  const [availabilityRetry, setAvailabilityRetry] = useState(0)
  const [selectedDate, setSelectedDate] = useState('')
  const [slots, setSlots] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slotsError, setSlotsError] = useState('')
  const [slotsRetry, setSlotsRetry] = useState(0)
  const [selectedTime, setSelectedTime] = useState('')
  const [booking, setBooking] = useState(false)
  const [appointment, setAppointment] = useState(null)
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: { reason: '' },
  })

  const reason = watch('reason')
  const monthKey = format(monthDate, 'yyyy-MM')

  useEffect(() => {
    const controller = new AbortController()
    setDoctorLoading(true)
    setDoctorError('')

    api
      .get(`/doctors/${doctorId}`, {
        params: { page: 1, limit: 10 },
        signal: controller.signal,
      })
      .then(({ data }) => setDoctor(data.doctor))
      .catch((error) => {
        if (error.code === 'ERR_CANCELED') return
        setDoctorError(
          error.response?.data?.message || 'Unable to load this doctor.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setDoctorLoading(false)
      })

    return () => controller.abort()
  }, [doctorId, doctorRetry])

  useEffect(() => {
    if (step !== 2) return undefined

    const controller = new AbortController()
    setAvailabilityLoading(true)
    setAvailabilityError('')

    api
      .get(`/doctors/${doctorId}/availability`, {
        params: { month: monthKey },
        signal: controller.signal,
      })
      .then(({ data }) => setAvailability(data))
      .catch((error) => {
        if (error.code === 'ERR_CANCELED') return
        setAvailabilityError(
          error.response?.data?.message || 'Unable to load this month.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setAvailabilityLoading(false)
      })

    return () => controller.abort()
  }, [doctorId, monthKey, step, availabilityRetry])

  useEffect(() => {
    if (step !== 3 || !selectedDate) return undefined

    const controller = new AbortController()
    setSlotsLoading(true)
    setSlotsError('')

    api
      .get(`/doctors/${doctorId}/slots`, {
        params: { date: selectedDate },
        signal: controller.signal,
      })
      .then(({ data }) => setSlots(data.slots))
      .catch((error) => {
        if (error.code === 'ERR_CANCELED') return
        setSlotsError(
          error.response?.data?.message || 'Unable to load available times.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotsLoading(false)
      })

    return () => controller.abort()
  }, [doctorId, selectedDate, step, slotsRetry])

  const calendarDays = useMemo(() => monthDays(availability), [availability])
  const availabilityByDate = useMemo(
    () => new Map((availability?.days || []).map((day) => [day.date, day.status])),
    [availability],
  )

  function chooseDate(date, status) {
    if (status !== 'available') return
    setSelectedDate(date)
    setSelectedTime('')
    setSlots([])
    setStep(3)
  }

  function goToReason() {
    setStep(4)
  }

  async function submitBooking(values) {
    if (!selectedDate || !selectedTime) {
      toast({ type: 'error', message: 'Choose an available appointment time.' })
      setStep(3)
      return
    }

    setBooking(true)

    try {
      const { data } = await api.post('/appointments', {
        doctorId: Number(doctorId),
        date: selectedDate,
        slotTime: selectedTime,
        reason: values.reason.trim(),
      })
      setAppointment(data.appointment)
    } catch (error) {
      const message = error.response?.data?.message || 'Unable to book this appointment.'

      if (error.response?.status === 409) {
        toast({ type: 'error', message: 'Slot booked, please pick another' })
        setSelectedTime('')
        setSlots([])
        setStep(3)
        setSlotsRetry((value) => value + 1)
      } else {
        toast({ type: 'error', message })
      }
    } finally {
      setBooking(false)
    }
  }

  if (appointment) {
    return (
      <section className="booking-page">
        <div className="booking-confirmation">
          <div className="booking-success-mark" aria-hidden="true">✓</div>
          <p className="eyebrow">Appointment confirmed</p>
          <h1>Your visit is booked</h1>
          <p>
            Your appointment with {doctor?.name || 'the doctor'} has been confirmed.
          </p>
          <div className="booking-appointment-id">
            <span>Appointment ID</span>
            <strong>{appointment.id}</strong>
          </div>
          <div className="booking-confirmation-actions">
            <Button onClick={() => navigate('/patient/appointments')}>
              View My Appointments
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate('/patient/dashboard')}
            >
              Back to Dashboard
            </Button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="booking-page">
      <div className="booking-page-heading">
        <div>
          <p className="eyebrow">Patient workspace</p>
          <h1>Book an appointment</h1>
          <p>Choose a date and time that works for you.</p>
        </div>
      </div>

      <nav className="booking-stepper" aria-label="Booking steps">
        {STEPS.map((label, index) => {
          const number = index + 1
          const isComplete = step > number
          const isCurrent = step === number

          return (
            <div
              className={`booking-step${isCurrent ? ' booking-step-current' : ''}${isComplete ? ' booking-step-complete' : ''}`}
              key={label}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="booking-step-number">
                {isComplete ? '✓' : number}
              </span>
              <span>{label}</span>
            </div>
          )
        })}
      </nav>

      <form className="booking-panel" onSubmit={handleSubmit(submitBooking)} noValidate>
        {step === 1 && (
          <section className="booking-step-panel">
            <div className="booking-panel-heading">
              <span className="booking-step-kicker">Step 1 of 5</span>
              <h2>Confirm your doctor</h2>
              <p>Review the consultation details before choosing a date.</p>
            </div>
            {doctorLoading ? (
              <DoctorSummarySkeleton />
            ) : doctorError ? (
              <ErrorState
                title="Couldn't load doctor details"
                message={doctorError}
                onRetry={() => setDoctorRetry((value) => value + 1)}
              />
            ) : doctor ? (
              <article className="booking-doctor-summary">
                <div className="booking-doctor-avatar" aria-hidden="true">
                  {doctor.name?.trim()?.charAt(0)?.toUpperCase() || 'D'}
                </div>
                <div className="booking-doctor-copy">
                  <p>{doctor.specialization}</p>
                  <h3>{doctor.name}</h3>
                  <span>{doctor.qualifications}</span>
                </div>
                <div className="booking-doctor-fee">
                  <span>Consultation fee</span>
                  <strong>{formatFee(doctor.fee)}</strong>
                </div>
              </article>
            ) : null}
            <div className="booking-step-actions">
              <Button
                type="button"
                onClick={() => {
                  setMonthDate(startOfMonth(new Date()))
                  setStep(2)
                }}
                disabled={doctorLoading || Boolean(doctorError) || !doctor}
              >
                Choose date
              </Button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="booking-step-panel">
            <div className="booking-panel-heading">
              <span className="booking-step-kicker">Step 2 of 5</span>
              <h2>Choose a date</h2>
              <p>Available days are based on the doctor&apos;s live schedule.</p>
            </div>
            {availabilityError ? (
              <ErrorState
                title="Couldn't load availability"
                message={availabilityError}
                onRetry={() => setAvailabilityRetry((value) => value + 1)}
              />
            ) : availabilityLoading ? (
              <CalendarSkeleton />
            ) : (
              <div className="booking-calendar">
                <div className="booking-calendar-header">
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Previous month"
                    onClick={() => setMonthDate((current) => subMonths(current, 1))}
                  >
                    ‹
                  </Button>
                  <h3>
                    {availability?.month
                      ? format(parseISO(`${availability.month}-01`), 'MMMM yyyy')
                      : format(monthDate, 'MMMM yyyy')}
                  </h3>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Next month"
                    onClick={() => setMonthDate((current) => addMonths(current, 1))}
                  >
                    ›
                  </Button>
                </div>
                <div className="booking-calendar-grid">
                  {WEEKDAYS.map((day) => (
                    <span className="booking-weekday" key={day}>{day}</span>
                  ))}
                  {calendarDays.map((date, index) => {
                    if (!date) {
                      return <span className="booking-calendar-blank" key={`blank-${index}`} />
                    }

                    const dateKey = format(date, 'yyyy-MM-dd')
                    const status = availabilityByDate.get(dateKey) || 'off'
                    const disabled = status !== 'available'
                    const selected = dateKey === selectedDate

                    return (
                      <button
                        type="button"
                        key={dateKey}
                        className={[
                          'booking-calendar-day',
                          `booking-day-${status.replaceAll('_', '-')}`,
                          selected ? 'booking-day-selected' : '',
                        ].filter(Boolean).join(' ')}
                        disabled={disabled}
                        aria-label={`${format(date, 'EEEE, MMMM d')}, ${status.replaceAll('_', ' ')}`}
                        aria-pressed={selected}
                        title={status === 'fully_booked' ? 'Fully booked' : status === 'off' ? 'Doctor unavailable' : undefined}
                        onClick={() => chooseDate(dateKey, status)}
                      >
                        <span>{format(date, 'd')}</span>
                        {status === 'fully_booked' && (
                          <small>Full</small>
                        )}
                      </button>
                    )
                  })}
                </div>
                <div className="booking-calendar-legend">
                  <span><i className="legend-available" />Available</span>
                  <span><i className="legend-full" />Fully booked</span>
                  <span><i className="legend-disabled" />Unavailable</span>
                </div>
              </div>
            )}
            <div className="booking-step-actions booking-actions-between">
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              {selectedDate && (
                <Button type="button" onClick={() => setStep(3)}>
                  Continue
                </Button>
              )}
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="booking-step-panel">
            <div className="booking-panel-heading">
              <span className="booking-step-kicker">Step 3 of 5</span>
              <h2>Choose a time</h2>
              <p>
                {selectedDate
                  ? `Available appointment times for ${format(parseISO(selectedDate), 'EEEE, MMMM d, yyyy')}.`
                  : 'Choose a date to view available appointment times.'}
              </p>
            </div>
            {slotsError ? (
              <ErrorState
                title="Couldn't load appointment times"
                message={slotsError}
                onRetry={() => setSlotsRetry((value) => value + 1)}
              />
            ) : slotsLoading ? (
              <div className="booking-slot-skeleton" aria-label="Loading appointment times">
                {Array.from({ length: 8 }, (_, index) => <span key={index} />)}
              </div>
            ) : slots.length ? (
              <div className="booking-slot-grid">
                {slots.map((slot) => (
                  <button
                    type="button"
                    key={slot.time}
                    className={`booking-slot${selectedTime === slot.time ? ' booking-slot-selected' : ''}${!slot.available ? ' booking-slot-unavailable' : ''}`}
                    disabled={!slot.available}
                    aria-pressed={selectedTime === slot.time}
                    onClick={() => {
                      setSelectedTime(slot.time)
                      goToReason()
                    }}
                  >
                    <strong>{slot.time}</strong>
                    {!slot.available && <small>Booked</small>}
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No available times"
                description="There are no appointment times for this date. Choose another date."
              />
            )}
            <div className="booking-step-actions booking-actions-between">
              <Button type="button" variant="outline" onClick={() => setStep(2)}>
                Back
              </Button>
              {selectedTime && (
                <Button type="button" onClick={() => setStep(4)}>
                  Continue
                </Button>
              )}
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="booking-step-panel">
            <div className="booking-panel-heading">
              <span className="booking-step-kicker">Step 4 of 5</span>
              <h2>Reason for your visit</h2>
              <p>Briefly describe your reason for seeing the doctor.</p>
            </div>
            <label className="booking-reason-field">
              <span>Reason or symptoms</span>
              <textarea
                rows="5"
                maxLength="1000"
                placeholder="Describe your symptoms or reason for this appointment"
                aria-invalid={Boolean(errors.reason)}
                aria-describedby={errors.reason ? 'booking-reason-error' : undefined}
                {...register('reason', {
                  required: 'Please enter a reason for your visit.',
                  validate: (value) =>
                    value.trim().length >= 3 ||
                    'Please enter at least 3 characters.',
                })}
              />
              {errors.reason && (
                <small className="field-error" id="booking-reason-error">
                  {errors.reason.message}
                </small>
              )}
            </label>
            <div className="booking-step-actions booking-actions-between">
              <Button type="button" variant="outline" onClick={() => setStep(3)}>
                Back
              </Button>
              <Button
                type="button"
                onClick={handleSubmit(() => setStep(5))}
              >
                Review booking
              </Button>
            </div>
          </section>
        )}

        {step === 5 && (
          <section className="booking-step-panel">
            <div className="booking-panel-heading">
              <span className="booking-step-kicker">Step 5 of 5</span>
              <h2>Review and confirm</h2>
              <p>Check your appointment details before confirming.</p>
            </div>
            {doctor && selectedDate && selectedTime ? (
              <div className="booking-review-summary">
                <div className="booking-review-doctor">
                  <span className="booking-doctor-avatar" aria-hidden="true">
                    {doctor.name?.trim()?.charAt(0)?.toUpperCase() || 'D'}
                  </span>
                  <div>
                    <span>Doctor</span>
                    <strong>{doctor.name}</strong>
                    <small>{doctor.specialization}</small>
                  </div>
                </div>
                <div className="booking-review-row">
                  <span>Date</span>
                  <strong>{format(parseISO(selectedDate), 'EEEE, MMMM d, yyyy')}</strong>
                </div>
                <div className="booking-review-row">
                  <span>Time</span>
                  <strong>{selectedTime}</strong>
                </div>
                <div className="booking-review-row">
                  <span>Reason</span>
                  <strong>{reason?.trim() || '—'}</strong>
                </div>
                <div className="booking-review-total">
                  <span>Consultation fee</span>
                  <strong>{formatFee(doctor.fee)}</strong>
                </div>
              </div>
            ) : (
              <ErrorState
                title="Booking details are incomplete"
                message="Go back and select a doctor, date, and available time."
              />
            )}
            <div className="booking-step-actions booking-actions-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(4)}
                disabled={booking}
              >
                Back
              </Button>
              <Button
                type="submit"
                disabled={booking || !doctor || !selectedDate || !selectedTime}
              >
                {booking ? (
                  <>
                    <Spinner size="small" label="Booking appointment" />
                    Booking...
                  </>
                ) : (
                  'Confirm Booking'
                )}
              </Button>
            </div>
          </section>
        )}
      </form>
    </section>
  )
}
