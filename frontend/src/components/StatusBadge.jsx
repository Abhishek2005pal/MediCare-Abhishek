const STATUS_CLASS = {
  CONFIRMED: 'status-positive',
  COMPLETED: 'status-positive',
  DELIVERED: 'status-positive',
  REPORT_READY: 'status-positive',
  PENDING: 'status-warning',
  BOOKED: 'status-warning',
  SAMPLE_COLLECTED: 'status-info',
  CANCELLED: 'status-muted',
  NO_SHOW: 'status-danger',
}

export default function StatusBadge({ status }) {
  const className = STATUS_CLASS[status] || 'status-muted'
  const label = String(status || 'UNKNOWN').replaceAll('_', ' ')

  return <span className={`status-badge ${className}`}>{label}</span>
}
