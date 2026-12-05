import { useEffect, useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { format, isValid, parseISO } from 'date-fns'
import { useParams } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import ErrorState from '../components/ErrorState'
import Input from '../components/Input'
import MedicineAutocomplete from '../components/MedicineAutocomplete'
import Select from '../components/Select'
import { Skeleton, Spinner } from '../components/Spinner'
import useToast from '../hooks/useToast'

const LIST_LIMIT = 50

function appointmentDateLabel(value) {
  const date = parseISO(value)
  return isValid(date) ? format(date, 'EEEE, MMMM d, yyyy') : value
}

async function findPaginatedRecord(path, matches, signal) {
  let page = 1

  while (true) {
    const { data } = await api.get(path, {
      params: { page, limit: LIST_LIMIT },
      signal,
    })
    const found = data.data.find(matches)

    if (found) return found
    if (page >= data.totalPages) return null
    page += 1
  }
}

function emptyMedicineRow() {
  return {
    medicine: null,
    dose: '',
    frequency: '',
    duration: '',
    quantity: 1,
  }
}

function PrescriptionFormSkeleton() {
  return (
    <div className="prescription-form-skeleton">
      <Skeleton rows={3} />
      <Skeleton rows={4} />
    </div>
  )
}

function LabTestOrderPanel({ appointment }) {
  const toast = useToast()
  const [tests, setTests] = useState([])
  const [selectedTestId, setSelectedTestId] = useState('')
  const [loadingTests, setLoadingTests] = useState(true)
  const [testsError, setTestsError] = useState('')
  const [ordering, setOrdering] = useState(false)
  const [retry, setRetry] = useState(0)
  const canOrder = ['CONFIRMED', 'COMPLETED'].includes(appointment.status)

  useEffect(() => {
    const controller = new AbortController()
    setLoadingTests(true)
    setTestsError('')

    api
      .get('/lab-tests', {
        params: { page: 1, limit: 50 },
        signal: controller.signal,
      })
      .then(({ data }) => setTests(data.data))
      .catch((error) => {
        if (error.code === 'ERR_CANCELED') return
        setTestsError(
          error.response?.data?.message || 'Unable to load lab tests.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingTests(false)
      })

    return () => controller.abort()
  }, [retry])

  async function orderTest() {
    if (!selectedTestId) return
    setOrdering(true)

    try {
      await api.post('/lab-bookings/order', {
        appointmentId: appointment.id,
        labTestId: Number(selectedTestId),
      })
      toast({ type: 'success', message: 'Lab test ordered successfully.' })
      setSelectedTestId('')
    } catch (error) {
      toast({
        type: 'error',
        message: error.response?.data?.message || 'Unable to order this lab test.',
      })
    } finally {
      setOrdering(false)
    }
  }

  return (
    <section className="doctor-lab-order-panel">
      <div>
        <p className="eyebrow">Additional care</p>
        <h2>Order a lab test</h2>
        <p>Select a test for this patient&apos;s visit.</p>
      </div>
      {testsError ? (
        <ErrorState
          title="Couldn't load lab tests"
          message={testsError}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : loadingTests ? (
        <Skeleton rows={2} />
      ) : tests.length ? (
        <div className="doctor-lab-order-controls">
          <Select
            label="Lab test"
            value={selectedTestId}
            onChange={(event) => setSelectedTestId(event.target.value)}
            disabled={!canOrder || ordering}
          >
            <option value="">Choose a lab test</option>
            {tests.map((test) => (
              <option value={test.id} key={test.id}>
                {test.name} · ₹{test.price} · {test.turnaroundHours} hours
              </option>
            ))}
          </Select>
          <Button
            type="button"
            onClick={orderTest}
            disabled={!canOrder || !selectedTestId || ordering}
          >
            {ordering ? 'Ordering…' : 'Order Lab Test'}
          </Button>
          {!canOrder && (
            <p className="field-hint">
              Lab tests can only be ordered for confirmed or completed visits.
            </p>
          )}
        </div>
      ) : (
        <p className="field-hint">No lab tests are currently available.</p>
      )}
    </section>
  )
}

export default function WritePrescriptionPage() {
  const { appointmentId } = useParams()
  const toast = useToast()
  const [appointment, setAppointment] = useState(null)
  const [prescriptionId, setPrescriptionId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [retry, setRetry] = useState(0)
  const {
    register,
    control,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      notes: '',
      items: [emptyMedicineRow()],
    },
  })
  const {
    fields,
    append,
    remove,
  } = useFieldArray({ control, name: 'items' })

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadPrescriptionContext() {
      setLoading(true)
      setPageError('')

      try {
        const visit = await findPaginatedRecord(
          '/appointments',
          (item) => Number(item.id) === Number(appointmentId),
          controller.signal,
        )

        if (!visit) {
          throw new Error('Appointment not found or not assigned to this doctor.')
        }

        const existingSummary = await findPaginatedRecord(
          '/prescriptions',
          (item) => Number(item.appointmentId) === Number(appointmentId),
          controller.signal,
        )

        let initialValues = {
          notes: '',
          items: [emptyMedicineRow()],
        }

        if (existingSummary) {
          const { data } = await api.get(
            `/prescriptions/${existingSummary.id}`,
            { signal: controller.signal },
          )
          const prescription = data.prescription
          setPrescriptionId(Number(prescription.id))
          initialValues = {
            notes: prescription.notes || '',
            items: prescription.items.length
              ? prescription.items.map((item) => ({
                  medicine: {
                    id: Number(item.medicineId),
                    name: item.medicineName,
                    category: item.medicineCategory,
                    isActive: item.medicineActive,
                  },
                  dose: item.dose,
                  frequency: item.frequency,
                  duration: item.duration,
                  quantity: Number(item.quantity),
                }))
              : [emptyMedicineRow()],
          }
        } else {
          setPrescriptionId(null)
        }

        if (active) {
          setAppointment(visit)
          reset(initialValues)
        }
      } catch (error) {
        if (!active || error.code === 'ERR_CANCELED') return
        const message =
          error.response?.data?.message ||
          error.message ||
          'Unable to load the appointment.'
        setPageError(message)
        toast({ type: 'error', message })
      } finally {
        if (active) setLoading(false)
      }
    }

    loadPrescriptionContext()
    return () => {
      active = false
      controller.abort()
    }
  }, [appointmentId, reset, retry, toast])

  async function savePrescription(values) {
    const payload = {
      notes: values.notes?.trim() || null,
      items: values.items.map((item) => ({
        medicineId: Number(item.medicine.id),
        dose: item.dose.trim(),
        frequency: item.frequency.trim(),
        duration: item.duration.trim(),
        quantity: Number(item.quantity),
      })),
    }

    try {
      const { data } = prescriptionId
        ? await api.put(`/prescriptions/${prescriptionId}`, payload)
        : await api.post('/prescriptions', {
            appointmentId: Number(appointmentId),
            ...payload,
          })

      setPrescriptionId(Number(data.prescription.id))
      toast({
        type: 'success',
        message: prescriptionId
          ? 'Prescription updated successfully.'
          : 'Prescription saved successfully.',
      })
    } catch (error) {
      const message =
        error.response?.data?.message || 'Unable to save this prescription.'
      toast({ type: 'error', message })

      if (error.response?.status === 409 && !prescriptionId) {
        setRetry((value) => value + 1)
      }
    }
  }

  if (loading) {
    return (
      <section className="write-prescription-page">
        <PrescriptionFormSkeleton />
      </section>
    )
  }

  if (pageError || !appointment) {
    return (
      <section className="write-prescription-page">
        <ErrorState
          title="Prescription unavailable"
          message={pageError || 'Appointment not found.'}
          onRetry={() => setRetry((value) => value + 1)}
        />
      </section>
    )
  }

  return (
    <section className="write-prescription-page">
      <header className="write-prescription-heading">
        <div>
          <p className="eyebrow">Doctor workspace</p>
          <h1>{prescriptionId ? 'Edit prescription' : 'Write prescription'}</h1>
          <p>Prepare treatment details for this patient visit.</p>
        </div>
      </header>

      <article className="prescription-visit-summary">
        <div className="prescription-patient-avatar" aria-hidden="true">
          {appointment.patientName?.trim()?.charAt(0)?.toUpperCase() || 'P'}
        </div>
        <div className="prescription-patient-copy">
          <span>Patient</span>
          <strong>{appointment.patientName}</strong>
        </div>
        <div className="prescription-appointment-copy">
          <span>Appointment date</span>
          <strong>{appointmentDateLabel(appointment.date)}</strong>
        </div>
        <div className="prescription-appointment-copy">
          <span>Visit status</span>
          <strong>{appointment.status.replace(/_/g, ' ')}</strong>
        </div>
      </article>

      <form className="prescription-editor" onSubmit={handleSubmit(savePrescription)} noValidate>
        <section className="prescription-editor-section">
          <div className="prescription-section-heading">
            <div>
              <h2>Medicines</h2>
              <p>Add at least one medicine from the current medicine list.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => append(emptyMedicineRow())}
            >
              + Add medicine
            </Button>
          </div>

          <div className="prescription-medicine-rows">
            {fields.map((field, index) => (
              <article className="prescription-medicine-row" key={field.id}>
                <div className="prescription-medicine-row-heading">
                  <strong>Medicine {index + 1}</strong>
                  {fields.length > 1 && (
                    <button
                      type="button"
                      className="remove-medicine-button"
                      onClick={() => remove(index)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="prescription-medicine-fields">
                  <Controller
                    control={control}
                    name={`items.${index}.medicine`}
                    rules={{ required: 'Select a medicine.' }}
                    render={({ field: medicineField }) => (
                      <MedicineAutocomplete
                        value={medicineField.value}
                        onChange={medicineField.onChange}
                        error={errors.items?.[index]?.medicine?.message}
                      />
                    )}
                  />
                  <Input
                    label="Dose"
                    placeholder="e.g. 500 mg"
                    error={errors.items?.[index]?.dose?.message}
                    {...register(`items.${index}.dose`, {
                      required: 'Dose is required.',
                      validate: (value) =>
                        value.trim().length > 0 || 'Dose is required.',
                    })}
                  />
                  <Input
                    label="Frequency"
                    placeholder="e.g. Twice daily"
                    error={errors.items?.[index]?.frequency?.message}
                    {...register(`items.${index}.frequency`, {
                      required: 'Frequency is required.',
                      validate: (value) =>
                        value.trim().length > 0 || 'Frequency is required.',
                    })}
                  />
                  <Input
                    label="Duration"
                    placeholder="e.g. 5 days"
                    error={errors.items?.[index]?.duration?.message}
                    {...register(`items.${index}.duration`, {
                      required: 'Duration is required.',
                      validate: (value) =>
                        value.trim().length > 0 || 'Duration is required.',
                    })}
                  />
                  <Input
                    label="Quantity"
                    type="number"
                    min="1"
                    step="1"
                    error={errors.items?.[index]?.quantity?.message}
                    {...register(`items.${index}.quantity`, {
                      required: 'Quantity is required.',
                      setValueAs: (value) => value === '' ? undefined : Number(value),
                      min: { value: 1, message: 'Quantity must be at least 1.' },
                    })}
                  />
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="prescription-editor-section">
          <div className="prescription-section-heading">
            <div>
              <h2>Advice</h2>
              <p>Include any additional care instructions for the patient.</p>
            </div>
          </div>
          <label className="prescription-advice-field">
            <span>Advice or notes</span>
            <textarea
              rows="4"
              maxLength="5000"
              placeholder="Add advice for the patient"
              {...register('notes')}
            />
          </label>
        </section>

        <div className="prescription-save-actions">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Spinner size="small" label="Saving prescription" />
                Saving...
              </>
            ) : prescriptionId ? (
              'Save Changes'
            ) : (
              'Save Prescription'
            )}
          </Button>
        </div>
      </form>

      <LabTestOrderPanel appointment={appointment} />
    </section>
  )
}
