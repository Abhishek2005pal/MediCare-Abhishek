export default function EmptyState({
  title = 'Nothing here yet',
  description = 'There is no information to display.',
  action,
}) {
  return (
    <div className="state-card">
      <span className="state-icon" aria-hidden="true">○</span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}
