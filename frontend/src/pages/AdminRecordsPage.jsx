import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import api from '../api/axios'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import Select from '../components/Select'
import StatusBadge from '../components/StatusBadge'
import { Skeleton } from '../components/Spinner'

const PAGE_SIZE = 10

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

function displayDate(value) {
  if (!value) return '—'
  const date = parseISO(value)
  return isValid(date) ? format(date, 'MMM d, yyyy') : value
}

function displayTime(value) {
  if (!value) return '—'
  const parsed = parseISO(`2000-01-01T${value}`)
  return isValid(parsed) ? format(parsed, 'h:mm a') : value
}

const RECORD_CONFIG = {
  appointments: {
    endpoint: '/admin/appointments',
    title: 'Appointments',
    description: 'Review all scheduled and completed appointments.',
    statuses: ['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
    emptyDescription: 'Appointments will appear here as patients book visits.',
    columns: [
      { key: 'id', label: 'ID', render: (value) => `#${value}` },
      { key: 'date', label: 'Date', render: displayDate },
      { key: 'slotTime', label: 'Time', render: displayTime },
      { key: 'patientName', label: 'Patient' },
      { key: 'doctorName', label: 'Doctor' },
      {
        key: 'status',
        label: 'Status',
        render: (value) => <StatusBadge status={value} />,
      },
    ],
  },
  prescriptions: {
    endpoint: '/admin/prescriptions',
    title: 'Prescriptions',
    description: 'Review prescriptions written for completed visits.',
    statuses: ['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
    emptyDescription: 'Prescriptions will appear here when doctors write them.',
    columns: [
      { key: 'id', label: 'Rx ID', render: (value) => `#${value}` },
      { key: 'patientName', label: 'Patient' },
      { key: 'doctorName', label: 'Doctor' },
      {
        key: 'appointmentDate',
        label: 'Visit date',
        render: (_, prescription) =>
          displayDate(prescription.appointment?.date),
      },
      {
        key: 'medicineCount',
        label: 'Medicines',
      },
      {
        key: 'appointmentStatus',
        label: 'Visit status',
        render: (_, prescription) => (
          <StatusBadge status={prescription.appointment?.status} />
        ),
      },
    ],
  },
  orders: {
    endpoint: '/admin/orders',
    title: 'Orders',
    description: 'Review medicine orders across the pharmacy.',
    statuses: ['PENDING', 'DELIVERED', 'CANCELLED'],
    emptyDescription: 'Medicine orders will appear here after checkout.',
    columns: [
      { key: 'id', label: 'Order ID', render: (value) => `#${value}` },
      { key: 'patientName', label: 'Patient' },
      {
        key: 'createdAt',
        label: 'Date',
        render: (value) => displayDate(value),
      },
      {
        key: 'totalAmount',
        label: 'Total',
        render: (value) => formatCurrency(value),
      },
      { key: 'itemCount', label: 'Items' },
      {
        key: 'status',
        label: 'Status',
        render: (value) => <StatusBadge status={value} />,
      },
    ],
  },
}

export default function AdminRecordsPage({ type }) {
  const config = RECORD_CONFIG[type]
  const [records, setRecords] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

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
      .get(config.endpoint, {
        params: {
          page,
          limit: PAGE_SIZE,
          search: search || undefined,
          status: status || undefined,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setRecords(data.data)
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
            `Unable to load ${config.title.toLowerCase()}.`,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [config.endpoint, config.title, page, search, status, retry])

  function changePage(nextPage) {
    setPage(Math.max(1, Math.min(totalPages || 1, nextPage)))
  }

  return (
    <section className="admin-records-page">
      <header className="page-heading admin-page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>{config.title}</h1>
          <p>{config.description}</p>
        </div>
      </header>

      <div className="admin-records-filters">
        <SearchBar
          value={searchValue}
          onChange={setSearchValue}
          placeholder={`Search ${config.title.toLowerCase()}`}
          label={`Search ${config.title.toLowerCase()}`}
        />
        <Select
          id={`admin-${type}-status`}
          label="Status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
        >
          <option value="">All statuses</option>
          {config.statuses.map((value) => (
            <option value={value} key={value}>
              {value.replace(/_/g, ' ')}
            </option>
          ))}
        </Select>
      </div>

      {error ? (
        <ErrorState
          title={`Couldn't load ${config.title.toLowerCase()}`}
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loading ? (
        <div className="admin-records-skeleton"><Skeleton rows={5} /></div>
      ) : records.length ? (
        <>
          <DataTable columns={config.columns} rows={records} rowKey="id" />
          <div className="admin-records-pagination">
            <span>{total} records</span>
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={changePage}
            />
          </div>
        </>
      ) : (
        <EmptyState
          title={search || status ? `No matching ${config.title.toLowerCase()}` : `No ${config.title.toLowerCase()} found`}
          description={config.emptyDescription}
        />
      )}
    </section>
  )
}
