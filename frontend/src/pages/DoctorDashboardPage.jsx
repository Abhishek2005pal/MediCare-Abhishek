import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import KpiCard from '../components/KpiCard'
import StatusBadge from '../components/StatusBadge'
import { Skeleton } from '../components/Spinner'

function displayTime(value) {
  if (!value) return '—'
  const parsed = parseISO(`2000-01-01T${value}`)
  return isValid(parsed) ? format(parsed, 'h:mm a') : value
}

export default function DoctorDashboardPage() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    api
      .get('/dashboard/doctor', { signal: controller.signal })
      .then(({ data }) => setDashboard(data.dashboard))
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message ||
            'Unable to load the doctor dashboard.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [retry])

  if (loading) {
    return (
      <section className="dashboard-page">
        <Skeleton rows={2} />
        <div className="dashboard-kpi-grid doctor-kpi-grid">
          {Array.from({ length: 3 }, (_, index) => (
            <div className="dashboard-kpi-skeleton" key={index}>
              <Skeleton rows={3} />
            </div>
          ))}
        </div>
        <Skeleton rows={6} />
      </section>
    )
  }

  if (error || !dashboard) {
    return (
      <section className="dashboard-page">
        <ErrorState
          title="Couldn't load the doctor dashboard"
          message={error || 'Dashboard data is unavailable.'}
          onRetry={() => setRetry((value) => value + 1)}
        />
      </section>
    )
  }

  const queue = dashboard.todayQueuePreview.slice(0, 5)

  return (
    <section className="dashboard-page doctor-dashboard">
      <header className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Doctor workspace</p>
          <h1>Today&apos;s Dashboard</h1>
          <p>Your appointment overview and queue preview.</p>
        </div>
      </header>
      <div className="dashboard-kpi-grid doctor-kpi-grid">
        <KpiCard
          label="Today's appointments"
          value={dashboard.todayAppointments}
          hint="Scheduled for today"
          icon="A"
        />
        <KpiCard
          label="Pending"
          value={dashboard.pendingCount}
          hint="Awaiting completion"
          icon="…"
        />
        <KpiCard
          label="Total patients"
          value={dashboard.totalPatients}
          hint="Patients seen by you"
          icon="P"
        />
      </div>
      <section className="dashboard-block">
        <div className="dashboard-block-heading">
          <div>
            <p className="eyebrow">Today</p>
            <h2>Queue Preview</h2>
          </div>
          <Link to="/doctor/queue" className="dashboard-text-link">
            View full queue
          </Link>
        </div>
        {queue.length ? (
          <DataTable
            columns={[
              { key: 'time', label: 'Time', render: (value) => displayTime(value) },
              { key: 'patient', label: 'Patient' },
              { key: 'reason', label: 'Reason' },
              {
                key: 'status',
                label: 'Status',
                render: (value) => <StatusBadge status={value} />,
              },
            ]}
            rows={queue}
            rowKey="id"
          />
        ) : (
          <EmptyState
            title="No appointments in today's queue"
            description="Your scheduled patients will appear here."
          />
        )}
      </section>
    </section>
  )
}
