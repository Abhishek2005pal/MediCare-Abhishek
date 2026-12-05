const dashboardRepository = require('../repositories/dashboard.repository')

function formatDate(value) {
  if (!value) return null
  if (typeof value === 'string') return value.slice(0, 10)

  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function getPatientDashboard(userId) {
  const [
    upcomingAppointments,
    activePrescriptions,
    labReportsReady,
    medicineSpend,
    nextAppointment,
    recentVisits,
    notificationCount,
  ] = await Promise.all([
    dashboardRepository.countPatientUpcomingAppointments(userId),
    dashboardRepository.countPatientActivePrescriptions(userId),
    dashboardRepository.countPatientLabReportsReady(userId),
    dashboardRepository.sumPatientMedicineSpendThisMonth(userId),
    dashboardRepository.findPatientNextAppointment(userId),
    dashboardRepository.findPatientRecentVisits(userId),
    dashboardRepository.countPatientNotifications(userId),
  ])

  return {
    upcomingAppointments,
    activePrescriptions,
    labReportsReady,
    medicineSpendThisMonth: medicineSpend,
    nextAppointment: nextAppointment
      ? {
          id: Number(nextAppointment.id),
          date: formatDate(nextAppointment.appointment_date),
          time: nextAppointment.slot_time,
          doctor: nextAppointment.doctor_name,
          specialization: nextAppointment.specialization,
          reason: nextAppointment.reason,
          status: nextAppointment.status,
        }
      : null,
    recentVisits: recentVisits.map((visit) => ({
      id: Number(visit.id),
      date: formatDate(visit.appointment_date),
      time: visit.slot_time,
      doctor: visit.doctor_name,
      reason: visit.reason,
      status: visit.status,
    })),
    notificationCount,
  }
}

async function getDoctorDashboard(userId) {
  const [todayAppointments, pendingCount, totalPatients, queuePreview] =
    await Promise.all([
      dashboardRepository.countDoctorTodayAppointments(userId),
      dashboardRepository.countDoctorPendingAppointments(userId),
      dashboardRepository.countDoctorTotalPatients(userId),
      dashboardRepository.findDoctorTodayQueue(userId),
    ])

  return {
    todayAppointments,
    pendingCount,
    totalPatients,
    todayQueuePreview: queuePreview.map((appointment) => ({
      id: Number(appointment.id),
      time: appointment.slot_time,
      patient: appointment.patient_name,
      reason: appointment.reason,
      status: appointment.status,
    })),
  }
}

async function getPharmacistDashboard(userId) {
  const [pendingOrders, lowStockCount, outOfStockCount, expiredCount] =
    await Promise.all([
      dashboardRepository.countPendingOrders(userId),
      dashboardRepository.countLowStockMedicines(userId),
      dashboardRepository.countOutOfStockMedicines(userId),
      dashboardRepository.countExpiredMedicines(userId),
    ])

  return {
    pendingOrders,
    lowStockCount,
    outOfStockCount,
    expiredCount,
  }
}

async function getAdminDashboard(userId) {
  const [
    totalPatients,
    doctors,
    todayAppointments,
    revenue,
    appointmentsLast7Days,
    patientsByDepartment,
    latestAppointments,
    lowStockMedicines,
    recentRegistrations,
  ] = await Promise.all([
    dashboardRepository.countAdminPatients(userId),
    dashboardRepository.countAdminDoctors(userId),
    dashboardRepository.countAdminTodayAppointments(userId),
    dashboardRepository.sumAdminRevenue(userId),
    dashboardRepository.findAdminAppointmentsLast7Days(userId),
    dashboardRepository.findAdminPatientsByDepartment(userId),
    dashboardRepository.findAdminLatestAppointments(userId),
    dashboardRepository.findAdminLowStockMedicines(userId),
    dashboardRepository.findAdminRecentRegistrations(userId),
  ])

  return {
    totalPatients,
    doctors,
    todayAppointments,
    revenue,
    appointmentsLast7Days: appointmentsLast7Days.map((row) => ({
      date: formatDate(row.appointment_date),
      count: Number(row.appointment_count),
    })),
    patientsByDepartment: patientsByDepartment.map((row) => ({
      department: row.specialization,
      count: Number(row.patient_count),
    })),
    latestAppointments: latestAppointments.map((appointment) => ({
      id: Number(appointment.id),
      date: formatDate(appointment.appointment_date),
      time: appointment.slot_time,
      patient: appointment.patient_name,
      doctor: appointment.doctor_name,
      status: appointment.status,
    })),
    lowStockMedicines: lowStockMedicines.map((medicine) => ({
      id: Number(medicine.id),
      name: medicine.name,
      stock: Number(medicine.stock),
      expiryDate: formatDate(medicine.expiry_date),
    })),
    recentRegistrations: recentRegistrations.map((patient) => ({
      id: Number(patient.id),
      name: patient.name,
      email: patient.email,
      phone: patient.phone,
      registeredAt: patient.created_at,
    })),
  }
}

module.exports = {
  getPatientDashboard,
  getDoctorDashboard,
  getPharmacistDashboard,
  getAdminDashboard,
}
