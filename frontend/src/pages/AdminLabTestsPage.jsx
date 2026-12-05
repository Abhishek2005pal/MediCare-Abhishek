import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { format, isValid, parseISO } from 'date-fns'
import api from '../api/axios'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Input from '../components/Input'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import Select from '../components/Select'
import StatusBadge from '../components/StatusBadge'
import { Skeleton } from '../components/Spinner'
import useToast from '../hooks/useToast'

const PAGE_SIZE = 10
const NEXT_BOOKING_STATUS = {
  BOOKED: 'SAMPLE_COLLECTED',
  SAMPLE_COLLECTED: 'REPORT_READY',
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

function formatBookingDate(value) {
  if (!value) return '—'
  const parsed = parseISO(value)
  return isValid(parsed) ? format(parsed, 'MMM d, yyyy') : value
}

function TestEditorModal({ open, test, onClose, onSave, saving }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      description: '',
      price: '',
      turnaroundHours: '',
    },
  })

  useEffect(() => {
    if (!open) return
    reset({
      name: test?.name || '',
      description: test?.description || '',
      price: test?.price ?? '',
      turnaroundHours: test?.turnaroundHours ?? '',
    })
  }, [open, test, reset])

  async function submit(values) {
    await onSave({
      name: values.name.trim(),
      description: values.description.trim() || null,
      price: Number(values.price),
      turnaroundHours: Number(values.turnaroundHours),
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={test ? 'Edit lab test' : 'Add lab test'}
      size="medium"
    >
      <form className="lab-test-editor-form" onSubmit={handleSubmit(submit)} noValidate>
        <Input
          label="Test name"
          maxLength="150"
          error={errors.name?.message}
          disabled={saving}
          {...register('name', {
            required: 'Test name is required.',
            validate: (value) => value.trim().length > 0 || 'Test name is required.',
            maxLength: {
              value: 150,
              message: 'Test name must be 150 characters or fewer.',
            },
          })}
        />
        <label className="lab-test-textarea">
          <span>Description</span>
          <textarea
            rows="3"
            maxLength="5000"
            disabled={saving}
            className={errors.description ? 'form-control form-control-error' : 'form-control'}
            aria-invalid={Boolean(errors.description)}
            {...register('description', {
              maxLength: {
                value: 5000,
                message: 'Description must be 5000 characters or fewer.',
              },
            })}
          />
          {errors.description?.message && (
            <span className="field-error">{errors.description.message}</span>
          )}
        </label>
        <div className="lab-test-editor-numbers">
          <Input
            label="Price (₹)"
            type="number"
            min="0"
            step="0.01"
            error={errors.price?.message}
            disabled={saving}
            {...register('price', {
              required: 'Price is required.',
              setValueAs: (value) => value === '' ? undefined : Number(value),
              validate: (value) =>
                (Number.isFinite(value) && value >= 0) ||
                'Price must be at least 0.',
            })}
          />
          <Input
            label="Turnaround (hours)"
            type="number"
            min="1"
            step="1"
            error={errors.turnaroundHours?.message}
            disabled={saving}
            {...register('turnaroundHours', {
              required: 'Turnaround hours are required.',
              setValueAs: (value) => value === '' ? undefined : Number(value),
              validate: (value) =>
                (Number.isInteger(value) && value >= 1) ||
                'Turnaround must be a whole number of at least 1 hour.',
            })}
          />
        </div>
        <div className="modal-actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Close
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : test ? 'Save changes' : 'Create test'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function AdminLabTestsPage() {
  const toast = useToast()
  const [bookings, setBookings] = useState([])
  const [bookingSearchValue, setBookingSearchValue] = useState('')
  const [bookingSearch, setBookingSearch] = useState('')
  const [bookingStatus, setBookingStatus] = useState('')
  const [bookingPage, setBookingPage] = useState(1)
  const [bookingTotalPages, setBookingTotalPages] = useState(0)
  const [bookingTotal, setBookingTotal] = useState(0)
  const [bookingsLoading, setBookingsLoading] = useState(true)
  const [bookingsError, setBookingsError] = useState('')
  const [bookingsRetry, setBookingsRetry] = useState(0)
  const [bookingToAdvance, setBookingToAdvance] = useState(null)
  const [updatingBookingId, setUpdatingBookingId] = useState(null)

  const [tests, setTests] = useState([])
  const [testSearchValue, setTestSearchValue] = useState('')
  const [testSearch, setTestSearch] = useState('')
  const [testPage, setTestPage] = useState(1)
  const [testTotalPages, setTestTotalPages] = useState(0)
  const [testTotal, setTestTotal] = useState(0)
  const [testsLoading, setTestsLoading] = useState(true)
  const [testsError, setTestsError] = useState('')
  const [testsRetry, setTestsRetry] = useState(0)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingTest, setEditingTest] = useState(null)
  const [savingTest, setSavingTest] = useState(false)
  const [testToDelete, setTestToDelete] = useState(null)
  const [deletingTestId, setDeletingTestId] = useState(null)

  useEffect(() => {
    if (bookingSearchValue.trim() === bookingSearch) return undefined

    const timer = window.setTimeout(() => {
      setBookingSearch(bookingSearchValue.trim())
      setBookingPage(1)
    }, 300)

    return () => window.clearTimeout(timer)
  }, [bookingSearchValue, bookingSearch])

  useEffect(() => {
    if (testSearchValue.trim() === testSearch) return undefined

    const timer = window.setTimeout(() => {
      setTestSearch(testSearchValue.trim())
      setTestPage(1)
    }, 300)

    return () => window.clearTimeout(timer)
  }, [testSearchValue, testSearch])

  useEffect(() => {
    const controller = new AbortController()
    setBookingsLoading(true)
    setBookingsError('')

    api
      .get('/lab-bookings', {
        params: {
          page: bookingPage,
          limit: PAGE_SIZE,
          search: bookingSearch || undefined,
          status: bookingStatus || undefined,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setBookings(data.data)
        setBookingTotal(data.total)
        setBookingTotalPages(data.totalPages)
        if (data.totalPages > 0 && bookingPage > data.totalPages) {
          setBookingPage(data.totalPages)
        }
      })
      .catch((error) => {
        if (error.code === 'ERR_CANCELED') return
        setBookingsError(
          error.response?.data?.message || 'Unable to load lab bookings.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setBookingsLoading(false)
      })

    return () => controller.abort()
  }, [bookingPage, bookingSearch, bookingStatus, bookingsRetry])

  useEffect(() => {
    const controller = new AbortController()
    setTestsLoading(true)
    setTestsError('')

    api
      .get('/lab-tests', {
        params: {
          page: testPage,
          limit: PAGE_SIZE,
          search: testSearch || undefined,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setTests(data.data)
        setTestTotal(data.total)
        setTestTotalPages(data.totalPages)
        if (data.totalPages > 0 && testPage > data.totalPages) {
          setTestPage(data.totalPages)
        }
      })
      .catch((error) => {
        if (error.code === 'ERR_CANCELED') return
        setTestsError(error.response?.data?.message || 'Unable to load lab tests.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setTestsLoading(false)
      })

    return () => controller.abort()
  }, [testPage, testSearch, testsRetry])

  function changeBookingPage(nextPage) {
    setBookingPage(Math.max(1, Math.min(bookingTotalPages || 1, nextPage)))
  }

  function changeTestPage(nextPage) {
    setTestPage(Math.max(1, Math.min(testTotalPages || 1, nextPage)))
  }

  async function advanceBookingStatus() {
    if (!bookingToAdvance) return
    const status = NEXT_BOOKING_STATUS[bookingToAdvance.status]
    if (!status) return

    setUpdatingBookingId(Number(bookingToAdvance.id))
    try {
      await api.patch(`/lab-bookings/${bookingToAdvance.id}/status`, { status })
      toast({
        type: 'success',
        message: `Booking #${bookingToAdvance.id} updated to ${status.replace(/_/g, ' ')}.`,
      })
      setBookingToAdvance(null)
      setBookingsRetry((value) => value + 1)
    } catch (error) {
      toast({
        type: 'error',
        message: error.response?.data?.message || 'Unable to update lab booking.',
      })
    } finally {
      setUpdatingBookingId(null)
    }
  }

  async function saveTest(values) {
    setSavingTest(true)
    try {
      if (editingTest) {
        await api.put(`/lab-tests/${editingTest.id}`, values)
        toast({ type: 'success', message: 'Lab test updated successfully.' })
      } else {
        await api.post('/lab-tests', values)
        toast({ type: 'success', message: 'Lab test created successfully.' })
      }
      setEditorOpen(false)
      setEditingTest(null)
      setTestsRetry((value) => value + 1)
    } catch (error) {
      toast({
        type: 'error',
        message: error.response?.data?.message || 'Unable to save lab test.',
      })
    } finally {
      setSavingTest(false)
    }
  }

  async function deleteTest() {
    if (!testToDelete) return
    setDeletingTestId(Number(testToDelete.id))
    try {
      await api.delete(`/lab-tests/${testToDelete.id}`)
      toast({ type: 'success', message: 'Lab test deleted successfully.' })
      setTestToDelete(null)
      setTestsRetry((value) => value + 1)
    } catch (error) {
      toast({
        type: 'error',
        message: error.response?.data?.message || 'Unable to delete lab test.',
      })
    } finally {
      setDeletingTestId(null)
    }
  }

  function openCreateTest() {
    setEditingTest(null)
    setEditorOpen(true)
  }

  function openEditTest(test) {
    setEditingTest(test)
    setEditorOpen(true)
  }

  function closeEditor() {
    if (savingTest) return
    setEditorOpen(false)
    setEditingTest(null)
  }

  const nextStatus = bookingToAdvance
    ? NEXT_BOOKING_STATUS[bookingToAdvance.status]
    : null

  return (
    <section className="lab-tests-page admin-lab-tests-page">
      <header className="page-heading admin-page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Lab Tests</h1>
          <p>Manage the test catalogue and patient booking progress.</p>
        </div>
        <Button type="button" onClick={openCreateTest}>
          Add lab test
        </Button>
      </header>

      <section className="lab-list-panel admin-lab-section">
        <header className="lab-section-heading">
          <div>
            <h2>Bookings</h2>
            <p>Advance each booking through its required collection stages.</p>
          </div>
          <span className="lab-list-total">{bookingTotal} bookings</span>
        </header>
        <div className="admin-lab-booking-filters">
          <SearchBar
            value={bookingSearchValue}
            onChange={setBookingSearchValue}
            placeholder="Search patient or test"
            label="Search lab bookings"
          />
          <Select
            id="admin-lab-booking-status"
            label="Status"
            value={bookingStatus}
            onChange={(event) => {
              setBookingStatus(event.target.value)
              setBookingPage(1)
            }}
          >
            <option value="">All statuses</option>
            <option value="BOOKED">Booked</option>
            <option value="SAMPLE_COLLECTED">Sample collected</option>
            <option value="REPORT_READY">Report ready</option>
          </Select>
        </div>
        {bookingsError ? (
          <ErrorState
            title="Couldn't load lab bookings"
            message={bookingsError}
            onRetry={() => setBookingsRetry((value) => value + 1)}
          />
        ) : bookingsLoading ? (
          <div className="lab-list-skeleton"><Skeleton rows={5} /></div>
        ) : bookings.length ? (
          <>
            <DataTable
              columns={[
                { key: 'patientName', label: 'Patient' },
                { key: 'labTestName', label: 'Test' },
                {
                  key: 'bookingDate',
                  label: 'Date',
                  render: formatBookingDate,
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (status) => <StatusBadge status={status} />,
                },
                {
                  key: 'actions',
                  label: 'Next step',
                  render: (_, booking) => {
                    const targetStatus = NEXT_BOOKING_STATUS[booking.status]
                    return targetStatus ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={updatingBookingId === Number(booking.id)}
                        onClick={() => setBookingToAdvance(booking)}
                      >
                        {updatingBookingId === Number(booking.id)
                          ? 'Updating…'
                          : targetStatus === 'SAMPLE_COLLECTED'
                            ? 'Mark sample collected'
                            : 'Mark report ready'}
                      </Button>
                    ) : (
                      <span className="lab-final-status">Complete</span>
                    )
                  },
                },
              ]}
              rows={bookings}
            />
            <div className="lab-list-pagination">
              <Pagination
                page={bookingPage}
                totalPages={bookingTotalPages}
                onPageChange={changeBookingPage}
              />
            </div>
          </>
        ) : (
          <EmptyState
            title={bookingSearch || bookingStatus ? 'No matching bookings' : 'No lab bookings'}
            description="Patient and doctor lab bookings will appear here."
          />
        )}
      </section>

      <section className="lab-list-panel admin-lab-section">
        <header className="lab-section-heading">
          <div>
            <h2>Test catalogue</h2>
            <p>Maintain available tests and their current prices.</p>
          </div>
          <span className="lab-list-total">{testTotal} tests</span>
        </header>
        <div className="lab-list-toolbar">
          <SearchBar
            value={testSearchValue}
            onChange={setTestSearchValue}
            placeholder="Search tests"
            label="Search lab test catalogue"
          />
        </div>
        {testsError ? (
          <ErrorState
            title="Couldn't load lab tests"
            message={testsError}
            onRetry={() => setTestsRetry((value) => value + 1)}
          />
        ) : testsLoading ? (
          <div className="lab-list-skeleton"><Skeleton rows={5} /></div>
        ) : tests.length ? (
          <>
            <DataTable
              columns={[
                { key: 'name', label: 'Test' },
                {
                  key: 'description',
                  label: 'Description',
                  render: (value) => value || '—',
                },
                {
                  key: 'price',
                  label: 'Price',
                  render: (value) => formatCurrency(value),
                },
                {
                  key: 'turnaroundHours',
                  label: 'Turnaround',
                  render: (value) => `${value} hours`,
                },
                {
                  key: 'actions',
                  label: 'Actions',
                  render: (_, test) => (
                    <div className="lab-test-actions">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => openEditTest(test)}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => setTestToDelete(test)}
                        disabled={deletingTestId === Number(test.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  ),
                },
              ]}
              rows={tests}
            />
            <div className="lab-list-pagination">
              <Pagination
                page={testPage}
                totalPages={testTotalPages}
                onPageChange={changeTestPage}
              />
            </div>
          </>
        ) : (
          <EmptyState
            title={testSearch ? 'No matching tests' : 'No lab tests'}
            description="Add a test to make it available for booking."
            action={<Button type="button" onClick={openCreateTest}>Add lab test</Button>}
          />
        )}
      </section>

      <TestEditorModal
        open={editorOpen}
        test={editingTest}
        onClose={closeEditor}
        onSave={saveTest}
        saving={savingTest}
      />
      <ConfirmDialog
        open={Boolean(testToDelete)}
        onCancel={() => !deletingTestId && setTestToDelete(null)}
        onConfirm={deleteTest}
        title="Delete lab test?"
        message="This test will no longer be available. Existing bookings prevent deletion."
        confirmLabel="Delete test"
        loading={deletingTestId === Number(testToDelete?.id)}
      />
      <ConfirmDialog
        open={Boolean(bookingToAdvance)}
        onCancel={() => !updatingBookingId && setBookingToAdvance(null)}
        onConfirm={advanceBookingStatus}
        title={nextStatus === 'REPORT_READY' ? 'Mark report ready?' : 'Mark sample collected?'}
        message={
          nextStatus === 'REPORT_READY'
            ? 'The booking will be marked Report Ready and a report will become downloadable.'
            : 'Confirm that the sample has been collected for this booking.'
        }
        confirmLabel={nextStatus === 'REPORT_READY' ? 'Mark report ready' : 'Mark sample collected'}
        loading={updatingBookingId === Number(bookingToAdvance?.id)}
      />
    </section>
  )
}
