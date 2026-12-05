export default function Select({
  label,
  id,
  error,
  className = '',
  children,
  ...props
}) {
  const selectId = id || props.name

  return (
    <div className={`form-field ${className}`.trim()}>
      {label && <label htmlFor={selectId}>{label}</label>}
      <select
        id={selectId}
        className={`form-control${error ? ' form-control-error' : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${selectId}-error` : undefined}
        {...props}
      >
        {children}
      </select>
      {error && <span className="field-error" id={`${selectId}-error`}>{error}</span>}
    </div>
  )
}
