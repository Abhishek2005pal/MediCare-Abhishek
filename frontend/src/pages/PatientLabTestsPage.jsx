import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { format, isValid, parseISO } from 'date-fns'
import api from '../api/axios'
import Button from '../components/Button'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Input from '../components/Input'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import StatusBadge from '../components/StatusBadge'
import { Skeleton } from '../components/Spinner'
import useToast from '../hooks/useToast'

const PAGE_SIZE = 10
const BOOKING_STEPS = [
  ['BOOKED', 'Booked'],
  ['SAMPLE_COLLECTED', 'Sample Collected'],
  ['REPORT_READY', 'Report Ready'],
]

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

function readErrorMessage(error) {
  const data = error.response?.data
  if (data instanceof Blob) {
    return data.text().then((text) => {
      try {
        return JSON.parse(text).message || 'Unable to download the report.'
      } catch {
        return 'Unable to download the report.'
      }
    })
  }
  return Promise.resolve(data?.message || 'Unable to download the report.')
}

function BookingStepper({ status }) {
  const activeIndex = BOOKING_STEPS.findIndex(([value]) => value === status)

  return (
    <ol className="lab-booking-stepper" aria-label="Lab booking status">
      {BOOKING_STEPS.map(([value, label], index) => (
        <li
          key={value}
          className={[
            'lab-booking-step',
            index < activeIndex ? 'lab-booking-step-complete' : '',
            index === activeIndex ? 'lab-booking-step-current' : '',
          ].filter(Boolean).join(' ')}
          aria-current={index === activeIndex ? 'step' : undefined}
        >
          <span className="lab-booking-step-marker" aria-hidden="true">
            {index < activeIndex ? '✓' : index + 1}
          </span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  )
}

export default function PatientLabTestsPage() {
  const toast = useToast()
  const [activeTab, setActiveTab] = useState('tests')
  const [tests, setTests] = useState([])
  const [testSearchValue, setTestSearchValue] = useState('')
  const [testSearch, setTestSearch] = useState('')
  const [testPage, setTestPage] = useState(1)
  const [testTotalPages, setTestTotalPages] = useState(0)
  const [testTotal, setTestTotal] = useState(0)
  const [testsLoading, setTestsLoading] = useState(true)
  const [testsError, setTestsError] = useState('')
  const [testsRetry, setTestsRetry] = useState(0)
  const [bookings, setBookings] = useState([])
  const [bookingSearchValue, setBookingSearchValue] = useState('')
  const [bookingSearch, setBookingSearch] = useState('')
  const [bookingPage, setBookingPage] = useState(1)
  const [bookingTotalPages, setBookingTotalPages] = useState(0)
  const [bookingTotal, setBookingTotal] = useState(0)
  const [bookingsLoading, setBookingsLoading] = useState(true)
  const [bookingsError, setBookingsError] = useState('')
  const [bookingsRetry, setBookingsRetry] = useState(0)
  const [bookingTest, setBookingTest] = useState(null)
  const [bookingSaving, setBookingSaving] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ defaultValues: { bookingDate: '' } })

  useEffect(() => {
    if (testSearchValue.trim() === testSearch) return undefined

    const timer = window.setTimeout(() => {
      setTestSearch(testSearchValue.trim())
      setTestPage(1)
    }, 300)

    return () => window.clearTimeout(timer)
  }, [testSearchValue, testSearch])

  useEffect(() => {
    if (bookingSearchValue.trim() === bookingSearch) return undefined

    const timer = window.setTimeout(() => {
      setBookingSearch(bookingSearchValue.trim())
      setBookingPage(1)
    }, 300)

    return () => window.clearTimeout(timer)
  }, [bookingSearchValue, bookingSearch])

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
          error.response?.data?.message || 'Unable to load your lab bookings.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setBookingsLoading(false)
      })

    return () => controller.abort()
  }, [bookingPage, bookingSearch, bookingsRetry])

  function openBooking(test) {
    setBookingTest(test)
    reset({ bookingDate: format(new Date(), 'yyyy-MM-dd') })
  }

  function closeBooking() {
    if (bookingSaving) return
    setBookingTest(null)
    reset({ bookingDate: '' })
  }

  async function submitBooking(values) {
    if (!bookingTest) return
    setBookingSaving(true)

    try {
      const { data } = await api.post('/lab-bookings', {
        labTestId: Number(bookingTest.id),
        bookingDate: values.bookingDate,
      })
      toast({
        type: 'success',
        message: `Lab test booked successfully${data.booking?.id ? ` (Booking #${data.booking.id})` : ''}.`,
      })
      setBookingTest(null)
      setBookingPage(1)
      setBookingsRetry((value) => value + 1)
      setActiveTab('bookings')
    } catch (error) {
      toast({
        type: 'error',
        message: error.response?.data?.message || 'Unable to book this lab test.',
      })
    } finally {
      setBookingSaving(false)
    }
  }

  async function downloadReport(booking) {
    setDownloadingId(Number(booking.id))

    try {
      const response = await api.get(`/lab-bookings/${booking.id}/report`, {
        responseType: 'blob',
      })
      const url = window.URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `lab-report-${booking.id}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
    } catch (error) {
      toast({ type: 'error', message: await readErrorMessage(error) })
    } finally {
      setDownloadingId(null)
    }
  }

  function changeTestPage(nextPage) {
    setTestPage(Math.max(1, Math.min(testTotalPages || 1, nextPage)))
  }

  function changeBookingPage(nextPage) {
    setBookingPage(Math.max(1, Math.min(bookingTotalPages || 1, nextPage)))
  }

  const today = format(new Date(), 'yyyy-MM-dd')

  return (
    <section className="lab-tests-page patient-lab-tests-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Patient services</p>
          <h1>Lab Tests</h1>
          <p>Browse available tests and track your bookings.</p>
        </div>
      </header>

      <div className="lab-tabs" role="tablist" aria-label="Lab tests">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tests'}
          className={activeTab === 'tests' ? 'lab-tab lab-tab-active' : 'lab-tab'}
          onClick={() => setActiveTab('tests')}
        >
          Available Tests
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bookings'}
          className={activeTab === 'bookings' ? 'lab-tab lab-tab-active' : 'lab-tab'}
          onClick={() => setActiveTab('bookings')}
        >
          My Bookings
          {bookingTotal > 0 && <span className="lab-tab-count">{bookingTotal}</span>}
        </button>
      </div>

      {activeTab === 'tests' ? (
        <section className="lab-list-panel" role="tabpanel">
          <div className="lab-list-toolbar">
            <SearchBar
              value={testSearchValue}
              onChange={setTestSearchValue}
              placeholder="Search tests"
              label="Search available lab tests"
            />
            <span className="lab-list-total">{testTotal} tests</span>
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
                    label: '',
                    render: (_, test) => (
                      <Button type="button" onClick={() => openBooking(test)}>
                        Book
                      </Button>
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
              title={testSearch ? 'No matching tests' : 'No lab tests available'}
              description="Try another search or check back later."
            />
          )}
        </section>
      ) : (
        <section className="lab-list-panel" role="tabpanel">
          <div className="lab-list-toolbar">
            <SearchBar
              value={bookingSearchValue}
              onChange={setBookingSearchValue}
              placeholder="Search test name"
              label="Search my lab bookings"
            />
            <span className="lab-list-total">{bookingTotal} bookings</span>
          </div>
          {bookingsError ? (
            <ErrorState
              title="Couldn't load your bookings"
              message={bookingsError}
              onRetry={() => setBookingsRetry((value) => value + 1)}
            />
          ) : bookingsLoading ? (
            <div className="lab-list-skeleton"><Skeleton rows={5} /></div>
          ) : bookings.length ? (
            <>
              <DataTable
                columns={[
                  { key: 'labTestName', label: 'Test' },
                  {
                    key: 'bookingDate',
                    label: 'Booking date',
                    render: formatBookingDate,
                  },
                  {
                    key: 'status',
                    label: 'Progress',
                    render: (status) => <BookingStepper status={status} />,
                  },
                  {
                    key: 'report',
                    label: 'Report',
                    render: (_, booking) => (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={
                          booking.status !== 'REPORT_READY' ||
                          downloadingId === Number(booking.id)
                        }
                        onClick={() => downloadReport(booking)}
                      >
                        {downloadingId === Number(booking.id)
                          ? 'Downloading…'
                          : 'Download Report'}
                      </Button>
                    ),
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
              title={bookingSearch ? 'No matching bookings' : 'No lab bookings yet'}
              description="Book an available test to see it here."
              action={
                <Button type="button" onClick={() => setActiveTab('tests')}>
                  Browse available tests
                </Button>
              }
            />
          )}
        </section>
      )}

      <Modal
        open={Boolean(bookingTest)}
        onClose={closeBooking}
        title="Book a lab test"
        size="small"
      >
        {bookingTest && (
          <form
            className="lab-booking-form"
            onSubmit={handleSubmit(submitBooking)}
            noValidate
          >
            <div className="lab-booking-test-summary">
              <strong>{bookingTest.name}</strong>
              <span>{formatCurrency(bookingTest.price)}</span>
            </div>
            <Input
              label="Booking date"
              type="date"
              min={today}
              error={errors.bookingDate?.message}
              disabled={bookingSaving}
              {...register('bookingDate', {
                required: 'Choose a booking date.',
                validate: (value) =>
                  value >= format(new Date(), 'yyyy-MM-dd') ||
                  'Booking date cannot be in the past.',
              })}
            />
            <div className="modal-actions">
              <Button
                type="button"
                variant="outline"
                onClick={closeBooking}
                disabled={bookingSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={bookingSaving}>
                {bookingSaving ? 'Booking…' : 'Confirm booking'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  )
}
