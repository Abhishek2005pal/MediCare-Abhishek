export default function Toast({ id, type, message, onDismiss }) {
  return (
    <div className={`toast toast-${type}`} role="status" data-toast-id={id}>
      <span>{message}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss notification">×</button>
    </div>
  )
}
