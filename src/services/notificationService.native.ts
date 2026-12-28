import { loadSecure, saveSecure } from "@/utils/storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import {
  emitInAppBanner,
  ImmediateNotificationPayload,
  NOTIFICATION_CHANNELS,
  PUSH_TOKEN_STORAGE_KEY,
  PushRegistrationResult,
  ReceivedNotificationEvent,
  ScheduleNotificationPayload,
} from "./notificationHelpers";

export * from "./notificationHelpers";

let isHandlerConfigured = false;
let channelsInitialized = false;

export const configureNotifications = (): void => {
  if (isHandlerConfigured) return;

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    isHandlerConfigured = true;
  } catch (err) {
    console.warn("[NotificationService] Gagal mengatur handler:", err);
  }
};

export const ensureAndroidChannels = async (): Promise<void> => {
  if (Platform.OS !== "android" || channelsInitialized) return;

  try {
    await Notifications.setNotificationChannelAsync(
      NOTIFICATION_CHANNELS.SCHEDULE,
      {
        name: "Pengingat Jadwal",
        description: "Notifikasi alarm dan pengingat aktivitas VORFÍNE.",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#42767D",
        sound: "default",
      },
    );

    await Notifications.setNotificationChannelAsync(
      NOTIFICATION_CHANNELS.BUDGET,
      {
        name: "Peringatan Budget",
        description:
          "Notifikasi pemantauan persentase penggunaan anggaran harian, bulanan, dan tahunan.",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: "#D97706",
        sound: "default",
      },
    );

    channelsInitialized = true;
  } catch (err) {
    console.warn("[NotificationService] Gagal membuat channel Android:", err);
  }
};

export const requestNotificationPermissions = async (): Promise<boolean> => {
  try {
    configureNotifications();
    await ensureAndroidChannels();

    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    return finalStatus === "granted";
  } catch (err) {
    console.warn("[NotificationService] Gagal meminta izin notifikasi:", err);
    return false;
  }
};

export const showImmediateNotification = async (
  payload: ImmediateNotificationPayload,
): Promise<string | null> => {
  const {
    title,
    body,
    category,
    tier,
    channelId = category === "schedule"
      ? NOTIFICATION_CHANNELS.SCHEDULE
      : NOTIFICATION_CHANNELS.BUDGET,
    data,
    emitBanner = true,
  } = payload;

  try {
    configureNotifications();
    const granted = await requestNotificationPermissions();

    if (!granted) {
      if (emitBanner) {
        emitInAppBanner({ title, body, category, tier, meta: data });
      }
      return null;
    }

    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        data: {
          ...data,
          category,
          tier,
        },
      },
      trigger:
        Platform.OS === "android"
          ? ({ channelId } as Notifications.NotificationTriggerInput)
          : null,
    });
  } catch (err) {
    console.warn("[NotificationService] Gagal mengirim notifikasi:", err);
    if (emitBanner) {
      emitInAppBanner({ title, body, category, tier, meta: data });
    }
    return null;
  }
};

export const scheduleLocalNotification = async (
  payload: ScheduleNotificationPayload,
): Promise<string | null> => {
  const {
    title,
    body,
    triggerDate,
    category = "schedule",
    channelId = NOTIFICATION_CHANNELS.SCHEDULE,
    data,
  } = payload;

  const diffMs = triggerDate.getTime() - Date.now();
  if (isNaN(diffMs) || diffMs <= 0) {
    return null;
  }

  try {
    configureNotifications();
    const granted = await requestNotificationPermissions();
    if (!granted) {
      return null;
    }

    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        data: {
          ...data,
          category,
        },
        ...(Platform.OS === "android" ? { channelId } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        ...(Platform.OS === "android" ? { channelId } : {}),
      },
    });
  } catch (err) {
    console.warn("[NotificationService] Gagal menjadwalkan notifikasi:", err);
    return null;
  }
};

export const cancelScheduledNotification = async (
  notificationId?: string | null,
): Promise<void> => {
  if (!notificationId || notificationId.startsWith("web-")) return;

  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (err) {
    console.warn("[NotificationService] Gagal membatalkan notifikasi:", err);
  }
};

export const subscribeNotificationReceived = (
  listener: (notification: ReceivedNotificationEvent) => void,
): (() => void) => {
  try {
    configureNotifications();
    const subscription =
      Notifications.addNotificationReceivedListener(listener);
    return () => {
      subscription.remove();
    };
  } catch {
    return () => {};
  }
};

export const subscribeNotificationResponse = (
  listener: (response: unknown) => void,
): (() => void) => {
  try {
    configureNotifications();
    const subscription =
      Notifications.addNotificationResponseReceivedListener(listener);
    return () => {
      subscription.remove();
    };
  } catch {
    return () => {};
  }
};

export const getLastNotificationResponse = (): unknown | null => {
  try {
    configureNotifications();
    return Notifications.getLastNotificationResponse() ?? null;
  } catch {
    return null;
  }
};

export const clearLastNotificationResponse = (): void => {
  try {
    Notifications.clearLastNotificationResponse();
  } catch {
    // Abaikan jika tidak tersedia di runtime saat ini
  }
};

export const setAppBadgeCount = async (count: number): Promise<void> => {
  try {
    await Notifications.setBadgeCountAsync(Math.max(0, Math.floor(count)));
  } catch {
    // Beberapa launcher Android tidak mendukung badge count API
  }
};

/**
 * Mengambil Expo Push Token yang sebelumnya tersimpan di SecureStore.
 */
export const getStoredPushToken = async (): Promise<string | null> => {
  try {
    return await loadSecure(PUSH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

/**
 * Pendaftaran Expo Push Token pada perangkat fisik Android/iOS (Development Build / APK).
 * Menangani kondisi emulator, izin ditolak, projectId EAS belum diatur, dan Expo Go Android SDK 53+.
 */
export const registerForPushNotificationsAsync =
  async (): Promise<PushRegistrationResult> => {
    try {
      configureNotifications();
      await ensureAndroidChannels();

      if (!Device.isDevice) {
        return {
          token: null,
          status: "unsupported",
          message:
            "Pendaftaran Push Token memerlukan perangkat fisik (Android/iOS), bukan emulator/simulator.",
        };
      }

      const granted = await requestNotificationPermissions();
      if (!granted) {
        return {
          token: null,
          status: "denied",
          message:
            "Izin notifikasi ditolak. Aktifkan izin notifikasi di Pengaturan perangkat untuk mendaftarkan token.",
        };
      }

      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId;

      if (!projectId) {
        return {
          token: null,
          status: "missing_project_id",
          message:
            "projectId EAS belum ditemukan di app.json (extra.eas.projectId). Jalankan 'npx eas-cli init' lalu build ulang Development Build / APK.",
        };
      }

      const tokenResponse = await Notifications.getExpoPushTokenAsync({
        projectId,
      });
      const token = tokenResponse?.data || null;

      if (!token) {
        return {
          token: null,
          status: "error",
          message: "Expo Push Token tidak berhasil diperoleh dari server Expo.",
        };
      }

      await saveSecure(PUSH_TOKEN_STORAGE_KEY, token);

      return {
        token,
        status: "registered",
        message:
          "Expo Push Token berhasil didaftarkan dan disimpan aman di perangkat.",
      };
    } catch (err: any) {
      const errMsg = String(err?.message || "");
      const isExpoGoAndroid =
        errMsg.toLowerCase().includes("expo go") ||
        errMsg.toLowerCase().includes("sdk 53");

      return {
        token: null,
        status: isExpoGoAndroid ? "unsupported" : "error",
        message: isExpoGoAndroid
          ? "Remote push token tidak tersedia di Expo Go Android SDK 53+. Gunakan Development Build / APK EAS untuk mendapatkan Expo Push Token."
          : errMsg ||
            "Gagal mendaftarkan Expo Push Token. Pastikan perangkat terhubung ke internet.",
      };
    }
  };
