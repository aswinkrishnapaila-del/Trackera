import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { NotificationBanner } from "@/components/student/NotificationBanner"
import type { UsePushNotificationsResult } from "@/hooks/usePushNotifications"

const mockUsePushNotifications = vi.fn<() => UsePushNotificationsResult>()

vi.mock("@/hooks/usePushNotifications", () => ({
  usePushNotifications: () => mockUsePushNotifications(),
}))

function makeHookState(
  overrides: Partial<UsePushNotificationsResult> = {}
): UsePushNotificationsResult {
  return {
    isSupported: true,
    permission: "default",
    isSubscribed: false,
    isLoading: false,
    subscribeToPush: vi.fn().mockResolvedValue(true),
    sendTestLocalNotification: vi.fn().mockResolvedValue(true),
    syncState: vi.fn(),
    ...overrides,
  }
}

describe("NotificationBanner", () => {
  beforeEach(() => {
    sessionStorage.clear()
    mockUsePushNotifications.mockReturnValue(makeHookState())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("renders when push is supported, not subscribed, and permission is not denied", () => {
    render(<NotificationBanner />)

    expect(
      screen.getByRole("region", { name: /event alert notifications/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /enable event alerts/i })
    ).toBeInTheDocument()
  })

  it("hides cleanly when unsupported, already subscribed, or permission is denied", () => {
    mockUsePushNotifications.mockReturnValue(
      makeHookState({ isSupported: false })
    )
    const { rerender, container } = render(<NotificationBanner />)
    expect(container).toBeEmptyDOMElement()

    mockUsePushNotifications.mockReturnValue(
      makeHookState({ isSubscribed: true, permission: "granted" })
    )
    rerender(<NotificationBanner />)
    expect(container).toBeEmptyDOMElement()

    mockUsePushNotifications.mockReturnValue(
      makeHookState({ permission: "denied" })
    )
    rerender(<NotificationBanner />)
    expect(container).toBeEmptyDOMElement()
  })

  it("triggers subscribeToPush on Enable Event Alerts click and persists dismissal in sessionStorage", () => {
    const subscribeToPush = vi.fn().mockResolvedValue(true)
    mockUsePushNotifications.mockReturnValue(makeHookState({ subscribeToPush }))

    const { unmount } = render(<NotificationBanner />)

    fireEvent.click(
      screen.getByRole("button", { name: /enable event alerts/i })
    )
    expect(subscribeToPush).toHaveBeenCalledTimes(1)

    fireEvent.click(
      screen.getByRole("button", { name: /dismiss alert banner/i })
    )
    expect(
      screen.queryByRole("region", { name: /event alert notifications/i })
    ).not.toBeInTheDocument()
    unmount()

    const remount = render(<NotificationBanner />)
    expect(remount.container).toBeEmptyDOMElement()
  })
})
