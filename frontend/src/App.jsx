import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import AppLayout from './layouts/AppLayout'
import ForbiddenPage from './pages/ForbiddenPage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import PlaceholderPage from './pages/PlaceholderPage'
import RegisterPage from './pages/RegisterPage'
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
        <Route path="dashboard" element={<PlaceholderPage title="Patient Dashboard" />} />
        <Route path="appointments" element={<PlaceholderPage title="My Appointments" />} />
        <Route path="doctors" element={<PlaceholderPage title="Find Doctors" />} />
        <Route path="prescriptions" element={<PlaceholderPage title="Prescriptions" />} />
        <Route path="lab-tests" element={<PlaceholderPage title="Lab Tests" />} />
        <Route path="pharmacy" element={<PlaceholderPage title="Pharmacy" />} />
        <Route path="profile" element={<PlaceholderPage title="Profile" />} />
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
        <Route path="dashboard" element={<PlaceholderPage title="Doctor Dashboard" />} />
        <Route path="queue" element={<PlaceholderPage title="Today's Queue" />} />
        <Route path="appointments" element={<PlaceholderPage title="Appointments" />} />
        <Route path="profile" element={<PlaceholderPage title="Profile" />} />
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
        <Route path="dashboard" element={<PlaceholderPage title="Pharmacist Dashboard" />} />
        <Route path="medicines" element={<PlaceholderPage title="Medicines" />} />
        <Route path="orders" element={<PlaceholderPage title="Orders" />} />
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
        <Route path="dashboard" element={<PlaceholderPage title="Admin Overview" />} />
        <Route path="doctors" element={<PlaceholderPage title="Doctors" />} />
        <Route path="patients" element={<PlaceholderPage title="Patients" />} />
        <Route path="appointments" element={<PlaceholderPage title="Appointments" />} />
        <Route path="prescriptions" element={<PlaceholderPage title="Prescriptions" />} />
        <Route path="medicines" element={<PlaceholderPage title="Medicines" />} />
        <Route path="lab-tests" element={<PlaceholderPage title="Lab Tests" />} />
        <Route path="orders" element={<PlaceholderPage title="Orders" />} />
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
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
