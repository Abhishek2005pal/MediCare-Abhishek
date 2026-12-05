import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import api from '../api/axios'
import Button from '../components/Button'
import ErrorState from '../components/ErrorState'
import Input from '../components/Input'
import { Skeleton } from '../components/Spinner'
import useAuth from '../hooks/useAuth'
import useToast from '../hooks/useToast'

const WEEKDAYS = [
  ['MON', 'Monday'],
  ['TUE', 'Tuesday'],
  ['WED', 'Wednesday'],
  ['THU', 'Thursday'],
  ['FRI', 'Friday'],
  ['SAT', 'Saturday'],
  ['SUN', 'Sunday'],
]

function getProfileValues(user) {
  const profile = user?.profile || {}
  const timings = profile.timings || {}

  return {
    name: user?.name || '',
    phone: user?.phone || '',
    address: profile.address || '',
    age: profile.age ?? '',
    gender: profile.gender || '',
    blood_group: profile.blood_group || '',
    allergies: profile.allergies || '',
    emergency_contact: profile.emergency_contact || '',
    specialization: profile.specialization || '',
    qualifications: profile.qualifications || '',
    bio: profile.bio || '',
    consultation_fee: profile.consultation_fee ?? '',
    experience_years: profile.experience_years ?? '',
    timings: {
      days: Array.isArray(timings.days) ? timings.days : [],
      start: timings.start || '',
      end: timings.end || '',
      slotMinutes: timings.slotMinutes ?? '',
      lunchStart: timings.lunch?.[0] || '',
      lunchEnd: timings.lunch?.[1] || '',
    },
  }
}

function getProfilePayload(values, role) {
  const payload = {
    name: values.name.trim(),
    phone: values.phone.trim(),
  }

  if (role === 'PATIENT') {
    payload.address = values.address.trim() || null
    payload.age = values.age === '' ? null : Number(values.age)
    payload.gender = values.gender.trim() || null
    payload.blood_group = values.blood_group.trim() || null
    payload.allergies = values.allergies.trim() || null
    payload.emergency_contact = values.emergency_contact.trim() || null
  }

  if (role === 'DOCTOR') {
    const {
      lunchStart,
      lunchEnd,
      ...timings
    } = values.timings

    payload.specialization = values.specialization.trim()
    payload.qualifications = values.qualifications.trim()
    payload.bio = values.bio.trim() || null
    payload.consultation_fee = Number(values.consultation_fee)
    payload.experience_years = Number(values.experience_years)
    payload.timings = {
      ...timings,
      slotMinutes: Number(timings.slotMinutes),
      ...(lunchStart && lunchEnd ? { lunch: [lunchStart, lunchEnd] } : {}),
    }
  }

  return payload
}

function applyServerErrors(errors, setError, allowedFields) {
  if (!Array.isArray(errors)) return false
  let applied = false

  errors.forEach(({ field, message }) => {
    const path = field === 'timings.lunch' ? 'timings.lunchEnd' : field
    if (allowedFields.includes(path) && message) {
      setError(path, { type: 'server', message })
      applied = true
    }
  })

  return applied
}

function validateLunch(_, values) {
  const timings = values.timings || {}
  const { start, end, lunchStart, lunchEnd } = timings

  if (!lunchStart && !lunchEnd) return true
  if (!lunchStart || !lunchEnd) return 'Provide both lunch break times.'
  if (
    lunchStart >= lunchEnd ||
    lunchStart < start ||
    lunchEnd > end
  ) {
    return 'Lunch break must fall within the doctor schedule.'
  }
  return true
}

export default function ProfilePage() {
  const { updateUser } = useAuth()
  const toast = useToast()
  const [profileUser, setProfileUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retry, setRetry] = useState(0)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: getProfileValues(null),
  })

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPassword,
    setError: setPasswordError,
    formState: { errors: passwordErrors },
  } = useForm({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
  })

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')

    api
      .get('/auth/me', { signal: controller.signal })
      .then(({ data }) => {
        setProfileUser(data.user)
        reset(getProfileValues(data.user))
        updateUser(data.user)
      })
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') return
        setLoadError(
          requestError.response?.data?.message ||
            'Unable to load your profile.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [retry, reset, updateUser])

  async function saveProfile(values) {
    setSavingProfile(true)
    const role = profileUser?.role

    try {
      const { data } = await api.put(
        '/profile',
        getProfilePayload(values, role),
      )
      setProfileUser(data.user)
      updateUser(data.user)
      reset(getProfileValues(data.user))
      toast({ type: 'success', message: 'Profile updated successfully.' })
    } catch (requestError) {
      const message =
        requestError.response?.data?.message ||
        'Unable to update your profile.'
      const allowedFields = [
        'name',
        'phone',
        'address',
        'age',
        'gender',
        'blood_group',
        'allergies',
        'emergency_contact',
        'specialization',
        'qualifications',
        'bio',
        'consultation_fee',
        'experience_years',
        'timings.days',
        'timings.start',
        'timings.end',
        'timings.slotMinutes',
        'timings.lunchStart',
        'timings.lunchEnd',
      ]

      applyServerErrors(
        requestError.response?.data?.errors,
        setError,
        allowedFields,
      )
      toast({ type: 'error', message })
    } finally {
      setSavingProfile(false)
    }
  }

  async function savePassword(values) {
    setSavingPassword(true)

    try {
      const { data } = await api.put('/profile/password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      })
      resetPassword()
      toast({
        type: 'success',
        message: data.message || 'Password updated successfully.',
      })
    } catch (requestError) {
      const message =
        requestError.response?.data?.message ||
        'Unable to update your password.'
      const mapped = applyServerErrors(
        requestError.response?.data?.errors,
        setPasswordError,
        ['currentPassword', 'newPassword'],
      )

      if (!mapped) {
        const field =
          message === 'Current password is incorrect.'
            ? 'currentPassword'
            : requestError.response?.status === 400
              ? 'newPassword'
              : 'currentPassword'
        setPasswordError(field, { type: 'server', message })
      }

      toast({ type: 'error', message })
    } finally {
      setSavingPassword(false)
    }
  }

  if (loading) {
    return (
      <section className="profile-page">
        <header className="page-heading">
          <div>
            <p className="eyebrow">Account</p>
            <h1>Profile</h1>
          </div>
        </header>
        <div className="profile-loading-card">
          <Skeleton rows={6} />
        </div>
      </section>
    )
  }

  if (loadError) {
    return (
      <section className="profile-page">
        <header className="page-heading">
          <div>
            <p className="eyebrow">Account</p>
            <h1>Profile</h1>
          </div>
        </header>
        <ErrorState
          title="Couldn't load your profile"
          message={loadError}
          onRetry={() => setRetry((value) => value + 1)}
        />
      </section>
    )
  }

  const role = profileUser?.role

  return (
    <section className="profile-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Account</p>
          <h1>Profile</h1>
          <p>Manage your personal information and security settings.</p>
        </div>
      </header>

      <form
        className="profile-card"
        onSubmit={handleSubmit(saveProfile)}
        noValidate
      >
        <div className="profile-card-heading">
          <div>
            <h2>Personal information</h2>
            <p>Update the details associated with your account.</p>
          </div>
        </div>

        <div className="profile-form-grid">
          <Input
            label="Full name"
            autoComplete="name"
            error={errors.name?.message}
            disabled={savingProfile}
            {...register('name', {
              required: 'Name is required.',
              validate: (value) => value.trim().length > 0 || 'Name is required.',
            })}
          />
          <Input
            label="Email"
            type="email"
            value={profileUser?.email || ''}
            readOnly
          />
          <Input
            label="Phone"
            type="tel"
            inputMode="numeric"
            maxLength="10"
            autoComplete="tel"
            error={errors.phone?.message}
            disabled={savingProfile}
            {...register('phone', {
              required: 'Phone is required.',
              pattern: {
                value: /^\d{10}$/,
                message: 'Phone must contain exactly 10 digits.',
              },
            })}
          />
          {role === 'PATIENT' && (
            <Input
              label="Address"
              autoComplete="street-address"
              error={errors.address?.message}
              disabled={savingProfile}
              {...register('address', {
                maxLength: {
                  value: 2000,
                  message: 'Address must be 2000 characters or fewer.',
                },
              })}
            />
          )}
        </div>

        {role === 'PATIENT' && (
          <section className="profile-role-section">
            <div className="profile-card-heading">
              <div>
                <h2>Health information</h2>
                <p>Keep your patient details up to date.</p>
              </div>
            </div>
            <div className="profile-form-grid">
              <Input
                label="Age"
                type="number"
                min="0"
                max="130"
                step="1"
                error={errors.age?.message}
                disabled={savingProfile}
                {...register('age', {
                  setValueAs: (value) => value === '' ? null : Number(value),
                  validate: (value) =>
                    value === null ||
                    (Number.isInteger(value) && value >= 0 && value <= 130) ||
                    'Age must be a whole number from 0 to 130.',
                })}
              />
              <Input
                label="Gender"
                maxLength="20"
                error={errors.gender?.message}
                disabled={savingProfile}
                {...register('gender', {
                  maxLength: {
                    value: 20,
                    message: 'Gender must be 20 characters or fewer.',
                  },
                })}
              />
              <Input
                label="Blood group"
                maxLength="4"
                error={errors.blood_group?.message}
                disabled={savingProfile}
                {...register('blood_group', {
                  maxLength: {
                    value: 4,
                    message: 'Blood group must be 4 characters or fewer.',
                  },
                })}
              />
              <Input
                label="Emergency contact"
                type="tel"
                inputMode="numeric"
                maxLength="10"
                error={errors.emergency_contact?.message}
                disabled={savingProfile}
                {...register('emergency_contact', {
                  validate: (value) =>
                    !value || /^\d{10}$/.test(value) ||
                    'Emergency contact must contain exactly 10 digits.',
                })}
              />
            </div>
            <label className="profile-textarea-field">
              <span>Allergies</span>
              <textarea
                rows="3"
                maxLength="2000"
                disabled={savingProfile}
                className={errors.allergies ? 'form-control form-control-error' : 'form-control'}
                aria-invalid={Boolean(errors.allergies)}
                {...register('allergies', {
                  maxLength: {
                    value: 2000,
                    message: 'Allergies must be 2000 characters or fewer.',
                  },
                })}
              />
              {errors.allergies?.message && (
                <span className="field-error">{errors.allergies.message}</span>
              )}
            </label>
          </section>
        )}

        {role === 'DOCTOR' && (
          <section className="profile-role-section">
            <div className="profile-card-heading">
              <div>
                <h2>Professional information</h2>
                <p>Manage your public profile and appointment schedule.</p>
              </div>
            </div>
            <div className="profile-form-grid">
              <Input
                label="Specialization"
                maxLength="100"
                error={errors.specialization?.message}
                disabled={savingProfile}
                {...register('specialization', {
                  required: 'Specialization is required.',
                  validate: (value) =>
                    value.trim().length > 0 || 'Specialization is required.',
                  maxLength: {
                    value: 100,
                    message: 'Specialization must be 100 characters or fewer.',
                  },
                })}
              />
              <Input
                label="Qualifications"
                maxLength="255"
                error={errors.qualifications?.message}
                disabled={savingProfile}
                {...register('qualifications', {
                  required: 'Qualifications are required.',
                  validate: (value) =>
                    value.trim().length > 0 || 'Qualifications are required.',
                  maxLength: {
                    value: 255,
                    message: 'Qualifications must be 255 characters or fewer.',
                  },
                })}
              />
              <Input
                label="Experience (years)"
                type="number"
                min="0"
                max="65535"
                step="1"
                error={errors.experience_years?.message}
                disabled={savingProfile}
                {...register('experience_years', {
                  required: 'Experience is required.',
                  setValueAs: (value) => value === '' ? undefined : Number(value),
                  validate: (value) =>
                    (Number.isInteger(value) && value >= 0 && value <= 65535) ||
                    'Experience must be a whole number from 0 to 65535.',
                })}
              />
              <Input
                label="Consultation fee (₹)"
                type="number"
                min="0"
                step="0.01"
                error={errors.consultation_fee?.message}
                disabled={savingProfile}
                {...register('consultation_fee', {
                  required: 'Consultation fee is required.',
                  setValueAs: (value) => value === '' ? undefined : Number(value),
                  validate: (value) =>
                    (Number.isFinite(value) && value >= 0) ||
                    'Consultation fee must be at least 0.',
                })}
              />
            </div>
            <label className="profile-textarea-field">
              <span>Bio</span>
              <textarea
                rows="4"
                maxLength="5000"
                disabled={savingProfile}
                className={errors.bio ? 'form-control form-control-error' : 'form-control'}
                aria-invalid={Boolean(errors.bio)}
                {...register('bio', {
                  maxLength: {
                    value: 5000,
                    message: 'Bio must be 5000 characters or fewer.',
                  },
                })}
              />
              {errors.bio?.message && (
                <span className="field-error">{errors.bio.message}</span>
              )}
            </label>

            <fieldset className="profile-schedule-fieldset">
              <legend>Weekly timings</legend>
              <div className="profile-weekday-grid">
                {WEEKDAYS.map(([day, label]) => (
                  <label key={day}>
                    <input
                      type="checkbox"
                      value={day}
                      disabled={savingProfile}
                      {...register('timings.days', {
                        validate: (days) =>
                          (Array.isArray(days) && days.length > 0) ||
                          'Select at least one working day.',
                      })}
                    />
                    {label}
                  </label>
                ))}
              </div>
              {errors.timings?.days?.message && (
                <span className="field-error">{errors.timings.days.message}</span>
              )}

              <div className="profile-schedule-grid">
                <Input
                  label="Start time"
                  type="time"
                  error={errors.timings?.start?.message}
                  disabled={savingProfile}
                  {...register('timings.start', {
                    required: 'Start time is required.',
                  })}
                />
                <Input
                  label="End time"
                  type="time"
                  error={errors.timings?.end?.message}
                  disabled={savingProfile}
                  {...register('timings.end', {
                    required: 'End time is required.',
                    validate: (value, values) =>
                      !values.timings.start ||
                      value > values.timings.start ||
                      'End time must be later than start time.',
                  })}
                />
                <Input
                  label="Slot length (minutes)"
                  type="number"
                  min="5"
                  max="240"
                  step="1"
                  error={errors.timings?.slotMinutes?.message}
                  disabled={savingProfile}
                  {...register('timings.slotMinutes', {
                    required: 'Slot length is required.',
                    setValueAs: (value) => value === '' ? undefined : Number(value),
                    validate: (value) =>
                      (Number.isInteger(value) && value >= 5 && value <= 240) ||
                      'Slot length must be an integer from 5 to 240.',
                  })}
                />
                <Input
                  label="Lunch break start"
                  type="time"
                  error={errors.timings?.lunchStart?.message}
                  disabled={savingProfile}
                  {...register('timings.lunchStart', {
                    validate: validateLunch,
                  })}
                />
                <Input
                  label="Lunch break end"
                  type="time"
                  error={errors.timings?.lunchEnd?.message}
                  disabled={savingProfile}
                  {...register('timings.lunchEnd', {
                    validate: validateLunch,
                  })}
                />
              </div>
            </fieldset>
          </section>
        )}

        <div className="profile-actions">
          <Button type="submit" disabled={savingProfile}>
            {savingProfile ? 'Saving…' : 'Save profile'}
          </Button>
        </div>
      </form>

      <form
        className="profile-card password-card"
        onSubmit={handlePasswordSubmit(savePassword)}
        noValidate
      >
        <div className="profile-card-heading">
          <div>
            <h2>Change password</h2>
            <p>Choose a password with at least 6 characters.</p>
          </div>
        </div>
        <div className="profile-form-grid">
          <Input
            label="Current password"
            type="password"
            autoComplete="current-password"
            error={passwordErrors.currentPassword?.message}
            disabled={savingPassword}
            {...registerPassword('currentPassword', {
              required: 'Current password is required.',
            })}
          />
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            error={passwordErrors.newPassword?.message}
            disabled={savingPassword}
            {...registerPassword('newPassword', {
              required: 'New password is required.',
              minLength: {
                value: 6,
                message: 'Password must be at least 6 characters.',
              },
            })}
          />
          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            error={passwordErrors.confirmNewPassword?.message}
            disabled={savingPassword}
            {...registerPassword('confirmNewPassword', {
              required: 'Confirm your new password.',
              validate: (value, values) =>
                value === values.newPassword || 'Passwords do not match.',
            })}
          />
        </div>
        <div className="profile-actions">
          <Button type="submit" disabled={savingPassword}>
            {savingPassword ? 'Updating…' : 'Update password'}
          </Button>
        </div>
      </form>
    </section>
  )
}
