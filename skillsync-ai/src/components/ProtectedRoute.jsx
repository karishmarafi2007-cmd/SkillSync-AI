import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children }) => {
  const { user, authReady, authError } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return <div className="auth-loading" role="status">Restoring your secure session…</div>;
  }

  if (authError) {
    return <div className="auth-storage-error" role="alert">{authError}</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
};

export default ProtectedRoute;
