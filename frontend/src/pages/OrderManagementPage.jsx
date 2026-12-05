import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { useSearchParams } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import Select from '../components/Select'
import StatusBadge from '../components/StatusBadge'
import { Skeleton } from '../components/Spinner'
import useToast from '../hooks/useToast'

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

function OrderDetail({ order, onMarkDelivered, onCancel, updating, readOnly }) {
  return (
    <div className="managed-order-detail">
      <div className="managed-order-summary">
        <div>
          <span>Patient</span>
          <strong>{order.patientName || '—'}</strong>
        </div>
        <div>
          <span>Placed</span>
          <strong>{displayDate(order.createdAt)}</strong>
        </div>
        <div>
          <span>Status</span>
          <StatusBadge status={order.status} />
        </div>
        <div>
          <span>Total</span>
          <strong>{formatCurrency(order.totalAmount)}</strong>
        </div>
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
      {!readOnly && order.status === 'PENDING' && (
        <div className="managed-order-actions">
          <Button
            type="button"
            onClick={() => onMarkDelivered(order.id)}
            disabled={updating}
          >
            {updating ? 'Updating…' : 'Mark Delivered'}
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => onCancel(order)}
            disabled={updating}
          >
            Cancel
          </Button>
        </div>
      )}
    </div>
  )
}

export default function OrderManagementPage({ readOnly = false }) {
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [orders, setOrders] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(() => {
    const value = searchParams.get('status')
    return ['PENDING', 'DELIVERED', 'CANCELLED'].includes(value) ? value : ''
  })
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
  const [orderToCancel, setOrderToCancel] = useState(null)
  const [changingOrderId, setChangingOrderId] = useState(null)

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
          status: status || undefined,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setOrders(data.data)
        setTotalPages(data.totalPages)
        setTotal(data.total)
        if (data.totalPages > 0 && page > data.totalPages) {
          setPage(data.totalPages)
        }
      })
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message || 'Unable to load orders.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, search, status, retry])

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

  function changeStatus(value) {
    setStatus(value)
    setPage(1)
    const next = new URLSearchParams(searchParams)
    if (value) next.set('status', value)
    else next.delete('status')
    setSearchParams(next, { replace: true })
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

  async function updateOrderStatus(orderId, nextStatus) {
    setChangingOrderId(Number(orderId))

    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, {
        status: nextStatus,
      })
      setSelectedOrder((current) =>
        current?.id === Number(orderId) ? data.order : current,
      )
      setOrderToCancel(null)
      toast({
        type: 'success',
        message:
          nextStatus === 'DELIVERED'
            ? `Order #${orderId} marked delivered.`
            : `Order #${orderId} cancelled and stock restored.`,
      })
      setRetry((value) => value + 1)
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to update this order.',
      })
    } finally {
      setChangingOrderId(null)
    }
  }

  return (
    <section className="order-management-page">
      <header className="page-heading management-page-heading">
        <div>
          <p className="eyebrow">{readOnly ? 'Administration' : 'Pharmacy operations'}</p>
          <h1>Orders</h1>
          <p>
            {readOnly
              ? 'Review medicine orders across the pharmacy.'
              : 'Review and fulfil medicine orders.'}
          </p>
        </div>
      </header>

      <div className="management-filters orders-management-filters">
        <SearchBar
          value={searchValue}
          onChange={setSearchValue}
          placeholder="Search patient or medicine"
          label="Search orders"
        />
        <Select
          id="management-order-status"
          label="Status"
          value={status}
          onChange={(event) => changeStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="DELIVERED">Delivered</option>
          <option value="CANCELLED">Cancelled</option>
        </Select>
      </div>

      {error ? (
        <ErrorState
          title="Couldn't load orders"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loading ? (
        <div className="management-table-skeleton"><Skeleton rows={5} /></div>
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
                key: 'patientName',
                label: 'Patient',
                render: (value) => value || '—',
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
                label: 'Actions',
                render: (_, order) => (
                  <div className="management-row-actions">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openOrder(order.id)}
                    >
                      Details
                    </Button>
                    {!readOnly && order.status === 'PENDING' && (
                      <>
                        <Button
                          type="button"
                          onClick={() =>
                            updateOrderStatus(order.id, 'DELIVERED')
                          }
                          disabled={changingOrderId === Number(order.id)}
                        >
                          {changingOrderId === Number(order.id)
                            ? 'Updating…'
                            : 'Mark Delivered'}
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          onClick={() => setOrderToCancel(order)}
                          disabled={changingOrderId === Number(order.id)}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                ),
              },
            ]}
            rows={orders}
            rowKey="id"
          />
          <div className="management-pagination">
            <span>{total} orders</span>
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={changePage}
            />
          </div>
        </>
      ) : (
        <EmptyState
          title={search || status ? 'No matching orders' : 'No orders found'}
          description="Orders will appear here when patients check out."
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
          <OrderDetail
            order={selectedOrder}
            onMarkDelivered={(id) => updateOrderStatus(id, 'DELIVERED')}
            onCancel={setOrderToCancel}
            updating={changingOrderId === Number(selectedOrder.id)}
            readOnly={readOnly}
          />
        ) : null}
      </Modal>

      {!readOnly && (
        <ConfirmDialog
          open={Boolean(orderToCancel)}
          onCancel={() => !changingOrderId && setOrderToCancel(null)}
          onConfirm={() => updateOrderStatus(orderToCancel.id, 'CANCELLED')}
          title="Cancel pending order?"
          message="Cancelling this pending order will restore its medicine stock."
          confirmLabel="Cancel order"
          loading={changingOrderId === Number(orderToCancel?.id)}
        />
      )}
    </section>
  )
}
