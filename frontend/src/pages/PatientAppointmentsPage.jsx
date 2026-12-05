import { useEffect, useRef, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import Select from '../components/Select'
import StatusBadge from '../components/StatusBadge'
import { Skeleton } from '../components/Spinner'
import useToast from '../hooks/useToast'

const PAGE_SIZE = 10

function displayDate(value) {
  if (!value) return '—'
  const date = parseISO(String(value))
  return isValid(date) ? format(date, 'MMM d, yyyy') : String(value)
}

function displayTime(value) {
  if (!value) return '—'
  const time = parseISO(`2000-01-01T${value}`)
  return isValid(time) ? format(time, 'h:mm a') : String(value)
}

function AppointmentDetails({ appointment }) {
  return (
    <div className="appointment-detail-content">
      <div><span>Doctor</span><strong>{appointment.doctorName}</strong></div>
      <div><span>Specialization</span><strong>{appointment.specialization}</strong></div>
      <div><span>Date</span><strong>{displayDate(appointment.date)}</strong></div>
      <div><span>Time</span><strong>{displayTime(appointment.slotTime)}</strong></div>
      <div><span>Reason</span><strong>{appointment.reason || 'Not specified'}</strong></div>
      <div><span>Status</span><StatusBadge status={appointment.status} /></div>
      <div><span>Appointment ID</span><strong>#{appointment.id}</strong></div>
    </div>
  )
}

export default function PatientAppointmentsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const handledNavigationState = useRef(false)
  const [appointments, setAppointments] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState('upcoming')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [rescheduleTarget, setRescheduleTarget] = useState(null)
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [rescheduleTime, setRescheduleTime] = useState('')
  const [slots, setSlots] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slotsError, setSlotsError] = useState('')
  const [slotsRetry, setSlotsRetry] = useState(0)
  const [rescheduling, setRescheduling] = useState(false)

  useEffect(() => {
    if (searchValue.trim() === search) return undefined

    const timer = window.setTimeout(() => {
      setSearch(searchValue.trim())
      setPage(1)
    }, 300)

    return () => window.clearTimeout(timer)
  }, [searchValue, search])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    api
      .get('/appointments', {
        params: {
          page,
          limit: PAGE_SIZE,
          period: period === 'all' ? undefined : period,
          status: status || undefined,
          search: search || undefined,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setAppointments(data.data)
        setTotalPages(data.totalPages)
      })
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message ||
            'Unable to load your appointments.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, period, status, search, retry])

  useEffect(() => {
    const appointmentId = Number(location.state?.appointmentId)
    if (loading || error || !appointmentId || handledNavigationState.current) return

    const appointment = appointments.find((item) => item.id === appointmentId)
    if (!appointment) return

    handledNavigationState.current = true
    if (location.state?.action === 'reschedule' && appointment.status === 'CONFIRMED') {
      setRescheduleTarget(appointment)
      setRescheduleDate('')
      setRescheduleTime('')
      setSlots([])
      setSlotsError('')
    } else {
      setSelectedAppointment(appointment)
    }
    navigate(location.pathname, { replace: true, state: null })
  }, [appointments, error, loading, location.pathname, location.state, navigate])

  useEffect(() => {
    if (!rescheduleTarget || !rescheduleDate) return undefined

    const controller = new AbortController()
    setSlotsLoading(true)
    setSlotsError('')
    setSlots([])

    api
      .get(`/doctors/${rescheduleTarget.doctorId}/slots`, {
        params: { date: rescheduleDate },
        signal: controller.signal,
      })
      .then(({ data }) => setSlots(data.slots || []))
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setSlotsError(
          requestError.response?.data?.message ||
            'Unable to load available times.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotsLoading(false)
      })

    return () => controller.abort()
  }, [rescheduleTarget, rescheduleDate, slotsRetry])

  function changePage(nextPage) {
    setPage(Math.max(1, Math.min(totalPages || 1, nextPage)))
  }

  function openReschedule(appointment) {
    setRescheduleTarget(appointment)
    setRescheduleDate('')
    setRescheduleTime('')
    setSlots([])
    setSlotsError('')
  }

  function closeReschedule() {
    if (rescheduling) return
    setRescheduleTarget(null)
    setRescheduleDate('')
    setRescheduleTime('')
    setSlots([])
    setSlotsError('')
  }

  async function cancelAppointment() {
    if (!cancelTarget) return
    setCancelling(true)

    try {
      await api.put(`/appointments/${cancelTarget.id}/cancel`)
      setCancelTarget(null)
      toast({ type: 'success', message: 'Appointment cancelled.' })
      setRetry((value) => value + 1)
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to cancel this appointment.',
      })
    } finally {
      setCancelling(false)
    }
  }

  async function rescheduleAppointment(event) {
    event.preventDefault()
    if (!rescheduleTarget || !rescheduleDate || !rescheduleTime) return
    setRescheduling(true)

    try {
      await api.put(`/appointments/${rescheduleTarget.id}/reschedule`, {
        date: rescheduleDate,
        slotTime: rescheduleTime,
      })
      setRescheduleTarget(null)
      toast({ type: 'success', message: 'Appointment rescheduled.' })
      setRetry((value) => value + 1)
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to reschedule this appointment.',
      })
    } finally {
      setRescheduling(false)
    }
  }

  const today = format(new Date(), 'yyyy-MM-dd')

  return (
    <section className="patient-orders-page patient-appointments-page">
      <header className="page-heading orders-heading">
        <div>
          <p className="eyebrow">Your care schedule</p>
          <h1>My Appointments</h1>
          <p>View and manage your doctor appointments.</p>
        </div>
      </header>

      <div className="appointment-filters">
        <SearchBar
          value={searchValue}
          onChange={setSearchValue}
          placeholder="Search doctor, specialty, or reason"
          label="Search appointments"
        />
        <Select
          label="Date range"
          value={period}
          onChange={(event) => {
            setPeriod(event.target.value)
            setPage(1)
          }}
        >
          <option value="upcoming">Upcoming</option>
          <option value="past">Past</option>
          <option value="all">All appointments</option>
        </Select>
        <Select
          label="Status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
        >
          <option value="">All statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="NO_SHOW">No-show</option>
        </Select>
      </div>

      {error ? (
        <ErrorState
          title="Couldn't load appointments"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loading ? (
        <div className="orders-table-skeleton"><Skeleton rows={5} /></div>
      ) : appointments.length ? (
        <>
          <DataTable
            columns={[
              { key: 'id', label: 'ID', render: (value) => `#${value}` },
              { key: 'doctorName', label: 'Doctor' },
              { key: 'specialization', label: 'Specialty' },
              { key: 'date', label: 'Date', render: displayDate },
              { key: 'slotTime', label: 'Time', render: displayTime },
              { key: 'status', label: 'Status', render: (value) => <StatusBadge status={value} /> },
              {
                key: 'actions',
                label: 'Actions',
                render: (_, appointment) => (
                  <div className="appointment-row-actions">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setSelectedAppointment(appointment)}
                    >
                      Details
                    </Button>
                    {appointment.status === 'CONFIRMED' && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => openReschedule(appointment)}
                        >
                          Reschedule
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          onClick={() => setCancelTarget(appointment)}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                ),
              },
            ]}
            rows={appointments}
            rowKey="id"
          />
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={changePage}
          />
        </>
      ) : (
        <EmptyState
          title={search || status ? 'No matching appointments' : 'No appointments yet'}
          description={
            search || status
              ? 'Try changing your search or filters.'
              : 'Your booked doctor visits will appear here.'
          }
          action={
            <Link className="button button-primary" to="/patient/doctors">
              Find a Doctor
            </Link>
          }
        />
      )}

      <Modal
        open={Boolean(selectedAppointment)}
        onClose={() => setSelectedAppointment(null)}
        title={`Appointment #${selectedAppointment?.id || ''}`}
        size="small"
      >
        {selectedAppointment && <AppointmentDetails appointment={selectedAppointment} />}
      </Modal>

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={closeReschedule}
        title="Reschedule appointment"
      >
        {rescheduleTarget && (
          <form className="appointment-reschedule-form" onSubmit={rescheduleAppointment}>
            <p>
              Choose a new date and available time with {rescheduleTarget.doctorName}.
            </p>
            <label className="form-field">
              <span>New date</span>
              <input
                className="form-control"
                type="date"
                min={today}
                value={rescheduleDate}
                onChange={(event) => {
                  setRescheduleDate(event.target.value)
                  setRescheduleTime('')
                }}
                required
              />
            </label>
            {slotsError ? (
              <ErrorState
                title="Couldn't load available times"
                message={slotsError}
                onRetry={() => setSlotsRetry((value) => value + 1)}
              />
            ) : slotsLoading ? (
              <Skeleton rows={3} />
            ) : rescheduleDate ? (
              slots.some((slot) => slot.available) ? (
                <div className="booking-slot-grid" aria-label="Available appointment times">
                  {slots.filter((slot) => slot.available).map((slot) => (
                    <button
                      className={`booking-slot${rescheduleTime === slot.time ? ' booking-slot-selected' : ''}`}
                      type="button"
                      key={slot.time}
                      aria-pressed={rescheduleTime === slot.time}
                      onClick={() => setRescheduleTime(slot.time)}
                    >
                      {displayTime(slot.time)}
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No available times"
                  description="Choose another date to see available appointment times."
                />
              )
            ) : (
              <p className="muted-copy">Select a date to view available times.</p>
            )}
            <div className="modal-actions">
              <Button type="button" variant="outline" onClick={closeReschedule} disabled={rescheduling}>
                Keep current time
              </Button>
              <Button type="submit" disabled={!rescheduleDate || !rescheduleTime || rescheduling}>
                {rescheduling ? 'Rescheduling…' : 'Confirm reschedule'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onCancel={() => {
          if (!cancelling) setCancelTarget(null)
        }}
        onConfirm={cancelAppointment}
        title="Cancel appointment?"
        message={
          cancelTarget
            ? `Cancel your appointment with ${cancelTarget.doctorName} on ${displayDate(cancelTarget.date)}?`
            : ''
        }
        confirmLabel="Cancel appointment"
        loading={cancelling}
      />
    </section>
  )
}
