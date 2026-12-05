import { Navigate } from 'react-router-dom'
import Spinner from '../components/Spinner'
import useAuth from '../hooks/useAuth'

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="screen-center">
        <Spinner label="Restoring your session" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/403" replace />
  }

  return children
}
