import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import Button from '../components/Button'
import Input from '../components/Input'
import { Spinner } from '../components/Spinner'
import useAuth from '../hooks/useAuth'
import useToast from '../hooks/useToast'

export default function RegisterPage() {
  const { register: registerAccount, user, loading } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState('')
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      phone: '',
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
    return <Navigate to="/" replace />
  }

  async function onSubmit(values) {
    setServerError('')

    try {
      await registerAccount(values)
      toast({
        type: 'success',
        message: 'Account created. Sign in with your new credentials.',
      })
      navigate('/login', { replace: true })
    } catch (error) {
      const message =
        error.response?.data?.message || 'Unable to create your account.'

      if (error.response?.status === 409) {
        setError('email', { type: 'server', message })
        return
      }

      setServerError(message)
      toast({ type: 'error', message })
    }
  }

  return (
    <main className="register-page">
      <div className="register-brand">
        <Link to="/login" className="auth-brand-name">
          <span className="auth-brand-mark" aria-hidden="true">+</span>
          <span>MediCare</span>
        </Link>
      </div>
      <section className="register-card">
        <p className="auth-kicker">Join MediCare</p>
        <h1>Create your patient account</h1>
        <p className="auth-subheading">
          Keep your appointments and care information in one place.
        </p>

        <form className="auth-form register-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Input
            label="Full name"
            autoComplete="name"
            placeholder="Your name"
            error={errors.name?.message}
            {...register('name', {
              required: 'Name is required.',
              validate: (value) => value.trim().length > 0 || 'Name is required.',
            })}
          />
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
            autoComplete="new-password"
            placeholder="At least 6 characters"
            error={errors.password?.message}
            {...register('password', {
              required: 'Password is required.',
              minLength: {
                value: 6,
                message: 'Password must be at least 6 characters.',
              },
            })}
          />
          <Input
            label="Phone number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="10-digit phone number"
            error={errors.phone?.message}
            {...register('phone', {
              required: 'Phone number is required.',
              pattern: {
                value: /^\d{10}$/,
                message: 'Phone number must contain exactly 10 digits.',
              },
            })}
          />
          <div className="fixed-role-field">
            <span className="fixed-role-label">Account role</span>
            <span className="fixed-role-value">Patient</span>
          </div>

          {serverError && (
            <p className="auth-server-error" role="alert">{serverError}</p>
          )}

          <Button className="auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Spinner size="small" label="Creating account" />
                Creating account...
              </>
            ) : (
              'Create account'
            )}
          </Button>
        </form>
        <p className="auth-register-prompt">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  )
}
