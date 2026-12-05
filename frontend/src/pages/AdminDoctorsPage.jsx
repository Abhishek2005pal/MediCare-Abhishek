import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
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
import { Skeleton } from '../components/Spinner'
import useToast from '../hooks/useToast'

const PAGE_SIZE = 10
const WEEKDAYS = [
  ['MON', 'Monday'],
  ['TUE', 'Tuesday'],
  ['WED', 'Wednesday'],
  ['THU', 'Thursday'],
  ['FRI', 'Friday'],
  ['SAT', 'Saturday'],
  ['SUN', 'Sunday'],
]

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

function ActiveBadge({ isActive }) {
  return (
    <span className={`status-badge ${isActive ? 'status-positive' : 'status-muted'}`}>
      {isActive ? 'Active' : 'Inactive'}
    </span>
  )
}

function DoctorEditorModal({
  open,
  doctor,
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
      email: '',
      phone: '',
      password: '',
      specialization: '',
      qualifications: '',
      experience_years: '',
      consultation_fee: '',
      bio: '',
      timings: {
        days: [],
        start: '',
        end: '',
        slotMinutes: '',
        lunchStart: '',
        lunchEnd: '',
      },
    },
  })

  useEffect(() => {
    if (!open) return
    const timings = doctor?.timings || {}
    reset({
      name: doctor?.name || '',
      email: doctor?.email || '',
      phone: doctor?.phone || '',
      password: '',
      specialization: doctor?.specialization || '',
      qualifications: doctor?.qualifications || '',
      experience_years: doctor?.experience ?? '',
      consultation_fee: doctor?.fee ?? '',
      bio: doctor?.bio || '',
      timings: {
        days: timings.days || [],
        start: timings.start || '',
        end: timings.end || '',
        slotMinutes: timings.slotMinutes ?? '',
        lunchStart: timings.lunch?.[0] || '',
        lunchEnd: timings.lunch?.[1] || '',
      },
    })
  }, [open, doctor, reset])

  async function submit(values) {
    const {
      lunchStart,
      lunchEnd,
      ...schedule
    } = values.timings
    const payload = {
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      specialization: values.specialization.trim(),
      qualifications: values.qualifications.trim(),
      experience_years: Number(values.experience_years),
      consultation_fee: Number(values.consultation_fee),
      bio: values.bio.trim() || null,
      timings: {
        ...schedule,
        slotMinutes: Number(schedule.slotMinutes),
        ...(lunchStart && lunchEnd ? { lunch: [lunchStart, lunchEnd] } : {}),
      },
    }

    if (!doctor) payload.password = values.password
    await onSave(payload)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={doctor ? 'Edit doctor' : 'Add doctor'}
      size="large"
    >
      <form className="admin-doctor-form" onSubmit={handleSubmit(submit)} noValidate>
        <div className="admin-doctor-form-grid">
          <Input
            label="Name"
            autoComplete="name"
            error={errors.name?.message}
            {...register('name', {
              required: 'Name is required.',
              validate: (value) => value.trim().length > 0 || 'Name is required.',
            })}
          />
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email', {
              required: 'Email is required.',
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: 'Enter a valid email address.',
              },
            })}
          />
          <Input
            label="Phone"
            type="tel"
            inputMode="numeric"
            maxLength="10"
            error={errors.phone?.message}
            {...register('phone', {
              required: 'Phone is required.',
              pattern: {
                value: /^\d{10}$/,
                message: 'Phone must contain exactly 10 digits.',
              },
            })}
          />
          {!doctor && (
            <Input
              label="Temporary password"
              type="password"
              autoComplete="new-password"
              error={errors.password?.message}
              {...register('password', {
                required: 'Password is required.',
                minLength: {
                  value: 6,
                  message: 'Password must be at least 6 characters.',
                },
              })}
            />
          )}
          <Input
            label="Specialization"
            error={errors.specialization?.message}
            {...register('specialization', {
              required: 'Specialization is required.',
              validate: (value) =>
                value.trim().length > 0 || 'Specialization is required.',
            })}
          />
          <Input
            label="Qualifications"
            error={errors.qualifications?.message}
            {...register('qualifications', {
              required: 'Qualifications are required.',
              validate: (value) =>
                value.trim().length > 0 || 'Qualifications are required.',
            })}
          />
          <Input
            label="Experience (years)"
            type="number"
            min="0"
            step="1"
            error={errors.experience_years?.message}
            {...register('experience_years', {
              required: 'Experience is required.',
              setValueAs: (value) => value === '' ? undefined : Number(value),
              validate: (value) =>
                (Number.isInteger(value) && value >= 0) ||
                'Experience must be a non-negative integer.',
            })}
          />
          <Input
            label="Consultation fee (₹)"
            type="number"
            min="0"
            step="0.01"
            error={errors.consultation_fee?.message}
            {...register('consultation_fee', {
              required: 'Consultation fee is required.',
              setValueAs: (value) => value === '' ? undefined : Number(value),
              validate: (value) =>
                (Number.isFinite(value) && value >= 0) ||
                'Fee must be at least 0.',
            })}
          />
        </div>

        <label className="admin-doctor-bio">
          <span>Bio</span>
          <textarea rows="3" maxLength="5000" {...register('bio')} />
        </label>

        <fieldset className="doctor-schedule-fieldset">
          <legend>Weekly schedule</legend>
          <div className="doctor-weekday-options">
            {WEEKDAYS.map(([value, label]) => (
              <label key={value}>
                <input
                  type="checkbox"
                  value={value}
                  {...register('timings.days', {
                    validate: (days) =>
                      (Array.isArray(days) && days.length > 0) ||
                      'Select at least one working day.',
                  })}
                />
                {label}
              </label>
            ))}
          </div>
          {errors.timings?.days?.message && (
            <span className="field-error">{errors.timings.days.message}</span>
          )}
          <div className="admin-schedule-time-grid">
            <Input
              label="Start time"
              type="time"
              error={errors.timings?.start?.message}
              {...register('timings.start', {
                required: 'Start time is required.',
              })}
            />
            <Input
              label="End time"
              type="time"
              error={errors.timings?.end?.message}
              {...register('timings.end', {
                required: 'End time is required.',
                validate: (value, values) =>
                  !values.timings.start ||
                  value > values.timings.start ||
                  'End time must be later than start time.',
              })}
            />
            <Input
              label="Slot length (minutes)"
              type="number"
              min="5"
              max="240"
              step="1"
              error={errors.timings?.slotMinutes?.message}
              {...register('timings.slotMinutes', {
                required: 'Slot length is required.',
                setValueAs: (value) => value === '' ? undefined : Number(value),
                validate: (value) =>
                  (Number.isInteger(value) && value >= 5 && value <= 240) ||
                  'Slot length must be an integer from 5 to 240.',
              })}
            />
          </div>
          <div className="admin-schedule-time-grid admin-lunch-grid">
            <Input
              label="Lunch start (optional)"
              type="time"
              error={errors.timings?.lunchStart?.message}
              {...register('timings.lunchStart', {
                validate: (value, values) =>
                  !values.timings.lunchEnd ||
                  Boolean(value) ||
                  'Provide both lunch times.',
              })}
            />
            <Input
              label="Lunch end (optional)"
              type="time"
              error={errors.timings?.lunchEnd?.message}
              {...register('timings.lunchEnd', {
                validate: (value, values) =>
                  !values.timings.lunchStart ||
                  Boolean(value) ||
                  'Provide both lunch times.',
              })}
            />
          </div>
        </fieldset>

        <div className="admin-form-actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Close
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : doctor ? 'Save changes' : 'Create doctor'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function AdminDoctorsPage() {
  const toast = useToast()
  const [doctors, setDoctors] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingDoctor, setEditingDoctor] = useState(null)
  const [editLoadingId, setEditLoadingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [doctorToChange, setDoctorToChange] = useState(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)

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
      .get('/admin/doctors', {
        params: { page, limit: PAGE_SIZE, search: search || undefined },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setDoctors(data.data)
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
            'Unable to load doctors.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, search, retry])

  async function openEdit(doctor) {
    setEditLoadingId(Number(doctor.id))

    try {
      const { data } = await api.get(`/doctors/${doctor.id}`, {
        params: { page: 1, limit: 1 },
      })
      setEditingDoctor({ ...doctor, ...data.doctor })
      setEditorOpen(true)
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to load doctor details.',
      })
    } finally {
      setEditLoadingId(null)
    }
  }

  async function saveDoctor(values) {
    setSaving(true)

    try {
      if (editingDoctor) {
        await api.put(`/admin/doctors/${editingDoctor.id}`, values)
        toast({ type: 'success', message: 'Doctor updated successfully.' })
      } else {
        await api.post('/admin/doctors', values)
        toast({ type: 'success', message: 'Doctor created successfully.' })
      }
      setEditorOpen(false)
      setEditingDoctor(null)
      setRetry((value) => value + 1)
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to save doctor details.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function updateDoctorStatus() {
    if (!doctorToChange) return
    setUpdatingStatus(true)

    try {
      await api.patch(`/admin/doctors/${doctorToChange.id}/status`, {
        isActive: !doctorToChange.isActive,
      })
      toast({
        type: 'success',
        message: `Doctor ${doctorToChange.isActive ? 'deactivated' : 'activated'}.`,
      })
      setDoctorToChange(null)
      setRetry((value) => value + 1)
    } catch (requestError) {
      toast({
        type: 'error',
        message:
          requestError.response?.data?.message ||
          'Unable to update doctor status.',
      })
    } finally {
      setUpdatingStatus(false)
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
          <h1>Doctors</h1>
          <p>Manage doctor accounts, fees and availability details.</p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingDoctor(null)
            setEditorOpen(true)
          }}
        >
          Add doctor
        </Button>
      </header>

      <SearchBar
        value={searchValue}
        onChange={setSearchValue}
        placeholder="Search name, email or specialization"
        label="Search doctors"
      />

      {error ? (
        <ErrorState
          title="Couldn't load doctors"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loading ? (
        <div className="admin-records-skeleton"><Skeleton rows={5} /></div>
      ) : doctors.length ? (
        <>
          <DataTable
            columns={[
              { key: 'name', label: 'Name' },
              { key: 'specialization', label: 'Specialization' },
              {
                key: 'fee',
                label: 'Consultation fee',
                render: (value) => formatCurrency(value),
              },
              {
                key: 'isActive',
                label: 'Status',
                render: (value) => <ActiveBadge isActive={value} />,
              },
              {
                key: 'actions',
                label: '',
                render: (_, doctor) => (
                  <div className="admin-row-actions">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openEdit(doctor)}
                      disabled={editLoadingId === Number(doctor.id)}
                    >
                      {editLoadingId === Number(doctor.id) ? 'Loading…' : 'Edit'}
                    </Button>
                    <Button
                      type="button"
                      variant={doctor.isActive ? 'danger' : 'outline'}
                      onClick={() => setDoctorToChange(doctor)}
                    >
                      {doctor.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                ),
              },
            ]}
            rows={doctors}
            rowKey="id"
          />
          <div className="admin-records-pagination">
            <span>{total} doctors</span>
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={changePage}
            />
          </div>
        </>
      ) : (
        <EmptyState
          title={search ? 'No matching doctors' : 'No doctors found'}
          description="Add a doctor account or try a different search."
        />
      )}

      <DoctorEditorModal
        open={editorOpen}
        doctor={editingDoctor}
        onClose={() => {
          if (saving) return
          setEditorOpen(false)
          setEditingDoctor(null)
        }}
        onSave={saveDoctor}
        saving={saving}
      />
      <ConfirmDialog
        open={Boolean(doctorToChange)}
        onCancel={() => !updatingStatus && setDoctorToChange(null)}
        onConfirm={updateDoctorStatus}
        title={`${doctorToChange?.isActive ? 'Deactivate' : 'Activate'} doctor?`}
        message={
          doctorToChange?.isActive
            ? 'Deactivating hides this doctor from search and prevents new bookings. Existing appointments remain in history.'
            : 'Activating makes this doctor available to appear in search and accept new bookings.'
        }
        confirmLabel={doctorToChange?.isActive ? 'Deactivate' : 'Activate'}
        loading={updatingStatus}
      />
    </section>
  )
}
