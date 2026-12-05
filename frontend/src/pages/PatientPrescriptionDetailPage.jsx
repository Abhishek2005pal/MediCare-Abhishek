import { useEffect, useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/Button'
import DataTable from '../components/DataTable'
import ErrorState from '../components/ErrorState'
import { Skeleton } from '../components/Spinner'

function displayDate(value) {
  if (!value) return '—'
  const date = parseISO(value)
  return isValid(date) ? format(date, 'MMMM d, yyyy') : value
}

export default function PatientPrescriptionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [prescription, setPrescription] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    api
      .get(`/prescriptions/${id}`, { signal: controller.signal })
      .then(({ data }) => setPrescription(data.prescription))
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setError(
          requestError.response?.data?.message ||
            'Unable to load this prescription.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id, retry])

  if (loading) {
    return (
      <section className="patient-prescription-detail">
        <Skeleton rows={5} />
      </section>
    )
  }

  if (error || !prescription) {
    return (
      <section className="patient-prescription-detail">
        <ErrorState
          title="Prescription unavailable"
          message={error || 'This prescription could not be found.'}
          onRetry={() => setRetry((value) => value + 1)}
        />
      </section>
    )
  }

  const appointmentDate = prescription.appointment?.date
  const orderItems = prescription.items.map((item) => ({
    medicineId: item.medicineId,
    medicineName: item.medicineName,
    quantity: item.quantity,
  }))

  return (
    <section className="patient-prescription-detail">
      <Link to="/patient/prescriptions" className="prescription-back-link">
        ← My Prescriptions
      </Link>

      <div className="prescription-detail-actions">
        <Button
          type="button"
          variant="outline"
          className="prescription-print-button"
          onClick={() => window.print()}
        >
          Download / Print PDF
        </Button>
        <Button
          type="button"
          className="prescription-order-button"
          onClick={() =>
            navigate('/patient/pharmacy', {
              state: {
                prescriptionId: prescription.id,
                items: orderItems,
              },
            })
          }
          disabled={!orderItems.length}
        >
          Order these medicines
        </Button>
      </div>

      <article className="prescription-print-sheet">
        <header className="prescription-detail-header">
          <div>
            <p className="eyebrow">MediCare · Patient record</p>
            <h1>Prescription</h1>
            <p>Rx ID: #{prescription.id}</p>
          </div>
          <div className="prescription-detail-date">
            <span>Visit date</span>
            <strong>{displayDate(appointmentDate)}</strong>
          </div>
        </header>

        <div className="prescription-detail-people">
          <div>
            <span>Patient</span>
            <strong>{prescription.patient?.name || '—'}</strong>
          </div>
          <div>
            <span>Doctor</span>
            <strong>{prescription.doctor?.name || '—'}</strong>
            {prescription.doctor?.specialization && (
              <small>{prescription.doctor.specialization}</small>
            )}
          </div>
        </div>

        <section className="prescription-detail-section">
          <div className="prescription-section-heading">
            <div>
              <h2>Medicines</h2>
              <p>{prescription.items.length} prescribed</p>
            </div>
          </div>
          <DataTable
            columns={[
              {
                key: 'medicineName',
                label: 'Medicine',
                render: (value) => value || '—',
              },
              { key: 'dose', label: 'Dose' },
              { key: 'frequency', label: 'Frequency' },
              { key: 'duration', label: 'Duration' },
              { key: 'quantity', label: 'Quantity' },
            ]}
            rows={prescription.items}
            rowKey="id"
          />
        </section>

        <section className="prescription-advice-card">
          <h2>Advice</h2>
          <p>{prescription.notes?.trim() || 'No additional advice provided.'}</p>
        </section>
      </article>
    </section>
  )
}
