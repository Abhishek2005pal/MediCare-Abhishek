import { useEffect, useState } from 'react'
import api from '../api/axios'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import { Skeleton } from '../components/Spinner'
import useToast from '../hooks/useToast'

const PAGE_SIZE = 10

function ActiveBadge({ isActive }) {
  return (
    <span className={`status-badge ${isActive ? 'status-positive' : 'status-muted'}`}>
      {isActive ? 'Active' : 'Inactive'}
    </span>
  )
}

export default function AdminPatientsPage() {
  const toast = useToast()
  const [patients, setPatients] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [patientToChange, setPatientToChange] = useState(null)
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
      .get('/admin/patients', {
        params: { page, limit: PAGE_SIZE, search: search || undefined },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setPatients(data.data)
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
            'Unable to load patients.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, search, retry])

  async function updatePatientStatus() {
    if (!patientToChange) return
    setUpdating(true)

    try {
      await api.patch(`/admin/patients/${patientToChange.id}/status`, {
        isActive: !patientToChange.isActive,
      })
      toast({
        type: 'success',
        message: `Patient ${patientToChange.isActive ? 'deactivated' : 'activated'}.`,
      })
      setPatientToChange(null)
      setRetry((value) => value + 1)
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to update patient status.',
      })
    } finally {
      setUpdating(false)
    }
  }

  function changePage(nextPage) {
    setPage(Math.max(1, Math.min(totalPages || 1, nextPage)))
  }

  return (
    <section className="admin-records-page">
      <header className="page-heading admin-page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Patients</h1>
          <p>Review patient accounts and access status.</p>
        </div>
      </header>

      <SearchBar
        value={searchValue}
        onChange={setSearchValue}
        placeholder="Search name, email or phone"
        label="Search patients"
      />

      {error ? (
        <ErrorState
          title="Couldn't load patients"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loading ? (
        <div className="admin-records-skeleton"><Skeleton rows={5} /></div>
      ) : patients.length ? (
        <>
          <DataTable
            columns={[
              { key: 'name', label: 'Name' },
              { key: 'email', label: 'Email' },
              { key: 'phone', label: 'Phone' },
              {
                key: 'isActive',
                label: 'Status',
                render: (value) => <ActiveBadge isActive={value} />,
              },
              {
                key: 'actions',
                label: '',
                render: (_, patient) => (
                  <Button
                    type="button"
                    variant={patient.isActive ? 'danger' : 'outline'}
                    onClick={() => setPatientToChange(patient)}
                  >
                    {patient.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                ),
              },
            ]}
            rows={patients}
            rowKey="id"
          />
          <div className="admin-records-pagination">
            <span>{total} patients</span>
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={changePage}
            />
          </div>
        </>
      ) : (
        <EmptyState
          title={search ? 'No matching patients' : 'No patients found'}
          description="Patients will appear here after registering."
        />
      )}

      <ConfirmDialog
        open={Boolean(patientToChange)}
        onCancel={() => !updating && setPatientToChange(null)}
        onConfirm={updatePatientStatus}
        title={`${patientToChange?.isActive ? 'Deactivate' : 'Activate'} patient?`}
        message={
          patientToChange?.isActive
            ? 'The patient account will be deactivated. Historical records will be retained.'
            : 'The patient will be able to sign in and use their account again.'
        }
        confirmLabel={patientToChange?.isActive ? 'Deactivate' : 'Activate'}
        loading={updating}
      />
    </section>
  )
}
