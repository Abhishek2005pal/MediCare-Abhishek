import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import api from '../api/axios'
import Button from '../components/Button'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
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
  return isValid(date) ? format(date, 'MMM d, yyyy · h:mm a') : value
}

function OrderDetails({ order }) {
  return (
    <div className="order-detail-content">
      <div className="order-detail-summary">
        <div>
          <span>Placed</span>
          <strong>{displayDate(order.createdAt)}</strong>
        </div>
        <div>
          <span>Status</span>
          <StatusBadge status={order.status} />
        </div>
        <div>
          <span>Order total</span>
          <strong>{formatCurrency(order.totalAmount)}</strong>
        </div>
        {order.prescriptionId && (
          <div>
            <span>Prescription</span>
            <strong>#{order.prescriptionId}</strong>
          </div>
        )}
      </div>
      <DataTable
        columns={[
          {
            key: 'medicineName',
            label: 'Medicine',
            render: (value) => value || 'Medicine unavailable',
          },
          { key: 'qty', label: 'Quantity' },
          {
            key: 'unitPrice',
            label: 'Unit price',
            render: (value) => formatCurrency(value),
          },
          {
            key: 'lineTotal',
            label: 'Line total',
            render: (_, item) =>
              formatCurrency(
                (Math.round(Number(item.unitPrice) * 100) * item.qty) / 100,
              ),
          },
        ]}
        rows={order.items}
        rowKey="id"
        emptyTitle="No order items"
        emptyDescription="This order does not contain any items."
      />
    </div>
  )
}

export default function PatientOrdersPage() {
  const [orders, setOrders] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [detailRetry, setDetailRetry] = useState(0)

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
      .get('/orders', {
        params: {
          page,
          limit: PAGE_SIZE,
          search: search || undefined,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setOrders(data.data)
        setTotalPages(data.totalPages)
        setTotal(data.total)
      })
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message || 'Unable to load your orders.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, search, retry])

  useEffect(() => {
    if (!detailOpen || !selectedOrderId) return undefined

    const controller = new AbortController()
    setDetailLoading(true)
    setDetailError('')
    setSelectedOrder(null)

    api
      .get(`/orders/${selectedOrderId}`, { signal: controller.signal })
      .then(({ data }) => setSelectedOrder(data.order))
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setDetailError(
          requestError.response?.data?.message ||
            'Unable to load order details.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false)
      })

    return () => controller.abort()
  }, [detailOpen, selectedOrderId, detailRetry])

  function changePage(nextPage) {
    setPage(Math.max(1, Math.min(totalPages || 1, nextPage)))
  }

  function openOrder(orderId) {
    setSelectedOrderId(Number(orderId))
    setDetailOpen(true)
  }

  function closeDetails() {
    setDetailOpen(false)
    setSelectedOrderId(null)
    setSelectedOrder(null)
    setDetailError('')
  }

  return (
    <section className="patient-orders-page">
      <header className="page-heading orders-heading">
        <div>
          <p className="eyebrow">Pharmacy activity</p>
          <h1>My Orders</h1>
          <p>Track medicines you have ordered from the pharmacy.</p>
        </div>
        <SearchBar
          value={searchValue}
          onChange={setSearchValue}
          placeholder="Search orders or medicines"
          label="Search orders"
        />
      </header>

      {error ? (
        <ErrorState
          title="Couldn't load orders"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loading ? (
        <div className="orders-table-skeleton">
          <Skeleton rows={5} />
        </div>
      ) : orders.length ? (
        <>
          <DataTable
            columns={[
              {
                key: 'id',
                label: 'Order ID',
                render: (value) => `#${value}`,
              },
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
              {
                key: 'status',
                label: 'Status',
                render: (value) => <StatusBadge status={value} />,
              },
              {
                key: 'actions',
                label: '',
                render: (_, order) => (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openOrder(order.id)}
                  >
                    View details
                  </Button>
                ),
              },
            ]}
            rows={orders}
            rowKey="id"
          />
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={changePage}
          />
        </>
      ) : (
        <EmptyState
          title={search ? 'No matching orders' : 'No orders yet'}
          description={
            search
              ? 'Try another order or medicine search.'
              : 'Your pharmacy orders will appear here after checkout.'
          }
        />
      )}

      <Modal
        open={detailOpen}
        onClose={closeDetails}
        title={`Order #${selectedOrderId || ''}`}
        size="large"
      >
        {detailLoading ? (
          <Skeleton rows={5} />
        ) : detailError ? (
          <ErrorState
            title="Couldn't load order details"
            message={detailError}
            onRetry={() => setDetailRetry((value) => value + 1)}
          />
        ) : selectedOrder ? (
          <OrderDetails order={selectedOrder} />
        ) : null}
      </Modal>
    </section>
  )
}
