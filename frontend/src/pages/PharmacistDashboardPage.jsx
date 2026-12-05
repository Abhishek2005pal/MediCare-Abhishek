import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import ErrorState from '../components/ErrorState'
import KpiCard from '../components/KpiCard'
import { Skeleton } from '../components/Spinner'

export default function PharmacistDashboardPage() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    api
      .get('/dashboard/pharmacist', { signal: controller.signal })
      .then(({ data }) => setDashboard(data.dashboard))
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message ||
            'Unable to load the pharmacist dashboard.',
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
        <div className="dashboard-kpi-grid pharmacist-kpi-grid">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="dashboard-kpi-skeleton" key={index}>
              <Skeleton rows={3} />
            </div>
          ))}
        </div>
      </section>
    )
  }

  if (error || !dashboard) {
    return (
      <section className="dashboard-page">
        <ErrorState
          title="Couldn't load the pharmacist dashboard"
          message={error || 'Dashboard data is unavailable.'}
          onRetry={() => setRetry((value) => value + 1)}
        />
      </section>
    )
  }

  const metrics = [
    {
      key: 'pending',
      label: 'Pending orders',
      value: dashboard.pendingOrders,
      hint: 'Orders awaiting fulfilment',
      icon: 'O',
      to: '/pharmacy/orders?status=PENDING',
    },
    {
      key: 'low',
      label: 'Low-stock medicines',
      value: dashboard.lowStockCount,
      hint: 'Stock below 10',
      icon: '!',
      to: '/pharmacy/medicines?filter=low-stock',
    },
    {
      key: 'out',
      label: 'Out of stock',
      value: dashboard.outOfStockCount,
      hint: 'Medicines with no stock',
      icon: '×',
      to: '/pharmacy/medicines?filter=out-of-stock',
    },
    {
      key: 'expired',
      label: 'Expired medicines',
      value: dashboard.expiredCount,
      hint: 'Expired inventory',
      icon: 'E',
      to: '/pharmacy/medicines?filter=expired',
    },
  ]

  return (
    <section className="dashboard-page pharmacist-dashboard">
      <header className="dashboard-page-heading">
        <div>
          <p className="eyebrow">Pharmacy workspace</p>
          <h1>Pharmacist Dashboard</h1>
          <p>Orders and inventory that need your attention.</p>
        </div>
      </header>
      <div className="dashboard-kpi-grid pharmacist-kpi-grid">
        {metrics.map((metric) => (
          <Link
            to={metric.to}
            className="dashboard-kpi-link"
            key={metric.key}
          >
            <KpiCard
              label={metric.label}
              value={metric.value}
              hint={metric.hint}
              icon={metric.icon}
            />
          </Link>
        ))}
      </div>
    </section>
  )
}
