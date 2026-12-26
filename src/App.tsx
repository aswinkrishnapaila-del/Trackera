import { Loader2 } from "lucide-react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"

import { AdminLayout } from "@/components/admin/AdminLayout"
import { ProtectedRoute } from "@/components/ProtectedRoute"
import { StudentLayout } from "@/components/student/StudentLayout"
import { Toaster } from "@/components/ui/sonner"
import { AuthProvider, useAuth } from "@/context/AuthContext"
import { AdminDashboard } from "@/pages/admin/AdminDashboard"
import { EventForm } from "@/pages/admin/EventForm"
import { AuthPage } from "@/pages/AuthPage"
import { MyEvents } from "@/pages/student/MyEvents"
import { StudentFeed } from "@/pages/student/StudentFeed"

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
        path="/admin"
        element={
          <ProtectedRoute allowedRole="institution">
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="create" element={<EventForm />} />
        <Route path="edit/:id" element={<EventForm />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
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
