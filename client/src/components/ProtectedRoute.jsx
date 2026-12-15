import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from './Loader.jsx';

export default function ProtectedRoute({
  children,
  allowedRoles,
  redirectTo = '/login',
  fallbackPath = '/dashboard',
}) {
  const { isAuthenticated, initializing, hasRole } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <Loader fullScreen size="lg" showLabel label="Checking session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    const target = location.pathname === fallbackPath ? '/' : fallbackPath;
    return <Navigate to={target} replace />;
  }

  return children || <Outlet />;
}
