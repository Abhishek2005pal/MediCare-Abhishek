import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../api/axios'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import { Skeleton } from '../components/Spinner'

const PAGE_SIZE = 10

function displayDate(value) {
  if (!value) return '—'
  const date = parseISO(value)
  return isValid(date) ? format(date, 'MMM d, yyyy') : value
}

export default function PatientPrescriptionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const search = searchParams.get('search') || ''
  const [searchValue, setSearchValue] = useState(search)
  const [prescriptions, setPrescriptions] = useState([])
  const [pagination, setPagination] = useState({
    page,
    totalPages: 0,
    total: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    setSearchValue(search)
  }, [search])

  useEffect(() => {
    if (searchValue.trim() === search) return undefined

    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams)
      const trimmed = searchValue.trim()
      if (trimmed) next.set('search', trimmed)
      else next.delete('search')
      next.delete('page')
      if (next.toString() !== searchParams.toString()) {
        setSearchParams(next, { replace: true })
      }
    }, 300)

    return () => window.clearTimeout(timer)
  }, [searchValue, search, searchParams, setSearchParams])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    api
      .get('/prescriptions', {
        params: { page, limit: PAGE_SIZE, search: search || undefined },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setPrescriptions(data.data)
        setPagination({
          page: data.page,
          totalPages: data.totalPages,
          total: data.total,
        })
      })
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message ||
            'Unable to load your prescriptions.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, search, retry])

  function changePage(nextPage) {
    const next = new URLSearchParams(searchParams)
    if (nextPage > 1) next.set('page', String(nextPage))
    else next.delete('page')
    setSearchParams(next)
  }

  return (
    <section className="patient-prescriptions-page">
      <header className="page-heading prescriptions-list-heading">
        <div>
          <p className="eyebrow">Your health records</p>
          <h1>My Prescriptions</h1>
          <p>Review medicine plans shared by your doctors.</p>
        </div>
        <SearchBar
          value={searchValue}
          onChange={setSearchValue}
          placeholder="Search prescriptions"
          label="Search prescriptions"
        />
      </header>

      {error ? (
        <ErrorState
          title="Couldn't load prescriptions"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loading ? (
        <div className="prescriptions-table-skeleton">
          <Skeleton rows={5} />
        </div>
      ) : prescriptions.length ? (
        <>
          <DataTable
            columns={[
              {
                key: 'appointmentDate',
                label: 'Visit date',
                render: (_, prescription) =>
                  displayDate(prescription.appointment?.date),
              },
              {
                key: 'doctorName',
                label: 'Doctor',
                render: (value) => value || '—',
              },
              {
                key: 'medicineCount',
                label: 'Medicines',
                render: (value) => value ?? 0,
              },
              {
                key: 'actions',
                label: '',
                render: (_, prescription) => (
                  <Link
                    className="table-link"
                    to={`/patient/prescriptions/${prescription.id}`}
                  >
                    View details
                  </Link>
                ),
              },
            ]}
            rows={prescriptions}
            rowKey="id"
          />
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={PAGE_SIZE}
            onPageChange={changePage}
          />
        </>
      ) : (
        <EmptyState
          title={search ? 'No matching prescriptions' : 'No prescriptions yet'}
          description={
            search
              ? 'Try another doctor or medicine name.'
              : 'Your prescriptions will appear here after a completed visit.'
          }
        />
      )}
    </section>
  )
}
