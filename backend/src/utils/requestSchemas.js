const { z } = require('zod')
const { isCalendarDate } = require('./doctorSchedule')

const EMAIL_MAX_LENGTH = 255
const USER_NAME_MAX_LENGTH = 120
const MAX_BCRYPT_PASSWORD_BYTES = 72
const DAYS_OF_WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

const emailSchema = z
  .string()
  .trim()
  .max(EMAIL_MAX_LENGTH)
  .email()
  .transform((email) => email.toLowerCase())

const passwordLengthSchema = z.string().refine(
  (password) => Buffer.byteLength(password, 'utf8') <= MAX_BCRYPT_PASSWORD_BYTES,
  { message: 'Password must be no more than 72 UTF-8 bytes.' },
)

const passwordSchema = passwordLengthSchema.pipe(z.string().min(6))
const phoneSchema = z.string().regex(/^\d{10}$/, 'Phone must contain exactly 10 digits.')
const timeSchema = z.string().regex(TIME_PATTERN, 'Time must use the HH:MM format.')
const calendarDateSchema = z
  .string()
  .refine(isCalendarDate, 'Date must be a valid YYYY-MM-DD calendar date.')
const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must use the YYYY-MM format.')
  .refine((month) => Number(month.slice(0, 4)) >= 1000, {
    message: 'Month must be in a supported calendar year.',
  })

const registerSchema = z.object({
  name: z.string().trim().min(1).max(USER_NAME_MAX_LENGTH),
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema,
})

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).pipe(passwordLengthSchema),
  role: z.enum(['ADMIN', 'DOCTOR', 'PATIENT', 'PHARMACIST']).optional(),
})

const doctorTimingsSchema = z
  .object({
    days: z
      .array(z.enum(DAYS_OF_WEEK))
      .min(1)
      .max(7)
      .refine((days) => new Set(days).size === days.length, {
        message: 'Days must not contain duplicates.',
      }),
    start: timeSchema,
    end: timeSchema,
    slotMinutes: z.number().int().min(5).max(240),
    lunch: z.tuple([timeSchema, timeSchema]).optional(),
  })
  .superRefine((timings, context) => {
    if (timings.start >= timings.end) {
      context.addIssue({
        code: 'custom',
        path: ['end'],
        message: 'End time must be later than start time.',
      })
    }

    if (timings.lunch) {
      const [lunchStart, lunchEnd] = timings.lunch

      if (
        lunchStart >= lunchEnd ||
        lunchStart < timings.start ||
        lunchEnd > timings.end
      ) {
        context.addIssue({
          code: 'custom',
          path: ['lunch'],
          message: 'Lunch must fall within the doctor schedule.',
        })
      }
    }
  })

const profileSchema = z
  .object({
    name: z.string().trim().min(1).max(USER_NAME_MAX_LENGTH).optional(),
    phone: phoneSchema.optional(),
    address: z.string().max(2000).nullable().optional(),
    age: z.number().int().min(0).max(130).nullable().optional(),
    gender: z.string().max(20).nullable().optional(),
    blood_group: z.string().max(4).nullable().optional(),
    allergies: z.string().max(2000).nullable().optional(),
    emergency_contact: phoneSchema.nullable().optional(),
    timings: doctorTimingsSchema.optional(),
    consultation_fee: z.number().finite().min(0).max(99999999.99).optional(),
    experience_years: z.number().int().min(0).max(65535).optional(),
    specialization: z.string().trim().min(1).max(100).optional(),
    bio: z.string().max(5000).nullable().optional(),
    qualifications: z.string().trim().min(1).max(255).optional(),
  })
  .strict()
  .refine((profile) => Object.keys(profile).length > 0, {
    message: 'Provide at least one profile field to update.',
  })

const passwordUpdateSchema = z.object({
  currentPassword: z.string().min(1).pipe(passwordLengthSchema),
  newPassword: passwordSchema,
})

const doctorIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
})

const resourceIdParamsSchema = z
  .object({
    id: z.coerce.number().int().positive(),
  })
  .strict()

const doctorListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(120).optional(),
    specialization: z.string().trim().min(1).max(100).optional(),
    minExperience: z.coerce.number().int().min(0).max(65535).optional(),
    minRating: z.coerce.number().finite().min(0).max(5).optional(),
    minFee: z.coerce.number().finite().min(0).max(99999999.99).optional(),
    maxFee: z.coerce.number().finite().min(0).max(99999999.99).optional(),
    availability: z.enum(['today', 'tomorrow']).optional(),
    sort: z.enum(['rating', 'fees', 'experience']).default('rating'),
  })
  .strict()
  .refine(
    ({ minFee, maxFee }) =>
      minFee === undefined || maxFee === undefined || minFee <= maxFee,
    {
      path: ['maxFee'],
      message: 'Maximum fee must be greater than or equal to minimum fee.',
    },
  )

const doctorDetailQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(120).optional(),
  })
  .strict()

const reviewSchema = z
  .object({
    appointmentId: z.number().int().positive(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(2000).optional(),
  })
  .strict()

const doctorCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(USER_NAME_MAX_LENGTH),
    email: emailSchema,
    password: passwordSchema,
    phone: phoneSchema,
    specialization: z.string().trim().min(1).max(100),
    qualifications: z.string().trim().min(1).max(255),
    experience_years: z.number().int().min(0).max(65535),
    consultation_fee: z.number().finite().min(0).max(99999999.99),
    bio: z.string().max(5000).nullable().optional(),
    timings: doctorTimingsSchema,
  })
  .strict()

const doctorUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(USER_NAME_MAX_LENGTH).optional(),
    email: emailSchema.optional(),
    phone: phoneSchema.optional(),
    specialization: z.string().trim().min(1).max(100).optional(),
    qualifications: z.string().trim().min(1).max(255).optional(),
    experience_years: z.number().int().min(0).max(65535).optional(),
    consultation_fee: z.number().finite().min(0).max(99999999.99).optional(),
    bio: z.string().max(5000).nullable().optional(),
    timings: doctorTimingsSchema.optional(),
  })
  .strict()
  .refine((fields) => Object.keys(fields).length > 0, {
    message: 'Provide at least one doctor field to update.',
  })

const doctorStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict()

const doctorSlotsQuerySchema = z
  .object({
    date: calendarDateSchema,
  })
  .strict()

const doctorAvailabilityQuerySchema = z
  .object({
    month: monthSchema,
  })
  .strict()

const appointmentListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    period: z.enum(['upcoming', 'past']).optional(),
    status: z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
    date: calendarDateSchema.optional(),
    search: z.string().trim().max(120).optional(),
  })
  .strict()

const appointmentQueueQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(120).optional(),
  })
  .strict()

const appointmentCreateSchema = z
  .object({
    doctorId: z.number().int().positive(),
    patientId: z.number().int().positive().optional(),
    date: calendarDateSchema,
    slotTime: timeSchema,
    reason: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()

const appointmentRescheduleSchema = z
  .object({
    doctorId: z.number().int().positive().optional(),
    date: calendarDateSchema,
    slotTime: timeSchema,
    reason: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()

const appointmentStatusSchema = z
  .object({
    status: z.enum(['COMPLETED', 'NO_SHOW']),
  })
  .strict()

const queryFlagSchema = () =>
  z.preprocess(
    (value) => {
      if (value === 'true' || value === '1') {
        return true
      }

      if (value === 'false' || value === '0') {
        return false
      }

      return value
    },
    z.boolean().optional(),
  )

const medicinePaginationQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(120).optional(),
    category: z.string().trim().min(1).max(100).optional(),
  })
  .strict()

const medicineListQuerySchema = medicinePaginationQuerySchema
  .extend({
    lowStock: queryFlagSchema(),
    outOfStock: queryFlagSchema(),
    expired: queryFlagSchema(),
  })
  .strict()

const medicineCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    category: z.string().trim().min(1).max(100),
    description: z.string().max(5000).nullable().optional(),
    price: z.number().finite().min(0).max(99999999.99),
    stock: z.number().int().min(0).max(4294967295),
    expiryDate: calendarDateSchema.nullable().optional(),
  })
  .strict()

const medicineUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    description: z.string().max(5000).nullable().optional(),
    price: z.number().finite().min(0).max(99999999.99).optional(),
    stock: z.number().int().min(0).max(4294967295).optional(),
    expiryDate: calendarDateSchema.nullable().optional(),
  })
  .strict()
  .refine((fields) => Object.keys(fields).length > 0, {
    message: 'Provide at least one medicine field to update.',
  })

const medicineLowStockQuerySchema = medicinePaginationQuerySchema

const orderCreateSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            medicineId: z.number().int().positive(),
            qty: z.number().int().min(1).max(4294967295),
          })
          .strict(),
      )
      .min(1)
      .max(100),
    prescriptionId: z.number().int().positive().nullable().optional(),
  })
  .strict()

const orderListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(120).optional(),
    status: z.enum(['PENDING', 'DELIVERED', 'CANCELLED']).optional(),
  })
  .strict()

const orderStatusSchema = z
  .object({
    status: z.enum(['DELIVERED', 'CANCELLED']),
  })
  .strict()

const prescriptionItemSchema = z
  .object({
    medicineId: z.number().int().positive(),
    dose: z.string().trim().min(1).max(100),
    frequency: z.string().trim().min(1).max(100),
    duration: z.string().trim().min(1).max(100),
    quantity: z.number().int().min(1).max(4294967295),
  })
  .strict()

const prescriptionCreateSchema = z
  .object({
    appointmentId: z.number().int().positive(),
    notes: z.string().max(5000).nullable().optional(),
    items: z.array(prescriptionItemSchema).min(1).max(100),
  })
  .strict()

const prescriptionUpdateSchema = z
  .object({
    notes: z.string().max(5000).nullable().optional(),
    items: z.array(prescriptionItemSchema).min(1).max(100).optional(),
  })
  .strict()
  .refine((fields) => Object.keys(fields).length > 0, {
    message: 'Provide notes or items to update.',
  })

const prescriptionListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(120).optional(),
    status: z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  })
  .strict()

const medicineSearchQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(120),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict()

const labBookingOrderSchema = z
  .object({
    appointmentId: z.number().int().positive(),
    labTestId: z.number().int().positive(),
  })
  .strict()

const labBookingCreateSchema = z
  .object({
    labTestId: z.number().int().positive(),
    bookingDate: calendarDateSchema,
  })
  .strict()

const labBookingListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(120).optional(),
    status: z.enum(['BOOKED', 'SAMPLE_COLLECTED', 'REPORT_READY']).optional(),
  })
  .strict()

const labBookingStatusSchema = z
  .object({
    status: z.enum(['BOOKED', 'SAMPLE_COLLECTED', 'REPORT_READY']),
  })
  .strict()

const labTestCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    description: z.string().max(5000).nullable().optional(),
    price: z.number().finite().min(0).max(99999999.99),
    turnaroundHours: z.number().int().min(0).max(65535),
  })
  .strict()

const labTestUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    description: z.string().max(5000).nullable().optional(),
    price: z.number().finite().min(0).max(99999999.99).optional(),
    turnaroundHours: z.number().int().min(0).max(65535).optional(),
  })
  .strict()
  .refine((fields) => Object.keys(fields).length > 0, {
    message: 'Provide at least one lab test field to update.',
  })

const labTestListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(120).optional(),
  })
  .strict()

const adminListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(120).optional(),
  })
  .strict()

const adminExportParamsSchema = z
  .object({
    type: z.enum(['appointments', 'patients', 'orders']),
  })
  .strict()

module.exports = {
  adminExportParamsSchema,
  adminListQuerySchema,
  appointmentCreateSchema,
  appointmentListQuerySchema,
  appointmentQueueQuerySchema,
  appointmentRescheduleSchema,
  appointmentStatusSchema,
  doctorCreateSchema,
  doctorAvailabilityQuerySchema,
  doctorDetailQuerySchema,
  doctorIdParamsSchema,
  doctorListQuerySchema,
  doctorSlotsQuerySchema,
  doctorStatusSchema,
  doctorTimingsSchema,
  doctorUpdateSchema,
  labBookingCreateSchema,
  labBookingListQuerySchema,
  labBookingOrderSchema,
  labBookingStatusSchema,
  labTestCreateSchema,
  labTestListQuerySchema,
  labTestUpdateSchema,
  loginSchema,
  medicineCreateSchema,
  medicineListQuerySchema,
  medicineLowStockQuerySchema,
  medicineSearchQuerySchema,
  medicineUpdateSchema,
  orderCreateSchema,
  orderListQuerySchema,
  orderStatusSchema,
  passwordUpdateSchema,
  prescriptionCreateSchema,
  prescriptionListQuerySchema,
  prescriptionUpdateSchema,
  profileSchema,
  registerSchema,
  resourceIdParamsSchema,
  reviewSchema,
}
