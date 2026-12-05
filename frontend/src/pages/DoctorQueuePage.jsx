import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import StatusBadge from '../components/StatusBadge'
import { Skeleton } from '../components/Spinner'
import useToast from '../hooks/useToast'

const PAGE_SIZE = 10

function displayDate(value) {
  if (!value) return '—'
  const date = parseISO(String(value))
  return isValid(date) ? format(date, 'EEEE, MMM d, yyyy') : String(value)
}

function displayTime(value) {
  if (!value) return '—'
  const time = parseISO(`2000-01-01T${value}`)
  return isValid(time) ? format(time, 'h:mm a') : String(value)
}

export default function DoctorQueuePage() {
  const toast = useToast()
  const [appointments, setAppointments] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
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
      .get('/doctor/queue/today', {
        params: {
          page,
          limit: PAGE_SIZE,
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
            "Unable to load today's queue.",
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, search, retry])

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
    <section className="pharmacy-page doctor-queue-page">
      <header className="page-heading orders-heading">
        <div>
          <p className="eyebrow">Doctor workspace</p>
          <h1>Today&apos;s Queue</h1>
          <p>Patients scheduled for your appointments today.</p>
        </div>
      </header>

      <div className="appointment-filters doctor-queue-filters">
        <SearchBar
          value={searchValue}
          onChange={setSearchValue}
          placeholder="Search patient or reason"
          label="Search today's queue"
        />
      </div>

      {error ? (
        <ErrorState
          title="Couldn't load today's queue"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loading ? (
        <div className="orders-table-skeleton"><Skeleton rows={5} /></div>
      ) : appointments.length ? (
        <>
          <p className="field-hint">
            {total} patient{total === 1 ? '' : 's'} in today&apos;s queue
          </p>
          <DataTable
            columns={[
              { key: 'slotTime', label: 'Time', render: displayTime },
              { key: 'patientName', label: 'Patient' },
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
                    {appointment.status === 'CONFIRMED' ? (
                      <>
                        <Button
                          type="button"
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
                    ) : (
                      <span className="field-hint">No further actions</span>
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
          title={search ? 'No matching patients' : 'Your queue is clear'}
          description={
            search
              ? 'Try a different patient name or appointment reason.'
              : 'Appointments scheduled for today will appear here.'
          }
        />
      )}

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
            ? `Update ${statusTarget.patientName}'s appointment on ${displayDate(statusTarget.date)} at ${displayTime(statusTarget.slotTime)}?`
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
