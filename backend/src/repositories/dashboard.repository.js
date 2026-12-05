const { pool } = require('../config/db')

async function scalar(executor, sql, values = []) {
  const [rows] = await executor.execute(sql, values)
  return Number(rows[0]?.value || 0)
}

async function countPatientUpcomingAppointments(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     WHERE p.user_id = ?
       AND a.status IN ('CONFIRMED')
       AND TIMESTAMP(a.appointment_date, a.slot_time) >= NOW()`,
    [userId],
  )
}

async function countPatientActivePrescriptions(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM prescriptions pr
     JOIN patients p ON p.id = pr.patient_id
     WHERE p.user_id = ?`,
    [userId],
  )
}

async function countPatientLabReportsReady(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM lab_bookings lb
     JOIN patients p ON p.id = lb.patient_id
     WHERE p.user_id = ? AND lb.status = 'REPORT_READY'`,
    [userId],
  )
}

async function sumPatientMedicineSpendThisMonth(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COALESCE(SUM(o.total_amount), 0) AS value
     FROM orders o
     JOIN patients p ON p.id = o.patient_id
     WHERE p.user_id = ?
       AND o.status != 'CANCELLED'
       AND o.created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
       AND o.created_at < DATE_ADD(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 MONTH)`,
    [userId],
  )
}

async function findPatientNextAppointment(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT a.id, a.appointment_date, a.slot_time, a.reason, a.status,
            u.name AS doctor_name, d.specialization
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN doctors d ON d.id = a.doctor_id
     JOIN users u ON u.id = d.user_id
     WHERE p.user_id = ?
       AND a.status = 'CONFIRMED'
       AND TIMESTAMP(a.appointment_date, a.slot_time) >= NOW()
     ORDER BY a.appointment_date ASC, a.slot_time ASC
     LIMIT 1`,
    [userId],
  )
  return rows[0] || null
}

async function findPatientRecentVisits(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT a.id, a.appointment_date, a.slot_time, a.reason, a.status,
            u.name AS doctor_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN doctors d ON d.id = a.doctor_id
     JOIN users u ON u.id = d.user_id
     WHERE p.user_id = ?
       AND a.status IN ('COMPLETED', 'NO_SHOW', 'CANCELLED')
     ORDER BY a.appointment_date DESC, a.slot_time DESC
     LIMIT 10`,
    [userId],
  )
  return rows
}

async function countPatientNotifications(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT
       (SELECT COUNT(*)
        FROM appointments a
        JOIN patients p ON p.id = a.patient_id
        WHERE p.user_id = ?
          AND a.status = 'CONFIRMED'
          AND TIMESTAMP(a.appointment_date, a.slot_time) >= NOW())
       +
       (SELECT COUNT(*)
        FROM lab_bookings lb
        JOIN patients p ON p.id = lb.patient_id
        WHERE p.user_id = ?
          AND lb.status = 'REPORT_READY')
       +
       (SELECT COUNT(*)
        FROM prescriptions pr
        JOIN patients p ON p.id = pr.patient_id
        WHERE p.user_id = ?) AS value`,
    [userId, userId, userId],
  )
}

async function countDoctorTodayAppointments(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM appointments a
     JOIN doctors d ON d.id = a.doctor_id
     WHERE d.user_id = ? AND a.appointment_date = CURDATE()`,
    [userId],
  )
}

async function countDoctorPendingAppointments(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM appointments a
     JOIN doctors d ON d.id = a.doctor_id
     WHERE d.user_id = ?
       AND a.appointment_date = CURDATE()
       AND a.status = 'CONFIRMED'`,
    [userId],
  )
}

async function countDoctorTotalPatients(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(DISTINCT a.patient_id) AS value
     FROM appointments a
     JOIN doctors d ON d.id = a.doctor_id
     WHERE d.user_id = ?`,
    [userId],
  )
}

async function findDoctorTodayQueue(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT a.id, a.slot_time, a.reason, a.status, u.name AS patient_name
     FROM appointments a
     JOIN doctors d ON d.id = a.doctor_id
     JOIN patients p ON p.id = a.patient_id
     JOIN users u ON u.id = p.user_id
     WHERE d.user_id = ? AND a.appointment_date = CURDATE()
     ORDER BY
       CASE a.status WHEN 'CONFIRMED' THEN 1 ELSE 2 END,
       a.slot_time ASC
     LIMIT 10`,
    [userId],
  )
  return rows
}

async function countPendingOrders(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM orders o
     WHERE o.status = 'PENDING'
       AND EXISTS (
         SELECT 1 FROM users u
         WHERE u.id = ? AND u.role = 'PHARMACIST' AND u.is_active = 1
       )`,
    [userId],
  )
}

async function countLowStockMedicines(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM medicines m
     WHERE m.is_active = 1 AND m.stock < 10
       AND EXISTS (
         SELECT 1 FROM users u
         WHERE u.id = ? AND u.role = 'PHARMACIST' AND u.is_active = 1
       )`,
    [userId],
  )
}

async function countOutOfStockMedicines(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM medicines m
     WHERE m.is_active = 1 AND m.stock = 0
       AND EXISTS (
         SELECT 1 FROM users u
         WHERE u.id = ? AND u.role = 'PHARMACIST' AND u.is_active = 1
       )`,
    [userId],
  )
}

async function countExpiredMedicines(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM medicines m
     WHERE m.is_active = 1
       AND m.expiry_date IS NOT NULL
       AND m.expiry_date < CURDATE()
       AND EXISTS (
         SELECT 1 FROM users u
         WHERE u.id = ? AND u.role = 'PHARMACIST' AND u.is_active = 1
       )`,
    [userId],
  )
}

async function countAdminPatients(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM users u
     WHERE u.role = 'PATIENT'
       AND EXISTS (
         SELECT 1 FROM users admin
         WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
       )`,
    [userId],
  )
}

async function countAdminDoctors(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM doctors d
     JOIN users u ON u.id = d.user_id
     WHERE u.is_active = 1
       AND EXISTS (
         SELECT 1 FROM users admin
         WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
       )`,
    [userId],
  )
}

async function countAdminTodayAppointments(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COUNT(*) AS value
     FROM appointments a
     WHERE a.appointment_date = CURDATE()
       AND EXISTS (
         SELECT 1 FROM users admin
         WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
       )`,
    [userId],
  )
}

async function sumAdminRevenue(userId, executor = pool) {
  return scalar(
    executor,
    `SELECT COALESCE((
       SELECT SUM(d.consultation_fee)
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       WHERE a.status = 'COMPLETED'
     ), 0) + COALESCE((
       SELECT SUM(o.total_amount)
       FROM orders o
       WHERE o.status != 'CANCELLED'
     ), 0) AS value
     WHERE EXISTS (
       SELECT 1 FROM users admin
       WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
     )`,
    [userId],
  )
}

async function findAdminAppointmentsLast7Days(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT DATE(dates.appointment_date) AS appointment_date,
            COUNT(a.id) AS appointment_count
     FROM (
       SELECT CURDATE() AS appointment_date
       UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 1 DAY)
       UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 2 DAY)
       UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 3 DAY)
       UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 4 DAY)
       UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 5 DAY)
       UNION ALL SELECT DATE_SUB(CURDATE(), INTERVAL 6 DAY)
     ) dates
     LEFT JOIN appointments a
       ON a.appointment_date = dates.appointment_date
     WHERE EXISTS (
       SELECT 1 FROM users admin
       WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
     )
     GROUP BY dates.appointment_date
     ORDER BY dates.appointment_date ASC`,
    [userId],
  )
  return rows
}

async function findAdminPatientsByDepartment(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT d.specialization,
            COUNT(DISTINCT a.patient_id) AS patient_count
     FROM appointments a
     JOIN doctors d ON d.id = a.doctor_id
     WHERE EXISTS (
       SELECT 1 FROM users admin
       WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
     )
     GROUP BY d.specialization
     ORDER BY patient_count DESC, d.specialization ASC`,
    [userId],
  )
  return rows
}

async function findAdminLatestAppointments(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT a.id, a.appointment_date, a.slot_time, a.status,
            pu.name AS patient_name, du.name AS doctor_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN users pu ON pu.id = p.user_id
     JOIN doctors d ON d.id = a.doctor_id
     JOIN users du ON du.id = d.user_id
     WHERE EXISTS (
       SELECT 1 FROM users admin
       WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
     )
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT 10`,
    [userId],
  )
  return rows
}

async function findAdminLowStockMedicines(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT m.id, m.name, m.stock, m.expiry_date
     FROM medicines m
     WHERE m.is_active = 1 AND m.stock < 10
       AND EXISTS (
         SELECT 1 FROM users admin
         WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
       )
     ORDER BY m.stock ASC, m.name ASC
     LIMIT 10`,
    [userId],
  )
  return rows
}

async function findAdminRecentRegistrations(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT u.id, u.name, u.email, u.phone, u.created_at
     FROM users u
     WHERE u.role = 'PATIENT'
       AND EXISTS (
         SELECT 1 FROM users admin
         WHERE admin.id = ? AND admin.role = 'ADMIN' AND admin.is_active = 1
       )
     ORDER BY u.created_at DESC, u.id DESC
     LIMIT 10`,
    [userId],
  )
  return rows
}

module.exports = {
  countPatientUpcomingAppointments,
  countPatientActivePrescriptions,
  countPatientLabReportsReady,
  sumPatientMedicineSpendThisMonth,
  findPatientNextAppointment,
  findPatientRecentVisits,
  countPatientNotifications,
  countDoctorTodayAppointments,
  countDoctorPendingAppointments,
  countDoctorTotalPatients,
  findDoctorTodayQueue,
  countPendingOrders,
  countLowStockMedicines,
  countOutOfStockMedicines,
  countExpiredMedicines,
  countAdminPatients,
  countAdminDoctors,
  countAdminTodayAppointments,
  sumAdminRevenue,
  findAdminAppointmentsLast7Days,
  findAdminPatientsByDepartment,
  findAdminLatestAppointments,
  findAdminLowStockMedicines,
  findAdminRecentRegistrations,
}
