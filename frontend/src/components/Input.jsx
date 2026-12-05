export default function Input({
  label,
  id,
  error,
  hint,
  className = '',
  ...props
}) {
  const inputId = id || props.name

  return (
    <div className={`form-field ${className}`.trim()}>
      {label && <label htmlFor={inputId}>{label}</label>}
      <input
        id={inputId}
        className={`form-control${error ? ' form-control-error' : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        {...props}
      />
      {error && <span className="field-error" id={`${inputId}-error`}>{error}</span>}
      {!error && hint && <span className="field-hint" id={`${inputId}-hint`}>{hint}</span>}
    </div>
  )
}
