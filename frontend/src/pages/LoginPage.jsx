import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import Button from '../components/Button'
import Input from '../components/Input'
import Select from '../components/Select'
import { Spinner } from '../components/Spinner'
import useAuth from '../hooks/useAuth'
import useToast from '../hooks/useToast'
import { ROLE_HOME } from '../utils/roles'

const ROLES = [
  {
    value: 'PATIENT',
    label: 'Patient',
    description: 'Manage your personal care',
    icon: 'P',
  },
  {
    value: 'DOCTOR',
    label: 'Doctor',
    description: 'Care for your patients',
    icon: 'D',
  },
  {
    value: 'ADMIN',
    label: 'Admin',
    description: 'Manage the hospital',
    icon: 'A',
  },
  {
    value: 'PHARMACIST',
    label: 'Pharmacist',
    description: 'Manage medicines and orders',
    icon: 'M',
  },
]

const DEMO_ACCOUNTS = [
  ['Admin', 'admin@medicare.in', 'admin123'],
  ['Doctor', 'dr.rao@medicare.in', 'doctor123'],
  ['Patient', 'priya@medicare.in', 'patient123'],
  ['Pharmacist', 'pharma@medicare.in', 'pharma123'],
]

export default function LoginPage() {
  const { login, user, loading } = useAuth()
  const toast = useToast()
  const [serverError, setServerError] = useState('')
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      email: '',
      password: '',
      role: 'PATIENT',
    },
  })

  if (loading) {
    return (
      <main className="screen-center">
        <Spinner label="Checking your session" />
      </main>
    )
  }

  if (user) {
    return <Navigate to={ROLE_HOME[user.role] || '/403'} replace />
  }

  const selectedRole = watch('role')

  async function onSubmit(credentials) {
    setServerError('')

    try {
      await login(credentials)
    } catch (error) {
      const message =
        error.response?.data?.message || 'Unable to sign in. Please try again.'
      setServerError(message)
      toast({ type: 'error', message })
    }
  }

  function chooseRole(role) {
    setValue('role', role, { shouldDirty: true, shouldValidate: true })
    setServerError('')
  }

  return (
    <main className="auth-page login-page">
      <section className="auth-brand-panel">
        <div className="auth-brand-content">
          <div className="auth-brand-name">
            <span className="auth-brand-mark" aria-hidden="true">+</span>
            <span>MediCare</span>
          </div>
          <p className="auth-tagline">Your health, organised.</p>
          <p className="auth-intro">
            Appointments, prescriptions &amp; medicines in one place.
          </p>

          <div className="role-card-grid" aria-label="Choose your account role">
            {ROLES.map((role) => (
              <button
                type="button"
                key={role.value}
                className={`role-card${selectedRole === role.value ? ' role-card-selected' : ''}`}
                aria-pressed={selectedRole === role.value}
                onClick={() => chooseRole(role.value)}
              >
                <span className="role-card-icon" aria-hidden="true">{role.icon}</span>
                <span className="role-card-copy">
                  <strong>{role.label}</strong>
                  <small>{role.description}</small>
                </span>
                <span className="role-card-check" aria-hidden="true">
                  {selectedRole === role.value ? '✓' : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="auth-brand-footer">A simpler way to manage care.</div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <div className="mobile-auth-brand">
            <span className="auth-brand-mark" aria-hidden="true">+</span>
            <strong>MediCare</strong>
          </div>
          <p className="auth-kicker">Welcome to MediCare</p>
          <h1>Welcome back</h1>
          <p className="auth-subheading">Sign in to continue to your account.</p>

          <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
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
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              error={errors.password?.message}
              {...register('password', {
                required: 'Password is required.',
              })}
            />
            <Select
              label="Role"
              error={errors.role?.message}
              {...register('role', { required: 'Select your role.' })}
            >
              <option value="PATIENT">Patient</option>
              <option value="DOCTOR">Doctor</option>
              <option value="ADMIN">Admin</option>
              <option value="PHARMACIST">Pharmacist</option>
            </Select>

            {serverError && (
              <p className="auth-server-error" role="alert">{serverError}</p>
            )}

            <div className="auth-form-aux">
              <span />
              <a href="#forgot-password" onClick={(event) => event.preventDefault()}>
                Forgot password?
              </a>
            </div>
            <Button className="auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Spinner size="small" label="Signing in" />
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </Button>
          </form>

          <p className="auth-register-prompt">
            Don&apos;t have an account? <Link to="/register">Register</Link>
          </p>

          <aside className="demo-accounts">
            <div className="demo-accounts-heading">
              <span aria-hidden="true">i</span>
              <strong>Demo accounts</strong>
            </div>
            <ul>
              {DEMO_ACCOUNTS.map(([role, email, password]) => (
                <li key={email}>
                  <span>{role}</span>
                  <code>{email} / {password}</code>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>
    </main>
  )
}
