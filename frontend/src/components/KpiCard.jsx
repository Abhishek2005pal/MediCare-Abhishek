export default function KpiCard({ label, value, hint, icon }) {
  return (
    <article className="kpi-card">
      <div className="kpi-card-top">
        <span>{label}</span>
        {icon && <span className="kpi-icon" aria-hidden="true">{icon}</span>}
      </div>
      <strong>{value}</strong>
      {hint && <p>{hint}</p>}
    </article>
  )
}
