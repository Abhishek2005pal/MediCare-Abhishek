import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import KpiCard from '../components/KpiCard'
import Select from '../components/Select'
import StatusBadge from '../components/StatusBadge'
import Spinner, { Skeleton } from '../components/Spinner'
import useToast from '../hooks/useToast'

const CHART_COLORS = ['#0f766e', '#14b8a6', '#2dd4bf', '#0e7490', '#0891b2', '#64748b']

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

function dateLabel(value, pattern = 'MMM d, yyyy') {
  if (!value) return '—'
  const parsed = parseISO(value)
  return isValid(parsed) ? format(parsed, pattern) : value
}

function timeLabel(value) {
  if (!value) return '—'
  const parsed = parseISO(`2000-01-01T${value}`)
  return isValid(parsed) ? format(parsed, 'h:mm a') : value
}

function DashboardPanel({ title, href, children, className = '' }) {
  return (
    <section className={`admin-dashboard-panel ${className}`.trim()}>
      <header className="admin-dashboard-panel-header">
        <h2>{title}</h2>
        {href && <Link to={href}>View all</Link>}
      </header>
      {children}
    </section>
  )
}

function downloadFilename(response, type) {
  const disposition = response.headers?.['content-disposition'] || ''
  const match = disposition.match(/filename="?([^";]+)"?/i)
  return match?.[1] || `medicare-${type}.csv`
}

async function errorMessageFromResponse(error) {
  const data = error.response?.data
  if (data instanceof Blob) {
    try {
      const body = JSON.parse(await data.text())
      return body.message || 'Unable to export report.'
    } catch {
      return 'Unable to export report.'
    }
  }
  return data?.message || 'Unable to export report.'
}

export default function AdminDashboardPage() {
  const toast = useToast()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [exporting, setExporting] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    api
      .get('/dashboard/admin', { signal: controller.signal })
      .then(({ data }) => setDashboard(data.dashboard))
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message ||
            'Unable to load the admin dashboard.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [retry])

  async function exportCsv(type) {
    if (!type) return
    setExporting(type)

    try {
      const response = await api.get(`/admin/export/${type}`, {
        responseType: 'blob',
      })
      const fileUrl = window.URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = fileUrl
      link.download = downloadFilename(response, type)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 1000)
    } catch (requestError) {
      toast({
        type: 'error',
        message: await errorMessageFromResponse(requestError),
      })
    } finally {
      setExporting('')
    }
  }

  if (error && !dashboard) {
    return (
      <section className="admin-dashboard-page">
        <header className="page-heading admin-page-heading">
          <div>
            <p className="eyebrow">Administration</p>
            <h1>Overview</h1>
          </div>
        </header>
        <ErrorState
          title="Couldn't load the overview"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      </section>
    )
  }

  const appointmentsByDay = (dashboard?.appointmentsLast7Days || []).map((item) => ({
    ...item,
    label: dateLabel(item.date, 'EEE'),
  }))
  const departments = dashboard?.patientsByDepartment || []
  const departmentTotal = departments.reduce(
    (sum, department) => sum + Number(department.count || 0),
    0,
  )

  return (
    <section className="admin-dashboard-page">
      <header className="page-heading admin-page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Overview</h1>
          <p>Current hospital activity and operational reports.</p>
        </div>
        <Select
          id="admin-export-report"
          label="Export report"
          value={exporting}
          disabled={Boolean(exporting)}
          onChange={(event) => exportCsv(event.target.value)}
        >
          <option value="">Download CSV…</option>
          <option value="appointments">Appointments</option>
          <option value="patients">Patients</option>
          <option value="orders">Orders</option>
        </Select>
      </header>

      {error && (
        <ErrorState
          title="Some dashboard data could not be refreshed"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      )}

      <div className="admin-kpi-grid">
        {loading && !dashboard ? (
          Array.from({ length: 4 }, (_, index) => (
            <div className="admin-kpi-skeleton" key={index}><Skeleton rows={2} /></div>
          ))
        ) : (
          <>
            <KpiCard label="Total Patients" value={dashboard?.totalPatients ?? '—'} />
            <KpiCard label="Doctors" value={dashboard?.doctors ?? '—'} />
            <KpiCard label="Today's Appointments" value={dashboard?.todayAppointments ?? '—'} />
            <KpiCard
              label="Revenue"
              value={formatCurrency(dashboard?.revenue)}
              hint="Completed consultations and non-cancelled medicine orders"
            />
          </>
        )}
      </div>

      <div className="admin-dashboard-charts">
        <DashboardPanel title="Appointments - last 7 days">
          {loading && !dashboard ? (
            <div className="admin-chart-skeleton"><Skeleton rows={4} /></div>
          ) : appointmentsByDay.length ? (
            <div className="admin-bar-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={appointmentsByDay} margin={{ top: 12, right: 12, bottom: 4, left: -18 }}>
                  <CartesianGrid stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.date
                        ? dateLabel(payload[0].payload.date)
                        : ''
                    }
                  />
                  <Bar dataKey="count" name="Appointments" fill="#0f766e" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="No appointment data"
              description="Appointments from the last 7 days will appear here."
            />
          )}
        </DashboardPanel>

        <DashboardPanel title="Patients by department">
          {loading && !dashboard ? (
            <div className="admin-chart-skeleton"><Skeleton rows={4} /></div>
          ) : departments.length ? (
            <div className="admin-donut-layout">
              <div className="admin-donut-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={departments}
                      dataKey="count"
                      nameKey="department"
                      innerRadius="62%"
                      outerRadius="88%"
                      paddingAngle={2}
                    >
                      {departments.map((entry, index) => (
                        <Cell
                          key={`${entry.department}-${index}`}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="admin-donut-center">
                  <strong>{departmentTotal}</strong>
                  <span>Patients</span>
                </div>
              </div>
              <ul className="admin-chart-legend">
                {departments.map((entry, index) => (
                  <li key={`${entry.department}-legend`}>
                    <span
                      style={{
                        backgroundColor: CHART_COLORS[index % CHART_COLORS.length],
                      }}
                    />
                    <span>{entry.department}</span>
                    <strong>{entry.count}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyState
              title="No department data"
              description="Patient visits grouped by department will appear here."
            />
          )}
        </DashboardPanel>
      </div>

      <div className="admin-dashboard-tables">
        <DashboardPanel title="Latest appointments" href="/admin/appointments">
          {loading && !dashboard ? (
            <Skeleton rows={4} />
          ) : dashboard?.latestAppointments?.length ? (
            <DataTable
              columns={[
                { key: 'date', label: 'Date', render: (value) => dateLabel(value) },
                { key: 'time', label: 'Time', render: timeLabel },
                { key: 'patient', label: 'Patient' },
                { key: 'doctor', label: 'Doctor' },
                { key: 'status', label: 'Status', render: (value) => <StatusBadge status={value} /> },
              ]}
              rows={dashboard.latestAppointments}
            />
          ) : (
            <EmptyState title="No recent appointments" description="New bookings will be listed here." />
          )}
        </DashboardPanel>

        <DashboardPanel title="Low-stock medicines" href="/admin/medicines?filter=low-stock">
          {loading && !dashboard ? (
            <Skeleton rows={4} />
          ) : dashboard?.lowStockMedicines?.length ? (
            <DataTable
              columns={[
                { key: 'name', label: 'Medicine' },
                { key: 'stock', label: 'Stock' },
                { key: 'expiryDate', label: 'Expiry', render: (value) => dateLabel(value) },
              ]}
              rows={dashboard.lowStockMedicines}
            />
          ) : (
            <EmptyState title="No low-stock medicines" description="Inventory needing attention will appear here." />
          )}
        </DashboardPanel>

        <DashboardPanel title="Recent registrations" href="/admin/patients">
          {loading && !dashboard ? (
            <Skeleton rows={4} />
          ) : dashboard?.recentRegistrations?.length ? (
            <DataTable
              columns={[
                { key: 'name', label: 'Name' },
                { key: 'email', label: 'Email' },
                { key: 'phone', label: 'Phone' },
                {
                  key: 'registeredAt',
                  label: 'Registered',
                  render: (value) => dateLabel(value),
                },
              ]}
              rows={dashboard.recentRegistrations}
            />
          ) : (
            <EmptyState title="No recent registrations" description="New account registrations will be listed here." />
          )}
        </DashboardPanel>
      </div>
      {loading && dashboard && (
        <div className="admin-refresh-indicator" role="status">
          <Spinner label="Refreshing dashboard" size="small" />
        </div>
      )}
    </section>
  )
}
