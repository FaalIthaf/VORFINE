import { ScheduleItem } from "@/types";
import { getScheduleStartMinutes } from "@/utils/scheduleUtils";

export const NOTIFICATION_CHANNELS = {
  SCHEDULE: "vorfine-schedule",
  BUDGET: "vorfine-budget",
} as const;

export type NotificationCategory = "schedule" | "budget";
export type BudgetPeriodType = "daily" | "monthly" | "yearly";
export type BudgetAlertTier = "info" | "warning" | "critical";

export interface InAppBannerPayload {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  tier?: BudgetAlertTier;
  timestamp: number;
  meta?: Record<string, any>;
}

export interface ImmediateNotificationPayload {
  title: string;
  body: string;
  category: NotificationCategory;
  tier?: BudgetAlertTier;
  channelId?: string;
  data?: Record<string, any>;
  emitBanner?: boolean;
}

export interface ScheduleNotificationPayload {
  title: string;
  body: string;
  triggerDate: Date;
  category?: NotificationCategory;
  channelId?: string;
  data?: Record<string, any>;
  onWebTrigger?: () => void;
}

export interface ReceivedNotificationEvent {
  request?: {
    content?: {
      title?: string | null;
      body?: string | null;
      data?: Record<string, any>;
    };
  };
}

export interface BudgetAlertInput {
  periodType: BudgetPeriodType;
  periodLabel: "Harian" | "Bulanan" | "Tahunan";
  percent: number;
  level: number;
  spent: number;
  limit: number;
}

export interface BudgetAlertOutput {
  title: string;
  body: string;
  tier: BudgetAlertTier;
  level: number;
  displayPercent: number;
}

// Listener pub/sub untuk banner in-app lintas platform (khususnya fallback Web)
type BannerListener = (payload: InAppBannerPayload) => void;
const bannerListeners = new Set<BannerListener>();

export const subscribeInAppBanner = (listener: BannerListener): (() => void) => {
  bannerListeners.add(listener);
  return () => {
    bannerListeners.delete(listener);
  };
};

export const emitInAppBanner = (
  payload: Omit<InAppBannerPayload, "id" | "timestamp"> & {
    id?: string;
    timestamp?: number;
  },
): void => {
  const fullPayload: InAppBannerPayload = {
    id:
      payload.id ||
      `banner-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: payload.title,
    body: payload.body,
    category: payload.category,
    tier: payload.tier,
    timestamp: payload.timestamp || Date.now(),
    meta: payload.meta,
  };
  bannerListeners.forEach((listener) => {
    try {
      listener(fullPayload);
    } catch {
      // ignore listener errors
    }
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// Helper Waktu Pengingat Jadwal
// ─────────────────────────────────────────────────────────────────────────────
export const parseReminderMinutes = (reminderStr?: string): number => {
  if (!reminderStr) return 10;
  const match = reminderStr.match(/(\d+)/);
  if (!match) return 10;
  const value = parseInt(match[1], 10);
  if (isNaN(value) || value < 0) return 10;
  if (reminderStr.toLowerCase().includes("jam")) {
    return value * 60;
  }
  return value;
};

/**
 * Hitung waktu trigger notifikasi = waktuMulai - waktuPengingat.
 * Mengembalikan objek Date lokal atau null jika tidak valid.
 */
export const computeScheduleTriggerDate = (
  item: ScheduleItem,
): Date | null => {
  const startMins = getScheduleStartMinutes(item);
  if (startMins === 9999) return null;

  const startHour = Math.floor(startMins / 60);
  const startMinute = startMins % 60;

  let year: number;
  let monthIdx: number;
  let day: number;

  if (item.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(item.dateKey)) {
    const parts = item.dateKey.split("-").map((p) => parseInt(p, 10));
    year = parts[0];
    monthIdx = parts[1] - 1;
    day = parts[2];
  } else {
    const now = new Date();
    year = now.getFullYear();
    monthIdx = now.getMonth();
    day = now.getDate();
  }

  const startDate = new Date(year, monthIdx, day, startHour, startMinute, 0, 0);
  if (isNaN(startDate.getTime())) return null;

  const reminderMins = parseReminderMinutes(item.reminderTime);
  return new Date(startDate.getTime() - reminderMins * 60 * 1000);
};

// ─────────────────────────────────────────────────────────────────────────────
// Helper Pesan Peringatan Budget Bertingkat (kelipatan 10%: 10%..100%)
// ─────────────────────────────────────────────────────────────────────────────
export const getBudgetTier = (percent: number): BudgetAlertTier => {
  if (percent > 80) return "critical";
  if (percent > 50) return "warning";
  return "info";
};

const formatRupiahSimple = (val: number): string => {
  return (
    "Rp " + Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + ",00"
  );
};

export const buildBudgetAlertContent = (
  input: BudgetAlertInput,
): BudgetAlertOutput => {
  const { periodLabel, percent, level, spent, limit } = input;
  const displayPercent = Math.round(percent);
  const tier = getBudgetTier(displayPercent);
  const usageSummary = `(${formatRupiahSimple(spent)} dari ${formatRupiahSimple(limit)})`;

  if (tier === "info") {
    return {
      title: `Info Budget ${periodLabel} (${level}%)`,
      body: `Penggunaan budget ${periodLabel} sudah mencapai ${displayPercent}% ${usageSummary}. Tetap pantau pengeluaranmu.`,
      tier,
      level,
      displayPercent,
    };
  }

  if (tier === "warning") {
    return {
      title: `Peringatan Budget ${periodLabel} (${level}%)`,
      body: `Peringatan! Budget ${periodLabel} sudah terpakai ${displayPercent}% ${usageSummary}. Mulai batasi pengeluaran yang tidak mendesak.`,
      tier,
      level,
      displayPercent,
    };
  }

  const statusText = displayPercent >= 100 ? "sudah habis" : "hampir habis";
  return {
    title: `Batas Kritis Budget ${periodLabel} (${level}%)`,
    body: `Batas Kritis! Budget ${periodLabel} ${statusText} (${displayPercent}%) ${usageSummary}. Segera hentikan pengeluaran tambahan.`,
    tier,
    level,
    displayPercent,
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// Helper Navigasi Terpadu dari Kartu Notifikasi & Push/Local Notification
// ─────────────────────────────────────────────────────────────────────────────
export interface NotificationNavigationInput {
  category?: string | null;
  title?: string | null;
  body?: string | null;
  message?: string | null;
  route?: string | null;
  meta?: Record<string, any> | null;
}

export interface NotificationNavigationTarget {
  type: "schedule" | "budget" | "location" | "notifications";
  pathname: "/schedule" | "/finance" | "/location" | "/notifications";
  params?: Record<string, string>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pendaftaran Expo Push Token & Pengujian Remote Push (Expo Push API)
// ─────────────────────────────────────────────────────────────────────────────
export const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";
export const PUSH_TOKEN_STORAGE_KEY = "vorfine_expo_push_token";

export type PushRegistrationStatus =
  | "registered"
  | "unsupported"
  | "denied"
  | "missing_project_id"
  | "error";

export interface PushRegistrationResult {
  token: string | null;
  status: PushRegistrationStatus;
  message: string;
}

export interface RemotePushTestPayload {
  to: string;
  title: string;
  body: string;
  channelId?: string;
  data?: Record<string, any>;
}

export interface RemotePushTestResult {
  success: boolean;
  ticketId?: string;
  message: string;
}

export const isValidExpoPushToken = (token: string): boolean => {
  const trimmed = token.trim();
  return /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/.test(trimmed);
};

/**
 * Mengirim push notification jarak jauh melalui Expo Push API
 * untuk pengujian langsung pada perangkat fisik Android/iOS.
 */
export const sendRemotePushTest = async (
  payload: RemotePushTestPayload,
): Promise<RemotePushTestResult> => {
  const to = payload.to.trim();
  if (!isValidExpoPushToken(to)) {
    return {
      success: false,
      message:
        "Format Expo Push Token tidak valid. Contoh: ExponentPushToken[xxxxxx].",
    };
  }

  const title = payload.title.trim();
  const body = payload.body.trim();
  if (!title || !body) {
    return {
      success: false,
      message: "Judul dan isi pesan notifikasi wajib diisi.",
    };
  }

  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), 10000)
    : null;

  try {
    const response = await fetch(EXPO_PUSH_ENDPOINT, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to,
        sound: "default",
        title,
        body,
        channelId: payload.channelId || NOTIFICATION_CHANNELS.BUDGET,
        data: payload.data || { category: "notifications", route: "/notifications" },
      }),
      ...(controller ? { signal: controller.signal } : {}),
    });

    const json = await response.json().catch(() => null);
    if (!response.ok) {
      return {
        success: false,
        message:
          json?.errors?.[0]?.message ||
          `Gagal mengirim push notification (HTTP ${response.status}).`,
      };
    }

    const ticket = Array.isArray(json?.data) ? json.data[0] : json?.data;
    if (ticket?.status === "ok") {
      return {
        success: true,
        ticketId: ticket.id,
        message: `Push notification berhasil dikirim ke Expo Push Service${ticket.id ? ` (Ticket ID: ${ticket.id})` : ""}.`,
      };
    }

    return {
      success: false,
      message:
        ticket?.message ||
        "Expo Push Service menolak pengiriman notifikasi. Pastikan token masih aktif.",
    };
  } catch (err: any) {
    if (err?.name === "AbortError") {
      return {
        success: false,
        message: "Waktu permintaan ke Expo Push Service habis (timeout).",
      };
    }
    return {
      success: false,
      message:
        err?.message ||
        "Gagal terhubung ke Expo Push Service. Periksa koneksi internet Anda.",
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};

const extractScheduleDateKey = (
  meta: Record<string, any>,
  bodyText: string,
): string | undefined => {
  if (typeof meta.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(meta.dateKey)) {
    return meta.dateKey;
  }
  if (typeof meta.triggerAt === "string") {
    const dt = new Date(meta.triggerAt);
    if (!isNaN(dt.getTime())) {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const d = String(dt.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }
  const bodyMatch = bodyText.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  return bodyMatch ? bodyMatch[1] : undefined;
};

const extractBudgetPeriod = (
  meta: Record<string, any>,
  titleLower: string,
  bodyLower: string,
): BudgetPeriodType | undefined => {
  if (
    meta.periodType === "daily" ||
    meta.periodType === "monthly" ||
    meta.periodType === "yearly"
  ) {
    return meta.periodType;
  }
  const combined = `${titleLower} ${bodyLower}`;
  if (combined.includes("harian")) return "daily";
  if (combined.includes("bulanan")) return "monthly";
  if (combined.includes("tahunan")) return "yearly";
  return undefined;
};

/**
 * Memetakan notifikasi (in-app card, banner, maupun push/local notification)
 * ke rute tujuan beserta query/param navigasi yang konsisten.
 */
export const resolveNotificationNavigationTarget = (
  input: NotificationNavigationInput,
): NotificationNavigationTarget => {
  const meta = input.meta ?? {};
  const categoryLower = String(input.category ?? meta.category ?? "")
    .trim()
    .toLowerCase();
  const titleLower = String(input.title ?? "").trim().toLowerCase();
  const bodyText = String(input.body ?? input.message ?? "");
  const bodyLower = bodyText.toLowerCase();
  const explicitRoute =
    typeof (input.route ?? meta.route) === "string"
      ? String(input.route ?? meta.route)
      : "";

  const isSchedule =
    categoryLower === "schedule" ||
    categoryLower.includes("jadwal") ||
    titleLower.includes("jadwal") ||
    explicitRoute === "/schedule" ||
    Boolean(meta.scheduleId);

  if (isSchedule) {
    const dateKey = extractScheduleDateKey(meta, bodyText);
    return {
      type: "schedule",
      pathname: "/schedule",
      ...(dateKey ? { params: { dateKey } } : {}),
    };
  }

  const isBudget =
    categoryLower === "budget" ||
    categoryLower.includes("budget") ||
    categoryLower.includes("anggaran") ||
    titleLower.includes("budget") ||
    titleLower.includes("anggaran") ||
    explicitRoute === "/finance" ||
    Boolean(meta.periodType);

  if (isBudget) {
    const periodType = extractBudgetPeriod(meta, titleLower, bodyLower);
    return {
      type: "budget",
      pathname: "/finance",
      params: {
        focusBudget: "true",
        ...(periodType ? { highlightPeriod: periodType } : {}),
      },
    };
  }

  if (
    categoryLower === "lokasi" ||
    categoryLower === "location" ||
    explicitRoute === "/location" ||
    bodyLower.includes("geofence")
  ) {
    return {
      type: "location",
      pathname: "/location",
    };
  }

  return {
    type: "notifications",
    pathname: "/notifications",
  };
};
