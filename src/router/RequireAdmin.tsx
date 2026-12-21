import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "@/auth/useAuth";

export function RequireAdmin() {
  const { hasAccessToken, role } = useAuth();
  const location = useLocation();

  if (!hasAccessToken) {
    return <Navigate to="/login" replace state={{ returnTo: location.pathname }} />;
  }

  if (role !== "ADMIN") return <Navigate to="/" replace />;

  return <Outlet />;
}
