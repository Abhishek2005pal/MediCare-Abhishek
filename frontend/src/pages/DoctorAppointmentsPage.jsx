import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'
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

export default function DoctorAppointmentsPage() {
  const toast = useToast()
  const [appointments, setAppointments] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState('upcoming')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [statusTarget, setStatusTarget] = useState(null)
  const [updating, setUpdating] = useState(false)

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
        setTotal(data.total)
        setTotalPages(data.totalPages)
        if (data.totalPages > 0 && page > data.totalPages) {
          setPage(data.totalPages)
        }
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

  function changePage(nextPage) {
    setPage(Math.max(1, Math.min(totalPages || 1, nextPage)))
  }

  async function updateAppointmentStatus() {
    if (!statusTarget) return
    setUpdating(true)

    try {
      await api.patch(`/appointments/${statusTarget.id}/status`, {
        status: statusTarget.status,
      })
      toast({
        type: 'success',
        message: `Appointment marked ${statusTarget.status === 'COMPLETED' ? 'complete' : 'no-show'}.`,
      })
      setStatusTarget(null)
      setRetry((value) => value + 1)
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to update this appointment.',
      })
    } finally {
      setUpdating(false)
    }
  }

  return (
    <section className="pharmacy-page doctor-appointments-page">
      <header className="page-heading orders-heading">
        <div>
          <p className="eyebrow">Doctor workspace</p>
          <h1>Appointments</h1>
          <p>Review and manage appointments assigned to you.</p>
        </div>
      </header>

      <div className="appointment-filters">
        <SearchBar
          value={searchValue}
          onChange={setSearchValue}
          placeholder="Search patient, specialty, or reason"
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
          <p className="field-hint">{total} appointment{total === 1 ? '' : 's'}</p>
          <DataTable
            columns={[
              { key: 'id', label: 'ID', render: (value) => `#${value}` },
              { key: 'patientName', label: 'Patient' },
              { key: 'date', label: 'Date', render: displayDate },
              { key: 'slotTime', label: 'Time', render: displayTime },
              { key: 'reason', label: 'Reason' },
              {
                key: 'status',
                label: 'Status',
                render: (value) => <StatusBadge status={value} />,
              },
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
                          onClick={() =>
                            setStatusTarget({ ...appointment, status: 'COMPLETED' })
                          }
                        >
                          Complete
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          onClick={() =>
                            setStatusTarget({ ...appointment, status: 'NO_SHOW' })
                          }
                        >
                          No-show
                        </Button>
                      </>
                    )}
                    {['CONFIRMED', 'COMPLETED'].includes(appointment.status) && (
                      <Link
                        className="button button-outline"
                        to={`/doctor/prescriptions/new/${appointment.id}`}
                      >
                        Prescription
                      </Link>
                    )}
                  </div>
                ),
              },
            ]}
            rows={appointments}
            rowKey="id"
          />
          <Pagination page={page} totalPages={totalPages} onPageChange={changePage} />
        </>
      ) : (
        <EmptyState
          title={search || status ? 'No matching appointments' : 'No appointments found'}
          description={
            search || status || period !== 'upcoming'
              ? 'Try changing your search or filters.'
              : 'Appointments assigned to you will appear here.'
          }
        />
      )}

      <Modal
        open={Boolean(selectedAppointment)}
        onClose={() => setSelectedAppointment(null)}
        title={`Appointment #${selectedAppointment?.id || ''}`}
        size="small"
      >
        {selectedAppointment && (
          <div className="appointment-detail-content">
            <div><span>Patient</span><strong>{selectedAppointment.patientName}</strong></div>
            <div><span>Date</span><strong>{displayDate(selectedAppointment.date)}</strong></div>
            <div><span>Time</span><strong>{displayTime(selectedAppointment.slotTime)}</strong></div>
            <div><span>Reason</span><strong>{selectedAppointment.reason || 'Not specified'}</strong></div>
            <div><span>Status</span><StatusBadge status={selectedAppointment.status} /></div>
            <div><span>Appointment ID</span><strong>#{selectedAppointment.id}</strong></div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onCancel={() => {
          if (!updating) setStatusTarget(null)
        }}
        onConfirm={updateAppointmentStatus}
        title={
          statusTarget?.status === 'COMPLETED'
            ? 'Complete appointment?'
            : 'Mark as no-show?'
        }
        message={
          statusTarget
            ? `Update ${statusTarget.patientName}'s appointment on ${displayDate(statusTarget.date)}?`
            : ''
        }
        confirmLabel={
          statusTarget?.status === 'COMPLETED' ? 'Complete visit' : 'Mark no-show'
        }
        loading={updating}
      />
    </section>
  )
}
