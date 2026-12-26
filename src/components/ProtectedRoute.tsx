import type { ReactNode } from "react"
import { Loader2 } from "lucide-react"
import { Navigate, Outlet, useLocation } from "react-router-dom"

import { useAuth } from "@/context/AuthContext"
import type { UserRole } from "@/types"

interface ProtectedRouteProps {
  allowedRole: UserRole
  children?: ReactNode
}

/** Guards child routes by authentication status and required campus role. */
export function ProtectedRoute({ allowedRole, children }: ProtectedRouteProps) {
  const { user, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading authentication"
        className="flex min-h-svh flex-col items-center justify-center gap-3 bg-background text-muted-foreground"
      >
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm font-medium">Verifying your session…</p>
      </div>
    )
  }

  if (!user || !profile) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (profile.role !== allowedRole) {
    const fallbackPath = profile.role === "institution" ? "/admin" : "/student"
    return <Navigate to={fallbackPath} replace />
  }

  return <>{children ?? <Outlet />}</>
}

export default ProtectedRoute
