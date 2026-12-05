import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { CartProvider } from './context/CartContext'
import AppLayout from './layouts/AppLayout'
import ForbiddenPage from './pages/ForbiddenPage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import RegisterPage from './pages/RegisterPage'
import FindDoctorsPage from './pages/FindDoctorsPage'
import DoctorProfilePage from './pages/DoctorProfilePage'
import BookingPage from './pages/BookingPage'
import WritePrescriptionPage from './pages/WritePrescriptionPage'
import PatientPrescriptionsPage from './pages/PatientPrescriptionsPage'
import PatientPrescriptionDetailPage from './pages/PatientPrescriptionDetailPage'
import PharmacyPage from './pages/PharmacyPage'
import PatientOrdersPage from './pages/PatientOrdersPage'
import PatientAppointmentsPage from './pages/PatientAppointmentsPage'
import MedicineManagementPage from './pages/MedicineManagementPage'
import OrderManagementPage from './pages/OrderManagementPage'
import PatientDashboardPage from './pages/PatientDashboardPage'
import DoctorDashboardPage from './pages/DoctorDashboardPage'
import DoctorAppointmentsPage from './pages/DoctorAppointmentsPage'
import DoctorQueuePage from './pages/DoctorQueuePage'
import PharmacistDashboardPage from './pages/PharmacistDashboardPage'
import AdminDashboardPage from './pages/AdminDashboardPage'
import AdminDoctorsPage from './pages/AdminDoctorsPage'
import AdminPatientsPage from './pages/AdminPatientsPage'
import AdminRecordsPage from './pages/AdminRecordsPage'
import ProfilePage from './pages/ProfilePage'
import PatientLabTestsPage from './pages/PatientLabTestsPage'
import AdminLabTestsPage from './pages/AdminLabTestsPage'
import ProtectedRoute from './routes/ProtectedRoute'
import useAuth from './hooks/useAuth'
import Spinner from './components/Spinner'
import { ROLE_HOME } from './utils/roles'

function HomeRedirect() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="screen-center">
        <Spinner label="Restoring your session" />
      </div>
    )
  }

  return <Navigate to={ROLE_HOME[user?.role] || (user ? '/403' : '/login')} replace />
}

function RoleIndex({ role }) {
  return <Navigate to={ROLE_HOME[role]} replace />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/403" element={<ForbiddenPage />} />

      <Route
        path="/patient"
        element={
          <ProtectedRoute allowedRoles={['PATIENT']}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<RoleIndex role="PATIENT" />} />
        <Route path="dashboard" element={<PatientDashboardPage />} />
        <Route path="appointments" element={<PatientAppointmentsPage />} />
        <Route path="doctors" element={<FindDoctorsPage />} />
        <Route path="doctors/:id" element={<DoctorProfilePage />} />
        <Route path="book/:doctorId" element={<BookingPage />} />
        <Route path="prescriptions" element={<PatientPrescriptionsPage />} />
        <Route path="prescriptions/:id" element={<PatientPrescriptionDetailPage />} />
        <Route path="lab-tests" element={<PatientLabTestsPage />} />
        <Route path="pharmacy" element={<PharmacyPage />} />
        <Route path="orders" element={<PatientOrdersPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route
        path="/doctor"
        element={
          <ProtectedRoute allowedRoles={['DOCTOR']}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<RoleIndex role="DOCTOR" />} />
        <Route path="dashboard" element={<DoctorDashboardPage />} />
        <Route path="queue" element={<DoctorQueuePage />} />
        <Route path="appointments" element={<DoctorAppointmentsPage />} />
        <Route path="prescriptions/new/:appointmentId" element={<WritePrescriptionPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route
        path="/pharmacy"
        element={
          <ProtectedRoute allowedRoles={['PHARMACIST']}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<RoleIndex role="PHARMACIST" />} />
        <Route path="dashboard" element={<PharmacistDashboardPage />} />
        <Route path="medicines" element={<MedicineManagementPage />} />
        <Route path="orders" element={<OrderManagementPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<RoleIndex role="ADMIN" />} />
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="doctors" element={<AdminDoctorsPage />} />
        <Route path="patients" element={<AdminPatientsPage />} />
        <Route path="appointments" element={<AdminRecordsPage type="appointments" />} />
        <Route path="prescriptions" element={<AdminRecordsPage type="prescriptions" />} />
        <Route path="medicines" element={<MedicineManagementPage />} />
        <Route path="lab-tests" element={<AdminLabTestsPage />} />
        <Route path="orders" element={<OrderManagementPage readOnly />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <CartProvider>
            <AppRoutes />
          </CartProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
