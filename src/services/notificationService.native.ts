import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import {
  emitInAppBanner,
  ImmediateNotificationPayload,
  NOTIFICATION_CHANNELS,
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

export const cancelAllScheduledNotifications = async (): Promise<void> => {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (err) {
    console.warn(
      "[NotificationService] Gagal membatalkan semua notifikasi terjadwal:",
      err,
    );
  }
  try {
    await Notifications.dismissAllNotificationsAsync();
  } catch {
    // Abaikan jika tidak didukung pada perangkat tertentu
  }
  try {
    await setAppBadgeCount(0);
  } catch {
    // Abaikan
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
