/**
 * Yoga T20: pages only for logged-in customers that send a visitor to Login
 * first and bring them back afterwards (Login honours ?next=).
 * Used for Book Doctor — logged-out visitors don't see it.
 */
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const LoginFirstRoute = ({ children }) => {
  const { token } = useAuth() || {};
  const location = useLocation();
  if (!token) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return children;
};

export default LoginFirstRoute;
