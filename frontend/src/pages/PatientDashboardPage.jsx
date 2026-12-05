import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import KpiCard from '../components/KpiCard'
import Modal from '../components/Modal'
import StatusBadge from '../components/StatusBadge'
import { Skeleton } from '../components/Spinner'
import useAuth from '../hooks/useAuth'
import useToast from '../hooks/useToast'

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value))
}

function displayDate(value) {
  if (!value) return '—'
  const date = parseISO(value)
  return isValid(date) ? format(date, 'EEE, d MMM yyyy') : value
}

function displayTime(date, time) {
  if (!date || !time) return time || '—'
  const parsed = parseISO(`${date}T${time}`)
  return isValid(parsed) ? format(parsed, 'h:mm a') : time
}

async function findPrescriptionForAppointment(appointmentId, signal) {
  let page = 1
  let totalPages = 1

  do {
    const { data } = await api.get('/prescriptions', {
      params: { page, limit: 50 },
      signal,
    })
    const prescription = data.data.find(
      (item) => Number(item.appointmentId) === Number(appointmentId),
    )
    if (prescription) return prescription
    totalPages = data.totalPages
    page += 1
  } while (page <= totalPages)

  return null
}

function DashboardSkeleton() {
  return (
    <div className="dashboard-page dashboard-skeleton">
      <Skeleton rows={2} />
      <div className="dashboard-kpi-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="dashboard-kpi-skeleton" key={index}>
            <Skeleton rows={3} />
          </div>
        ))}
      </div>
      <Skeleton rows={6} />
    </div>
  )
}

export default function PatientDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [appointmentDetails, setAppointmentDetails] = useState(null)
  const [visitLoading, setVisitLoading] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    api
      .get('/dashboard/patient', { signal: controller.signal })
      .then(({ data }) => setDashboard(data.dashboard))
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message ||
            'Unable to load your dashboard.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [retry])

  async function openVisit(visit) {
    setVisitLoading(true)

    const controller = new AbortController()
    try {
      const prescription = await findPrescriptionForAppointment(
        visit.id,
        controller.signal,
      )
      if (prescription) {
        navigate(`/patient/prescriptions/${prescription.id}`)
        return
      }
      setAppointmentDetails(visit)
    } catch (requestError) {
      if (requestError.code !== 'ERR_CANCELED') {
        toast({
          type: 'error',
          message:
            requestError.response?.data?.message ||
            'Unable to check for a prescription.',
        })
        setAppointmentDetails(visit)
      }
    } finally {
      setVisitLoading(false)
    }
  }

  async function cancelAppointment() {
    const appointment = dashboard?.nextAppointment
    if (!appointment) return
    setCancelling(true)

    try {
      await api.put(`/appointments/${appointment.id}/cancel`)
      setCancelOpen(false)
      setAppointmentDetails(null)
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

  if (loading) return <DashboardSkeleton />

  if (error || !dashboard) {
    return (
      <section className="dashboard-page">
        <ErrorState
          title="Couldn't load your dashboard"
          message={error || 'Dashboard data is unavailable.'}
          onRetry={() => setRetry((value) => value + 1)}
        />
      </section>
    )
  }

  const nextAppointment = dashboard.nextAppointment

  return (
    <section className="dashboard-page patient-dashboard">
      <header className="patient-dashboard-heading">
        <div>
          <p className="eyebrow">Your care at a glance</p>
          <h1>Namaste, {user?.name}</h1>
          <p>Here&apos;s what&apos;s happening with your health today.</p>
        </div>
        <div className="notification-count" aria-label={`${dashboard.notificationCount} notifications`}>
          <span aria-hidden="true">♧</span>
          <span>Notifications</span>
          <strong>{dashboard.notificationCount}</strong>
        </div>
      </header>

      <div className="dashboard-kpi-grid">
        <KpiCard
          label="Upcoming appointments"
          value={dashboard.upcomingAppointments}
          hint="Confirmed visits"
          icon="A"
        />
        <KpiCard
          label="Active prescriptions"
          value={dashboard.activePrescriptions}
          hint="Prescriptions on record"
          icon="R"
        />
        <KpiCard
          label="Lab reports ready"
          value={dashboard.labReportsReady}
          hint="Available to view"
          icon="L"
        />
        <KpiCard
          label="Medicine spend this month"
          value={formatCurrency(dashboard.medicineSpendThisMonth)}
          hint="Non-cancelled medicine orders"
          icon="₹"
        />
      </div>

      <section className="dashboard-block next-appointment-block">
        <div className="dashboard-block-heading">
          <div>
            <p className="eyebrow">Coming up</p>
            <h2>Next Appointment</h2>
          </div>
        </div>
        {nextAppointment ? (
          <article className="next-appointment-card">
            <div className="next-doctor-avatar" aria-hidden="true">
              {nextAppointment.doctor?.trim()?.charAt(0)?.toUpperCase() || 'D'}
            </div>
            <div className="next-doctor-copy">
              <span>Your doctor</span>
              <strong>{nextAppointment.doctor}</strong>
              <small>{nextAppointment.specialization}</small>
            </div>
            <div className="next-appointment-date">
              <span>{displayDate(nextAppointment.date)}</span>
              <strong>{displayTime(nextAppointment.date, nextAppointment.time)}</strong>
            </div>
            <div className="next-appointment-actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAppointmentDetails(nextAppointment)}
              >
                View Details
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  navigate('/patient/appointments', {
                    state: {
                      appointmentId: nextAppointment.id,
                      action: 'reschedule',
                    },
                  })
                }
              >
                Reschedule
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => setCancelOpen(true)}
              >
                Cancel
              </Button>
            </div>
          </article>
        ) : (
          <EmptyState
            title="No upcoming appointments"
            description="Find a doctor and book a time that works for you."
            action={
              <Link className="button button-primary dashboard-empty-action" to="/patient/doctors">
                Book Appointment
              </Link>
            }
          />
        )}
      </section>

      <section className="dashboard-block">
        <div className="dashboard-block-heading">
          <div>
            <p className="eyebrow">Get started</p>
            <h2>Quick Actions</h2>
          </div>
        </div>
        <div className="dashboard-quick-actions">
          <Link to="/patient/doctors" className="dashboard-quick-action">
            <span className="quick-action-icon">+</span>
            <span><strong>Book Appointment</strong><small>Find a doctor</small></span>
            <span className="quick-action-arrow" aria-hidden="true">›</span>
          </Link>
          <Link to="/patient/pharmacy" className="dashboard-quick-action">
            <span className="quick-action-icon">M</span>
            <span><strong>Order Medicine</strong><small>Visit the pharmacy</small></span>
            <span className="quick-action-arrow" aria-hidden="true">›</span>
          </Link>
          <Link to="/patient/lab-tests" className="dashboard-quick-action">
            <span className="quick-action-icon">L</span>
            <span><strong>Book Lab Test</strong><small>Browse available tests</small></span>
            <span className="quick-action-arrow" aria-hidden="true">›</span>
          </Link>
          <Link to="/patient/lab-tests" className="dashboard-quick-action">
            <span className="quick-action-icon">↓</span>
            <span><strong>Download Report</strong><small>View ready reports</small></span>
            <span className="quick-action-arrow" aria-hidden="true">›</span>
          </Link>
        </div>
      </section>

      <section className="dashboard-block">
        <div className="dashboard-block-heading">
          <div>
            <p className="eyebrow">Your history</p>
            <h2>Recent Visits</h2>
          </div>
        </div>
        {dashboard.recentVisits.length ? (
          <DataTable
            columns={[
              { key: 'date', label: 'Date', render: (value) => displayDate(value) },
              { key: 'doctor', label: 'Doctor' },
              { key: 'reason', label: 'Reason' },
              {
                key: 'status',
                label: 'Status',
                render: (value) => <StatusBadge status={value} />,
              },
            ]}
            rows={dashboard.recentVisits}
            rowKey="id"
            onRowClick={openVisit}
          />
        ) : (
          <EmptyState
            title="No recent visits"
            description="Completed or past appointments will appear here."
          />
        )}
      </section>

      <Modal
        open={Boolean(appointmentDetails)}
        onClose={() => setAppointmentDetails(null)}
        title="Appointment details"
      >
        {appointmentDetails && (
          <div className="appointment-detail-content">
            <div><span>Doctor</span><strong>{appointmentDetails.doctor}</strong></div>
            {appointmentDetails.specialization && (
              <div><span>Specialization</span><strong>{appointmentDetails.specialization}</strong></div>
            )}
            <div><span>Date</span><strong>{displayDate(appointmentDetails.date)}</strong></div>
            {appointmentDetails.time && (
              <div><span>Time</span><strong>{displayTime(appointmentDetails.date, appointmentDetails.time)}</strong></div>
            )}
            <div><span>Status</span><StatusBadge status={appointmentDetails.status} /></div>
            <div><span>Reason</span><strong>{appointmentDetails.reason || '—'}</strong></div>
          </div>
        )}
      </Modal>

      <Modal
        open={visitLoading}
        onClose={() => setVisitLoading(false)}
        title="Opening visit"
        size="small"
      >
        <Skeleton rows={3} />
      </Modal>

      <ConfirmDialog
        open={cancelOpen}
        onCancel={() => !cancelling && setCancelOpen(false)}
        onConfirm={cancelAppointment}
        title="Cancel appointment?"
        message="Are you sure you want to cancel this appointment?"
        confirmLabel="Cancel appointment"
        loading={cancelling}
      />
    </section>
  )
}
