import { loadSecure } from "@/utils/storage";
import {
  emitInAppBanner,
  ImmediateNotificationPayload,
  PUSH_TOKEN_STORAGE_KEY,
  PushRegistrationResult,
  ReceivedNotificationEvent,
  ScheduleNotificationPayload,
} from "./notificationHelpers";

export * from "./notificationHelpers";

const MAX_TIMEOUT_MS = 2147483647;
const webTimers = new Map<string, ReturnType<typeof setTimeout>>();

export const configureNotifications = (): void => {
  // Tidak diperlukan di Web (tanpa import expo-notifications)
};

export const ensureAndroidChannels = async (): Promise<void> => {
  // Khusus Android
};

export const requestNotificationPermissions = async (): Promise<boolean> => {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return false;
    }
    if (window.Notification.permission === "granted") {
      return true;
    }
    if (window.Notification.permission === "denied") {
      return false;
    }
    const res = await window.Notification.requestPermission();
    return res === "granted";
  } catch {
    return false;
  }
};

const showWebBrowserNotification = (
  title: string,
  body: string,
  tag?: string,
): boolean => {
  try {
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted"
    ) {
      new window.Notification(title, {
        body,
        tag: tag || `vorfine-${Date.now()}`,
      });
      return true;
    }
  } catch {
    // Abaikan jika browser membatasi konstruktor Notification
  }
  return false;
};

export const showImmediateNotification = async (
  payload: ImmediateNotificationPayload,
): Promise<string | null> => {
  const { title, body, category, tier, data, emitBanner = true } = payload;
  showWebBrowserNotification(title, body, data?.tag);
  if (emitBanner) {
    emitInAppBanner({ title, body, category, tier, meta: data });
  }
  return `web-imm-${Date.now()}`;
};

export const scheduleLocalNotification = async (
  payload: ScheduleNotificationPayload,
): Promise<string | null> => {
  const {
    title,
    body,
    triggerDate,
    category = "schedule",
    data,
    onWebTrigger,
  } = payload;

  const diffMs = triggerDate.getTime() - Date.now();
  if (isNaN(diffMs) || diffMs <= 0 || diffMs > MAX_TIMEOUT_MS) {
    return null;
  }

  const webId = `web-sched-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  requestNotificationPermissions().catch(() => {});

  const timer = setTimeout(() => {
    webTimers.delete(webId);
    showWebBrowserNotification(title, body, webId);
    emitInAppBanner({ title, body, category, meta: data });
    if (onWebTrigger) {
      onWebTrigger();
    }
  }, diffMs);

  webTimers.set(webId, timer);
  return webId;
};

export const cancelScheduledNotification = async (
  notificationId?: string | null,
): Promise<void> => {
  if (!notificationId) return;
  const timer = webTimers.get(notificationId);
  if (timer) {
    clearTimeout(timer);
    webTimers.delete(notificationId);
  }
};

export const subscribeNotificationReceived = (
  _listener: (notification: ReceivedNotificationEvent) => void,
): (() => void) => {
  return () => {};
};

export const subscribeNotificationResponse = (
  _listener: (response: unknown) => void,
): (() => void) => {
  return () => {};
};

export const getLastNotificationResponse = (): unknown | null => null;

export const clearLastNotificationResponse = (): void => {};

export const setAppBadgeCount = async (_count: number): Promise<void> => {
  // Tidak didukung standar di semua browser desktop
};

export const getStoredPushToken = async (): Promise<string | null> => {
  try {
    return await loadSecure(PUSH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const registerForPushNotificationsAsync =
  async (): Promise<PushRegistrationResult> => {
    return {
      token: null,
      status: "unsupported",
      message:
        "Pendaftaran Expo Push Token hanya tersedia di perangkat fisik Android/iOS (Development Build / APK). Pada Web Anda tetap dapat menguji pengiriman push dengan menempelkan token dari HP fisik.",
    };
  };
