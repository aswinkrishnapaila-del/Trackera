import { Loader2, LogOut } from "lucide-react"
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom"

import { ProtectedRoute } from "@/components/ProtectedRoute"
import { StudentLayout } from "@/components/student/StudentLayout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { Toaster } from "@/components/ui/sonner"
import { AuthProvider, useAuth } from "@/context/AuthContext"
import { AuthPage } from "@/pages/AuthPage"
import { MyEvents } from "@/pages/student/MyEvents"
import { StudentFeed } from "@/pages/student/StudentFeed"
import type { UserRole } from "@/types"

function RootRedirect() {
  const { user, profile, loading } = useAuth()

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading authentication"
        className="flex min-h-svh items-center justify-center bg-background text-muted-foreground"
      >
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!user || !profile) {
    return <Navigate to="/login" replace />
  }

  return (
    <Navigate
      to={profile.role === "institution" ? "/admin" : "/student"}
      replace
    />
  )
}

function RolePortalPlaceholder({
  role,
  title,
  description,
}: {
  role: UserRole
  title: string
  description: string
}) {
  const { profile, signOut, switchMockRole } = useAuth()
  const navigate = useNavigate()
  const isMockMode = import.meta.env.VITE_USE_MOCK === "true"

  async function handleSignOut() {
    await signOut()
    navigate("/login", { replace: true })
  }

  function handleSwitchRole() {
    const targetRole: UserRole = role === "student" ? "institution" : "student"
    switchMockRole(targetRole)
    navigate(targetRole === "institution" ? "/admin" : "/student", {
      replace: true,
    })
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
            <Badge variant="secondary" className="capitalize">
              {profile?.role ?? role}
            </Badge>
          </div>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border bg-muted/40 p-3 text-sm">
            <p className="font-medium">{profile?.full_name}</p>
            <p className="text-muted-foreground">{profile?.email}</p>
            {profile?.department ? (
              <p className="text-xs text-muted-foreground">
                Department: {profile.department}
              </p>
            ) : null}
            {profile?.institution_name ? (
              <p className="text-xs text-muted-foreground">
                Institution: {profile.institution_name}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void handleSignOut()
              }}
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </Button>
            {isMockMode ? (
              <Button type="button" variant="ghost" onClick={handleSwitchRole}>
                Switch to {role === "student" ? "Institution" : "Student"}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </main>
  )
}

/** Application route tree wrapped inside a router in App or MemoryRouter in tests. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<AuthPage />} />
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRole="student">
            <StudentLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<StudentFeed />} />
        <Route path="my-events" element={<MyEvents />} />
        <Route path="*" element={<Navigate to="/student" replace />} />
      </Route>
      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRole="institution">
            <RolePortalPlaceholder
              role="institution"
              title="Institution Admin Portal"
              description="Event management, attendee rosters, and push broadcasts will live here."
            />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

/** Root application shell with BrowserRouter, AuthProvider, and Sonner Toaster. */
export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
