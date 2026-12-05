import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { format, isValid, parseISO } from 'date-fns'
import { useSearchParams } from 'react-router-dom'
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
  return isValid(date) ? format(date, 'MMM d, yyyy') : value
}

function MedicineStatus({ medicine }) {
  const badges = []
  if (Number(medicine.stock) === 0) {
    badges.push(
      <span className="status-badge status-danger" key="out-of-stock">
        Out of stock
      </span>,
    )
  } else if (Number(medicine.stock) < 10) {
    badges.push(
      <span className="status-badge status-warning" key="low-stock">
        Low stock
      </span>,
    )
  }
  if (medicine.flags?.expired) {
    badges.push(
      <span className="status-badge status-danger" key="expired">
        Expired
      </span>,
    )
  }
  if (!badges.length) {
    badges.push(
      <span className="status-badge status-positive" key="in-stock">
        In stock
      </span>,
    )
  }

  return <div className="medicine-status-badges">{badges}</div>
}

function MedicineEditorModal({
  open,
  medicine,
  categories,
  onClose,
  onSave,
  saving,
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      category: '',
      description: '',
      price: '',
      stock: '',
      expiryDate: '',
    },
  })

  useEffect(() => {
    if (!open) return
    reset({
      name: medicine?.name || '',
      category: medicine?.category || '',
      description: medicine?.description || '',
      price: medicine?.price ?? '',
      stock: medicine?.stock ?? '',
      expiryDate: medicine?.expiryDate || '',
    })
  }, [open, medicine, reset])

  async function submit(values) {
    await onSave({
      name: values.name.trim(),
      category: values.category.trim(),
      description: values.description.trim() || null,
      price: Number(values.price),
      stock: Number(values.stock),
      expiryDate: values.expiryDate,
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={medicine ? 'Edit medicine' : 'Add medicine'}
      size="medium"
    >
      <form className="medicine-editor-form" onSubmit={handleSubmit(submit)} noValidate>
        <Input
          label="Medicine name"
          autoComplete="off"
          error={errors.name?.message}
          {...register('name', {
            required: 'Medicine name is required.',
            validate: (value) =>
              value.trim().length > 0 || 'Medicine name is required.',
          })}
        />
        <Input
          label="Category"
          list="medicine-category-options"
          autoComplete="off"
          error={errors.category?.message}
          {...register('category', {
            required: 'Category is required.',
            validate: (value) => value.trim().length > 0 || 'Category is required.',
          })}
        />
        <datalist id="medicine-category-options">
          {categories.map((category) => (
            <option value={category} key={category} />
          ))}
        </datalist>
        <label className="medicine-editor-description">
          <span>Description</span>
          <textarea
            rows="3"
            maxLength="5000"
            {...register('description')}
          />
        </label>
        <div className="medicine-form-number-grid">
          <Input
            label="Price (₹)"
            type="number"
            min="0"
            step="0.01"
            error={errors.price?.message}
            {...register('price', {
              required: 'Price is required.',
              setValueAs: (value) => value === '' ? undefined : Number(value),
              validate: (value) =>
                (Number.isFinite(value) && value >= 0) ||
                'Price must be at least 0.',
            })}
          />
          <Input
            label="Stock"
            type="number"
            min="0"
            step="1"
            error={errors.stock?.message}
            {...register('stock', {
              required: 'Stock is required.',
              setValueAs: (value) => value === '' ? undefined : Number(value),
              validate: (value) =>
                (Number.isInteger(value) && value >= 0) ||
                'Stock must be a non-negative integer.',
            })}
          />
        </div>
        <Input
          label="Expiry date"
          type="date"
          error={errors.expiryDate?.message}
          {...register('expiryDate', {
            required: 'Expiry date is required.',
          })}
        />
        <div className="medicine-editor-actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Close
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : medicine ? 'Save changes' : 'Add medicine'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function MedicineManagementPage() {
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [medicines, setMedicines] = useState([])
  const [categories, setCategories] = useState([])
  const [category, setCategory] = useState('')
  const [inventoryFilter, setInventoryFilter] = useState(() => {
    const filter = searchParams.get('filter')
    return ['low-stock', 'out-of-stock', 'expired'].includes(filter)
      ? filter
      : ''
  })
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [categoryRetry, setCategoryRetry] = useState(0)
  const [categoryError, setCategoryError] = useState('')
  const [summary, setSummary] = useState(null)
  const [summaryLoading, setSummaryLoading] = useState(true)
  const [summaryError, setSummaryError] = useState('')
  const [summaryRetry, setSummaryRetry] = useState(0)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingMedicine, setEditingMedicine] = useState(null)
  const [saving, setSaving] = useState(false)
  const [medicineToDelete, setMedicineToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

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
          lowStock: inventoryFilter === 'low-stock' ? true : undefined,
          outOfStock: inventoryFilter === 'out-of-stock' ? true : undefined,
          expired: inventoryFilter === 'expired' ? true : undefined,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setMedicines(data.data)
        setTotalPages(data.totalPages)
        setTotal(data.total)
        if (data.totalPages > 0 && page > data.totalPages) {
          setPage(data.totalPages)
        }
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
  }, [page, search, category, inventoryFilter, retry])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadCategories() {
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
      }
    }

    loadCategories()
    return () => {
      active = false
      controller.abort()
    }
  }, [categoryRetry])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setSummaryLoading(true)
    setSummaryError('')

    Promise.all([
      api.get('/medicines/low-stock', {
        params: { page: 1, limit: 1 },
        signal: controller.signal,
      }),
      api.get('/medicines', {
        params: { page: 1, limit: 1, expired: true },
        signal: controller.signal,
      }),
    ])
      .then(([lowStockResponse, expiredResponse]) => {
        if (!active) return
        setSummary({
          lowStock: lowStockResponse.data.total,
          expired: expiredResponse.data.total,
        })
      })
      .catch((requestError) => {
        if (!active || requestError.code === 'ERR_CANCELED') return
        setSummaryError(
          requestError.response?.data?.message ||
            'Unable to load medicine alerts.',
        )
      })
      .finally(() => {
        if (active) setSummaryLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [summaryRetry])

  function refreshInventory() {
    setRetry((value) => value + 1)
    setSummaryRetry((value) => value + 1)
    setCategoryRetry((value) => value + 1)
  }

  function openCreate() {
    setEditingMedicine(null)
    setEditorOpen(true)
  }

  function openEdit(medicine) {
    setEditingMedicine(medicine)
    setEditorOpen(true)
  }

  async function saveMedicine(values) {
    setSaving(true)

    try {
      if (editingMedicine) {
        await api.put(`/medicines/${editingMedicine.id}`, values)
        toast({ type: 'success', message: 'Medicine updated successfully.' })
      } else {
        await api.post('/medicines', values)
        toast({ type: 'success', message: 'Medicine added successfully.' })
      }
      setEditorOpen(false)
      setEditingMedicine(null)
      refreshInventory()
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to save this medicine.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function deleteMedicine() {
    if (!medicineToDelete) return
    setDeleting(true)

    try {
      await api.delete(`/medicines/${medicineToDelete.id}`)
      toast({ type: 'success', message: 'Medicine hidden successfully.' })
      setMedicineToDelete(null)
      refreshInventory()
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to hide this medicine.',
      })
    } finally {
      setDeleting(false)
    }
  }

  function changePage(nextPage) {
    setPage(Math.max(1, Math.min(totalPages || 1, nextPage)))
  }

  function changeInventoryFilter(value) {
    setInventoryFilter(value)
    setPage(1)
    const next = new URLSearchParams(searchParams)
    if (value) next.set('filter', value)
    else next.delete('filter')
    setSearchParams(next, { replace: true })
  }

  return (
    <section className="medicine-management-page">
      <header className="page-heading management-page-heading">
        <div>
          <p className="eyebrow">Inventory management</p>
          <h1>Medicines</h1>
          <p>Manage the medicine catalog, stock and expiry dates.</p>
        </div>
        <Button type="button" onClick={openCreate}>Add medicine</Button>
      </header>

      {summaryError ? (
        <ErrorState
          title="Couldn't load inventory alerts"
          message={summaryError}
          onRetry={() => setSummaryRetry((value) => value + 1)}
        />
      ) : summaryLoading ? (
        <div className="inventory-alert-skeleton"><Skeleton rows={1} /></div>
      ) : (
        <div className="inventory-alert-banner">
          <div className="inventory-alert-copy">
            <strong>Inventory alerts</strong>
            <span>Stock and expiry items that may need attention.</span>
          </div>
          <div className="inventory-alert-count inventory-alert-low">
            <span>Low stock</span>
            <strong>{summary.lowStock}</strong>
          </div>
          <div className="inventory-alert-count inventory-alert-expired">
            <span>Expired</span>
            <strong>{summary.expired}</strong>
          </div>
        </div>
      )}

      <div className="management-filters medicine-management-filters">
        <SearchBar
          value={searchValue}
          onChange={setSearchValue}
          placeholder="Search medicines"
          label="Search medicines"
        />
        <Select
          id="management-medicine-category"
          label="Category"
          value={category}
          onChange={(event) => {
            setCategory(event.target.value)
            setPage(1)
          }}
          error={categoryError || undefined}
        >
          <option value="">All categories</option>
          {categories.map((item) => (
            <option value={item} key={item}>{item}</option>
          ))}
        </Select>
        <Select
          id="management-medicine-stock-filter"
          label="Inventory status"
          value={inventoryFilter}
          onChange={(event) => changeInventoryFilter(event.target.value)}
        >
          <option value="">All inventory</option>
          <option value="low-stock">Low stock</option>
          <option value="out-of-stock">Out of stock</option>
          <option value="expired">Expired</option>
        </Select>
        {categoryError && (
          <button
            type="button"
            className="text-button management-filter-retry"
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
        <div className="management-table-skeleton"><Skeleton rows={5} /></div>
      ) : medicines.length ? (
        <>
          <DataTable
            columns={[
              { key: 'name', label: 'Medicine' },
              { key: 'category', label: 'Category' },
              {
                key: 'price',
                label: 'Price',
                render: (value) => formatCurrency(value),
              },
              { key: 'stock', label: 'Stock' },
              {
                key: 'expiryDate',
                label: 'Expiry date',
                render: (value) => displayDate(value),
              },
              {
                key: 'status',
                label: 'Status',
                render: (_, medicine) => <MedicineStatus medicine={medicine} />,
              },
              {
                key: 'actions',
                label: '',
                render: (_, medicine) => (
                  <div className="management-row-actions">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openEdit(medicine)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => setMedicineToDelete(medicine)}
                    >
                      Delete
                    </Button>
                  </div>
                ),
              },
            ]}
            rows={medicines}
            rowKey="id"
          />
          <div className="management-pagination">
            <span>{total} medicines</span>
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={changePage}
            />
          </div>
        </>
      ) : (
        <EmptyState
          title={search || category ? 'No matching medicines' : 'No medicines found'}
          description="Try another search or add a medicine to the catalog."
        />
      )}

      <MedicineEditorModal
        open={editorOpen}
        medicine={editingMedicine}
        categories={categories}
        onClose={() => {
          setEditorOpen(false)
          setEditingMedicine(null)
        }}
        onSave={saveMedicine}
        saving={saving}
      />
      <ConfirmDialog
        open={Boolean(medicineToDelete)}
        onCancel={() => !deleting && setMedicineToDelete(null)}
        onConfirm={deleteMedicine}
        title="Hide medicine?"
        message="This hides the medicine but keeps old prescriptions."
        confirmLabel="Delete medicine"
        loading={deleting}
      />
    </section>
  )
}
