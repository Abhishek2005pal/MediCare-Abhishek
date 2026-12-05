import Button from './Button'
import Modal from './Modal'

export default function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title = 'Please confirm',
  message,
  confirmLabel = 'Confirm',
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} size="small">
      <p className="confirm-message">{message}</p>
      <div className="modal-actions">
        <Button variant="outline" onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm} disabled={loading}>
          {loading ? 'Please wait…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
