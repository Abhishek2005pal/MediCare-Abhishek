import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Input from '../components/Input'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import Select from '../components/Select'
import { Skeleton } from '../components/Spinner'
import useCart from '../hooks/useCart'
import useToast from '../hooks/useToast'

const PAGE_SIZE = 10

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

function medicineUnavailableReason(medicine) {
  if (medicine.flags?.expired) return 'Expired'
  if (Number(medicine.stock) <= 0) return 'Out of stock'
  return ''
}

function MedicineCard({ medicine, quantity, onQuantityChange, onAdd }) {
  const stock = Number(medicine.stock)
  const expired = Boolean(medicine.flags?.expired)
  const outOfStock = stock <= 0
  const unavailableReason = medicineUnavailableReason(medicine)
  const stockClass = outOfStock
    ? 'medicine-stock-out'
    : stock < 10
      ? 'medicine-stock-low'
      : 'medicine-stock-in'
  const stockText = outOfStock
    ? 'Out of stock'
    : stock < 10
      ? `Low stock · ${stock}`
      : `In stock · ${stock}`

  return (
    <article className="medicine-card">
      <div className="medicine-card-top">
        <div className="medicine-card-icon" aria-hidden="true">
          {medicine.name?.trim()?.charAt(0)?.toUpperCase() || 'M'}
        </div>
        <span className={`medicine-stock-badge ${stockClass}`}>{stockText}</span>
      </div>
      <div className="medicine-card-copy">
        <span className="medicine-category">{medicine.category}</span>
        <h2>{medicine.name}</h2>
        {medicine.description && <p>{medicine.description}</p>}
      </div>
      <div className="medicine-card-footer">
        <strong className="medicine-price">{formatCurrency(medicine.price)}</strong>
        {medicine.expiryDate && (
          <span className={expired ? 'medicine-expiry medicine-expired' : 'medicine-expiry'}>
            {expired ? 'Expired' : `Expires ${medicine.expiryDate}`}
          </span>
        )}
        {unavailableReason ? (
          <Button type="button" disabled>
            {unavailableReason}
          </Button>
        ) : (
          <div className="medicine-add-controls">
            <Input
              label={`Quantity for ${medicine.name}`}
              type="number"
              min="1"
              max={stock}
              value={quantity}
              onChange={(event) => onQuantityChange(event.target.value)}
            />
            <Button type="button" onClick={onAdd}>
              Add
            </Button>
          </div>
        )}
      </div>
    </article>
  )
}

function CartPanel({
  items,
  totalCents,
  onQuantityChange,
  onRemove,
  onCheckout,
  checkingOut,
}) {
  if (!items.length) {
    return (
      <EmptyState
        title="Your cart is empty"
        description="Add medicines to your cart to place an order."
      />
    )
  }

  return (
    <div className="pharmacy-cart">
      <div className="pharmacy-cart-items">
        {items.map((item) => (
          <article className="pharmacy-cart-item" key={item.medicineId}>
            <div className="pharmacy-cart-item-copy">
              <strong>{item.name}</strong>
              <span>{formatCurrency(item.price)} each</span>
              {item.stock < item.qty && (
                <small className="field-error">
                  Current listed stock is {item.stock}.
                </small>
              )}
            </div>
            <Input
              label={`Quantity for ${item.name}`}
              type="number"
              min="1"
              max={item.stock}
              value={item.qty}
              onChange={(event) => onQuantityChange(
                item.medicineId,
                event.target.value,
              )}
              disabled={item.stock < 1}
            />
            <strong className="pharmacy-cart-line-total">
              {formatCurrency((Math.round(item.price * 100) * item.qty) / 100)}
            </strong>
            <button
              type="button"
              className="pharmacy-remove-item"
              onClick={() => onRemove(item.medicineId)}
            >
              Remove
            </button>
          </article>
        ))}
      </div>
      <div className="pharmacy-cart-totals">
        <div>
          <span>Subtotal</span>
          <strong>{formatCurrency(totalCents / 100)}</strong>
        </div>
        <div className="pharmacy-cart-total">
          <span>Total</span>
          <strong>{formatCurrency(totalCents / 100)}</strong>
        </div>
      </div>
      <Button
        type="button"
        className="pharmacy-checkout-button"
        onClick={onCheckout}
        disabled={checkingOut || items.some((item) => item.stock < 1)}
      >
        {checkingOut ? 'Placing order…' : 'Checkout'}
      </Button>
    </div>
  )
}

export default function PharmacyPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const cart = useCart()
  const [medicines, setMedicines] = useState([])
  const [categories, setCategories] = useState([])
  const [categoryLoading, setCategoryLoading] = useState(true)
  const [categoryError, setCategoryError] = useState('')
  const [categoryRetry, setCategoryRetry] = useState(0)
  const [category, setCategory] = useState('')
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [total, setTotal] = useState(0)
  const [quantities, setQuantities] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkingOut, setCheckingOut] = useState(false)

  const cartTotal = useMemo(() => cart.totalCents / 100, [cart.totalCents])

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
      .get('/medicines', {
        params: {
          page,
          limit: PAGE_SIZE,
          search: search || undefined,
          category: category || undefined,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setMedicines(data.data)
        setTotalPages(data.totalPages)
        setTotal(data.total)
      })
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message ||
            'Unable to load medicines.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, search, category, retry])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadCategories() {
      setCategoryLoading(true)
      setCategoryError('')

      try {
        const foundCategories = new Set()
        let currentPage = 1
        let pages = 1

        do {
          const { data } = await api.get('/medicines', {
            params: { page: currentPage, limit: 50 },
            signal: controller.signal,
          })
          data.data.forEach((medicine) => {
            if (medicine.category) foundCategories.add(medicine.category)
          })
          pages = data.totalPages
          currentPage += 1
        } while (currentPage <= pages)

        if (active) {
          setCategories([...foundCategories].sort((a, b) => a.localeCompare(b)))
        }
      } catch (requestError) {
        if (!active || requestError.code === 'ERR_CANCELED') return
        setCategoryError(
          requestError.response?.data?.message ||
            'Unable to load medicine categories.',
        )
      } finally {
        if (active) setCategoryLoading(false)
      }
    }

    loadCategories()
    return () => {
      active = false
      controller.abort()
    }
  }, [categoryRetry])

  useEffect(() => {
    const state = location.state
    if (!Array.isArray(state?.items) || !state.items.length) return undefined

    const controller = new AbortController()
    let active = true
    if (state.prescriptionId) {
      cart.setPrescriptionId(Number(state.prescriptionId))
    }

    async function preloadPrescriptionMedicines() {
      const quantitiesByMedicine = new Map()
      state.items.forEach((item) => {
        const medicineId = Number(item.medicineId)
        const prior = quantitiesByMedicine.get(medicineId)
        quantitiesByMedicine.set(medicineId, {
          medicineId,
          name: item.medicineName,
          qty: Number(item.quantity) + (prior?.qty || 0),
        })
      })

      for (const requested of quantitiesByMedicine.values()) {
        if (!requested.name) {
          toast({
            type: 'warning',
            message: 'A prescription medicine name was unavailable; it was skipped.',
          })
          continue
        }

        try {
          const { data } = await api.get('/medicines', {
            params: {
              page: 1,
              limit: 50,
              search: requested.name,
            },
            signal: controller.signal,
          })
          const medicine = data.data.find(
            (item) => Number(item.id) === requested.medicineId,
          )

          if (!medicine) {
            toast({
              type: 'warning',
              message: `${requested.name} is unavailable and was skipped.`,
            })
            continue
          }

          const unavailableReason = medicineUnavailableReason(medicine)
          if (unavailableReason) {
            toast({
              type: 'warning',
              message: `${requested.name} is ${unavailableReason.toLowerCase()} and was skipped.`,
            })
            continue
          }

          const alreadyInCart =
            cart.items.find((item) => item.medicineId === requested.medicineId)
              ?.qty || 0
          const available = Number(medicine.stock) - alreadyInCart
          if (available < 1) {
            toast({
              type: 'warning',
              message: `${requested.name} has no additional stock available and was skipped.`,
            })
            continue
          }

          const quantity = Math.min(requested.qty, available)
          if (quantity < requested.qty) {
            toast({
              type: 'warning',
              message: `Only ${available} left in stock for ${requested.name}; the cart quantity was adjusted.`,
            })
          }

          if (active) cart.addItem(medicine, quantity)
        } catch (requestError) {
          if (!active || requestError.code === 'ERR_CANCELED') return
          toast({
            type: 'warning',
            message:
              requestError.response?.data?.message ||
              `${requested.name} could not be loaded and was skipped.`,
          })
        }
      }

      if (active) {
        navigate(`${location.pathname}${location.search}`, {
          replace: true,
          state: null,
        })
      }
    }

    preloadPrescriptionMedicines()
    return () => {
      active = false
      controller.abort()
    }
  }, [location.key])

  function setMedicineQuantity(medicineId, value, stock) {
    const parsed = Number(value)
    setQuantities((current) => ({
      ...current,
      [medicineId]: Math.max(1, Math.min(stock, Number.isFinite(parsed) ? parsed : 1)),
    }))
  }

  function addMedicine(medicine) {
    const qty = quantities[medicine.id] || 1
    const existing = cart.items.find(
      (item) => item.medicineId === Number(medicine.id),
    )

    if (existing && existing.qty + qty > Number(medicine.stock)) {
      toast({
        type: 'warning',
        message: `Only ${medicine.stock} left in stock.`,
      })
      return
    }

    cart.addItem(medicine, qty)
    toast({ type: 'success', message: `${medicine.name} added to cart.` })
  }

  async function checkout() {
    if (!cart.items.length) return
    setCheckingOut(true)

    try {
      const payload = {
        items: cart.items.map((item) => ({
          medicineId: item.medicineId,
          qty: item.qty,
        })),
        ...(cart.prescriptionId ? { prescriptionId: cart.prescriptionId } : {}),
      }
      const { data } = await api.post('/orders', payload)
      cart.clearCart()
      setCartOpen(false)
      toast({
        type: 'success',
        message: `Order #${data.order.id} placed successfully.`,
      })
      navigate('/patient/orders', { state: { orderId: data.order.id } })
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to place your order.',
      })
      setRetry((value) => value + 1)
    } finally {
      setCheckingOut(false)
    }
  }

  function changePage(nextPage) {
    setPage(Math.max(1, Math.min(totalPages || 1, nextPage)))
  }

  function handleCartQuantityChange(medicineId, value) {
    const item = cart.items.find(
      (cartItem) => cartItem.medicineId === Number(medicineId),
    )
    if (!item || item.stock < 1) return
    cart.updateQuantity(medicineId, value)
  }

  function removeCartItem(medicineId) {
    if (cart.items.length === 1) cart.setPrescriptionId(null)
    cart.removeItem(medicineId)
  }

  return (
    <section className="pharmacy-page">
      <header className="page-heading pharmacy-heading">
        <div>
          <p className="eyebrow">MediCare pharmacy</p>
          <h1>Pharmacy</h1>
          <p>Browse medicines and place an order for home delivery.</p>
        </div>
        <Button type="button" onClick={() => setCartOpen(true)}>
          View Cart ({cart.itemCount}) - {formatCurrency(cartTotal)}
        </Button>
      </header>

      <div className="pharmacy-filters">
        <SearchBar
          value={searchValue}
          onChange={setSearchValue}
          placeholder="Search medicines"
          label="Search medicines"
        />
        <Select
          id="pharmacy-category"
          label="Category"
          value={category}
          onChange={(event) => {
            setCategory(event.target.value)
            setPage(1)
          }}
          disabled={categoryLoading}
          error={categoryError || undefined}
        >
          <option value="">All categories</option>
          {categories.map((medicineCategory) => (
            <option value={medicineCategory} key={medicineCategory}>
              {medicineCategory}
            </option>
          ))}
        </Select>
        {categoryError && (
          <button
            type="button"
            className="text-button pharmacy-category-retry"
            onClick={() => setCategoryRetry((value) => value + 1)}
          >
            Retry categories
          </button>
        )}
      </div>

      {error ? (
        <ErrorState
          title="Couldn't load medicines"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loading ? (
        <div className="medicine-grid">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="medicine-card-skeleton" key={index}>
              <Skeleton rows={5} />
            </div>
          ))}
        </div>
      ) : medicines.length ? (
        <>
          <div className="medicine-grid">
            {medicines.map((medicine) => (
              <MedicineCard
                key={medicine.id}
                medicine={medicine}
                quantity={quantities[medicine.id] || 1}
                onQuantityChange={(value) =>
                  setMedicineQuantity(medicine.id, value, Number(medicine.stock))
                }
                onAdd={() => addMedicine(medicine)}
              />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={changePage}
          />
        </>
      ) : (
        <EmptyState
          title={search || category ? 'No matching medicines' : 'No medicines available'}
          description="Try changing your search or category."
        />
      )}

      <Modal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title={`Your cart (${cart.itemCount})`}
        size="large"
      >
        <CartPanel
          items={cart.items}
          totalCents={cart.totalCents}
          onQuantityChange={handleCartQuantityChange}
          onRemove={removeCartItem}
          onCheckout={checkout}
          checkingOut={checkingOut}
        />
      </Modal>
    </section>
  )
}
