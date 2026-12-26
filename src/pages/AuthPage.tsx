import {
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react"
import {
  AlertCircle,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  GraduationCap,
  Loader2,
  LogOut,
} from "lucide-react"
import { Navigate, useLocation, useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MOCK_INSTITUTION_INVITE_CODE, useAuth } from "@/context/AuthContext"
import type { UserRole } from "@/types"

type AuthTab = "login" | "signup"

interface RedirectLocationState {
  from?: {
    pathname?: string
    search?: string
    hash?: string
  }
}

function roleDestination(role: UserRole): string {
  return role === "institution" ? "/admin" : "/student"
}

function resolveSafeDestination(state: unknown, role: UserRole): string {
  const targetPath = roleDestination(role)
  const from = (state as RedirectLocationState | null)?.from
  const pathname = from?.pathname

  if (
    pathname &&
    (pathname === targetPath || pathname.startsWith(`${targetPath}/`))
  ) {
    return `${pathname}${from.search ?? ""}${from.hash ?? ""}`
  }

  return targetPath
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  if (error && typeof error === "object") {
    const message = (error as { message?: unknown }).message
    if (typeof message === "string" && message.trim()) {
      return message
    }
  }
  return fallback
}

/** Authentication gateway supporting tabbed Login, role-based Sign Up, and mock demo access. */
export function AuthPage() {
  const { user, profile, loading, signIn, signUp, signOut, switchMockRole } =
    useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const isMockMode = import.meta.env.VITE_USE_MOCK === "true"

  const [activeTab, setActiveTab] = useState<AuthTab>("login")
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [invalidField, setInvalidField] = useState<string | null>(null)
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null
  )

  const [loginEmail, setLoginEmail] = useState("")
  const [loginPassword, setLoginPassword] = useState("")

  const [signUpRole, setSignUpRole] = useState<UserRole>("student")
  const [fullName, setFullName] = useState("")
  const [department, setDepartment] = useState("")
  const [institutionName, setInstitutionName] = useState("")
  const [inviteCode, setInviteCode] = useState("")
  const [signUpEmail, setSignUpEmail] = useState("")
  const [signUpPassword, setSignUpPassword] = useState("")

  const errorBannerRef = useRef<HTMLDivElement>(null)
  const studentRadioRef = useRef<HTMLButtonElement>(null)
  const institutionRadioRef = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (errorMessage && !invalidField) {
      errorBannerRef.current?.focus()
    }
  }, [errorMessage, invalidField])

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading authentication"
        className="flex min-h-svh flex-col items-center justify-center gap-3 bg-background text-muted-foreground"
      >
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm font-medium">Loading Trackera…</p>
      </div>
    )
  }

  if (user && profile) {
    return (
      <Navigate
        to={resolveSafeDestination(location.state, profile.role)}
        replace
      />
    )
  }

  if (user && !profile) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center bg-gradient-to-b from-background via-muted/30 to-background px-4 py-10">
        <Card className="w-full max-w-md border-border/80 shadow-lg">
          <CardHeader>
            <CardTitle className="text-lg">
              Account Profile Unavailable
            </CardTitle>
            <CardDescription>
              Signed in as {user.email ?? "your account"}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                Your campus profile could not be loaded or does not have an
                assigned role yet. Please sign out and try again or contact your
                administrator.
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                void signOut()
              }}
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  function showValidationError(message: string, fieldId?: string) {
    setErrorMessage(message)
    setInvalidField(fieldId ?? null)
    if (fieldId) {
      document.getElementById(fieldId)?.focus()
    }
  }

  function clearFieldError(fieldId: string) {
    if (invalidField === fieldId || (errorMessage && !invalidField)) {
      setErrorMessage(null)
      setInvalidField(null)
    }
  }

  function handleTabChange(nextValue: string) {
    setActiveTab(nextValue === "signup" ? "signup" : "login")
    setErrorMessage(null)
    setInvalidField(null)
    setConfirmationEmail(null)
  }

  function handleRoleChange(nextRole: UserRole) {
    setSignUpRole(nextRole)
    setErrorMessage(null)
    setInvalidField(null)
  }

  function handleRoleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (
      event.key === "ArrowRight" ||
      event.key === "ArrowDown" ||
      event.key === "ArrowLeft" ||
      event.key === "ArrowUp"
    ) {
      event.preventDefault()
      const nextRole: UserRole =
        signUpRole === "student" ? "institution" : "student"
      handleRoleChange(nextRole)
      if (nextRole === "institution") {
        institutionRadioRef.current?.focus()
      } else {
        studentRadioRef.current?.focus()
      }
    }
  }

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)
    setInvalidField(null)
    setConfirmationEmail(null)

    if (!loginEmail.trim()) {
      showValidationError("Please enter your email address.", "login-email")
      return
    }
    if (!loginPassword) {
      showValidationError("Please enter your password.", "login-password")
      return
    }

    setSubmitting(true)
    try {
      await signIn(loginEmail.trim(), loginPassword)
      toast.success("Welcome back!")
    } catch (error) {
      const message = getErrorMessage(
        error,
        "Unable to sign in. Please check your credentials."
      )
      showValidationError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSignUpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)
    setInvalidField(null)
    setConfirmationEmail(null)

    if (signUpRole === "student") {
      if (!fullName.trim()) {
        showValidationError("Please enter your full name.", "signup-fullname")
        return
      }
      if (!department.trim()) {
        showValidationError(
          "Please enter your academic department.",
          "signup-department"
        )
        return
      }
    } else {
      if (!institutionName.trim()) {
        showValidationError(
          "Please enter your club or institution name.",
          "signup-institution"
        )
        return
      }
      if (!inviteCode.trim()) {
        showValidationError(
          "Please enter the institution invite code.",
          "signup-invite-code"
        )
        return
      }
    }

    if (!signUpEmail.trim()) {
      showValidationError("Please enter an email address.", "signup-email")
      return
    }
    if (signUpPassword.length < 6) {
      showValidationError(
        "Password must be at least 6 characters long.",
        "signup-password"
      )
      return
    }

    setSubmitting(true)
    try {
      const payload =
        signUpRole === "student"
          ? {
              role: "student" as const,
              full_name: fullName.trim(),
              department: department.trim(),
              email: signUpEmail.trim(),
              password: signUpPassword,
            }
          : {
              role: "institution" as const,
              institution_name: institutionName.trim(),
              email: signUpEmail.trim(),
              invite_code: inviteCode.trim(),
              password: signUpPassword,
            }

      const result = await signUp(payload)
      if (result.requiresEmailConfirmation) {
        setConfirmationEmail(signUpEmail.trim())
        toast.success("Account created! Check your email to verify.")
      } else {
        toast.success("Account created successfully.")
        navigate(resolveSafeDestination(location.state, signUpRole), {
          replace: true,
        })
      }
    } catch (error) {
      const message = getErrorMessage(
        error,
        "Unable to create account. Please try again."
      )
      showValidationError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  function handleDemoAccess(role: UserRole) {
    try {
      switchMockRole(role)
      toast.success(
        role === "institution"
          ? "Signed in as Demo Institution"
          : "Signed in as Demo Student"
      )
      navigate(resolveSafeDestination(location.state, role), { replace: true })
    } catch (error) {
      const message = getErrorMessage(error, "Demo login unavailable.")
      showValidationError(message)
    }
  }

  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-gradient-to-b from-background via-muted/30 to-background px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <CalendarCheck2 className="size-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Trackera</h1>
        <p className="text-sm text-muted-foreground">
          Campus events, RSVPs, and live organizer alerts
        </p>
      </div>

      <Card className="w-full max-w-md border-border/80 shadow-lg">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">
            {activeTab === "login" ? "Welcome back" : "Create your account"}
          </CardTitle>
          <CardDescription>
            {activeTab === "login"
              ? "Sign in with your campus credentials to continue."
              : "Choose your portal role and complete your profile."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {errorMessage ? (
            <div
              ref={errorBannerRef}
              role="alert"
              aria-live="polite"
              tabIndex={-1}
              className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive focus:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {confirmationEmail ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                Confirmation email sent to <strong>{confirmationEmail}</strong>.
                Verify your inbox, then sign in.
              </span>
            </div>
          ) : null}

          <Tabs value={activeTab} onValueChange={handleTabChange}>
            <TabsList
              className="grid w-full grid-cols-2"
              aria-label="Authentication mode"
            >
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="signup">Sign Up</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="pt-3">
              <form
                onSubmit={(e) => {
                  void handleLoginSubmit(e)
                }}
                noValidate
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@campus.edu"
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value)
                      clearFieldError("login-email")
                    }}
                    aria-invalid={invalidField === "login-email"}
                    disabled={submitting}
                    className="focus-visible:ring-2 focus-visible:ring-offset-2"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Password</Label>
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value)
                      clearFieldError("login-password")
                    }}
                    aria-invalid={invalidField === "login-password"}
                    disabled={submitting}
                    className="focus-visible:ring-2 focus-visible:ring-offset-2"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full focus-visible:ring-2 focus-visible:ring-offset-2"
                  disabled={submitting}
                  aria-busy={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Sign in"
                  )}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup" className="pt-3">
              <form
                onSubmit={(e) => {
                  void handleSignUpSubmit(e)
                }}
                noValidate
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <span
                    id="signup-role-label"
                    className="text-sm leading-none font-medium"
                  >
                    Account Role
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="signup-role-label"
                    className="grid grid-cols-2 gap-2 pt-1"
                  >
                    <button
                      ref={studentRadioRef}
                      type="button"
                      role="radio"
                      aria-checked={signUpRole === "student"}
                      tabIndex={signUpRole === "student" ? 0 : -1}
                      onClick={() => handleRoleChange("student")}
                      onKeyDown={handleRoleKeyDown}
                      disabled={submitting}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none ${
                        signUpRole === "student"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-input bg-background text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      <GraduationCap className="size-4" aria-hidden="true" />
                      Student
                    </button>

                    <button
                      ref={institutionRadioRef}
                      type="button"
                      role="radio"
                      aria-checked={signUpRole === "institution"}
                      tabIndex={signUpRole === "institution" ? 0 : -1}
                      onClick={() => handleRoleChange("institution")}
                      onKeyDown={handleRoleKeyDown}
                      disabled={submitting}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none ${
                        signUpRole === "institution"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-input bg-background text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      <Building2 className="size-4" aria-hidden="true" />
                      Institution
                    </button>
                  </div>
                </div>

                {signUpRole === "student" ? (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-fullname">Full Name</Label>
                      <Input
                        id="signup-fullname"
                        type="text"
                        autoComplete="name"
                        placeholder="Aarav Menon"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value)
                          clearFieldError("signup-fullname")
                        }}
                        aria-invalid={invalidField === "signup-fullname"}
                        disabled={submitting}
                        className="focus-visible:ring-2 focus-visible:ring-offset-2"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signup-department">Department</Label>
                      <Input
                        id="signup-department"
                        type="text"
                        placeholder="Computer Science"
                        value={department}
                        onChange={(e) => {
                          setDepartment(e.target.value)
                          clearFieldError("signup-department")
                        }}
                        aria-invalid={invalidField === "signup-department"}
                        disabled={submitting}
                        className="focus-visible:ring-2 focus-visible:ring-offset-2"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signup-email">Email</Label>
                      <Input
                        id="signup-email"
                        type="email"
                        autoComplete="email"
                        placeholder="student@campus.edu"
                        value={signUpEmail}
                        onChange={(e) => {
                          setSignUpEmail(e.target.value)
                          clearFieldError("signup-email")
                        }}
                        aria-invalid={invalidField === "signup-email"}
                        disabled={submitting}
                        className="focus-visible:ring-2 focus-visible:ring-offset-2"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-institution">
                        Club / Institution Name
                      </Label>
                      <Input
                        id="signup-institution"
                        type="text"
                        autoComplete="organization"
                        placeholder="ACM Student Chapter"
                        value={institutionName}
                        onChange={(e) => {
                          setInstitutionName(e.target.value)
                          clearFieldError("signup-institution")
                        }}
                        aria-invalid={invalidField === "signup-institution"}
                        disabled={submitting}
                        className="focus-visible:ring-2 focus-visible:ring-offset-2"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signup-email">Official Email</Label>
                      <Input
                        id="signup-email"
                        type="email"
                        autoComplete="email"
                        placeholder="events@campus.edu"
                        value={signUpEmail}
                        onChange={(e) => {
                          setSignUpEmail(e.target.value)
                          clearFieldError("signup-email")
                        }}
                        aria-invalid={invalidField === "signup-email"}
                        disabled={submitting}
                        className="focus-visible:ring-2 focus-visible:ring-offset-2"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signup-invite-code">
                        Institution Invite Code
                      </Label>
                      <Input
                        id="signup-invite-code"
                        type="text"
                        placeholder={
                          isMockMode
                            ? `Use ${MOCK_INSTITUTION_INVITE_CODE}`
                            : "Enter organizer invite code"
                        }
                        value={inviteCode}
                        onChange={(e) => {
                          setInviteCode(e.target.value)
                          clearFieldError("signup-invite-code")
                        }}
                        aria-invalid={invalidField === "signup-invite-code"}
                        disabled={submitting}
                        className="focus-visible:ring-2 focus-visible:ring-offset-2"
                      />
                    </div>
                  </>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="signup-password">Password</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    value={signUpPassword}
                    onChange={(e) => {
                      setSignUpPassword(e.target.value)
                      clearFieldError("signup-password")
                    }}
                    aria-invalid={invalidField === "signup-password"}
                    disabled={submitting}
                    className="focus-visible:ring-2 focus-visible:ring-offset-2"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full focus-visible:ring-2 focus-visible:ring-offset-2"
                  disabled={submitting}
                  aria-busy={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Creating account...
                    </>
                  ) : signUpRole === "student" ? (
                    "Create Student Account"
                  ) : (
                    "Create Institution Account"
                  )}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>

        {isMockMode ? (
          <CardFooter className="flex flex-col gap-2.5 border-t bg-muted/30 pt-4">
            <p className="text-xs font-medium text-muted-foreground">
              Demo quick access (Mock Mode)
            </p>
            <div className="grid w-full grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleDemoAccess("student")}
                disabled={submitting}
              >
                Demo as Student
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleDemoAccess("institution")}
                disabled={submitting}
              >
                Demo as Institution
              </Button>
            </div>
          </CardFooter>
        ) : null}
      </Card>
    </main>
  )
}

export default AuthPage
