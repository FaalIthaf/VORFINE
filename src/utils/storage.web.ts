// src/utils/storage.web.ts
// Pure Web storage adapter (localStorage + in-memory fallback) — tanpa import/require native.

export const STORAGE_KEYS = {
  PROFILES: "vorfine_profiles",
  SELECTED_PROFILE: "vorfine_selectedProfileId",
  FINANCE: "vorfine_financeByProfile",
  TRANSACTIONS: "vorfine_transactionsByProfile",
  SCHEDULES: "vorfine_schedulesByProfile",
  NOTIFICATIONS: "vorfine_notificationsByProfile",
  BUDGET_ALERT_LEVELS: "vorfine_budgetAlertLevelsByProfile",
};

export const SECURE_KEYS = {
  ACCESS_TOKEN: "access_token",
  SESSION_TOKEN: "vorfine_session_token",
  USER_DATA: "vorfine_user_data",
  REGISTERED_USERS: "vorfine_registered_users",
};

const memoryStore = new Map<string, string>();

const getWebStorage = (): Storage | null => {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
};

export const saveData = async (key: string, value: any): Promise<void> => {
  try {
    const json = JSON.stringify(value);
    memoryStore.set(key, json);
    getWebStorage()?.setItem(key, json);
  } catch {
    // Fallback tetap tersimpan di memoryStore
  }
};

export const loadData = async <T>(key: string, fallback: T): Promise<T> => {
  try {
    const webVal = getWebStorage()?.getItem(key);
    if (webVal != null) {
      memoryStore.set(key, webVal);
      return JSON.parse(webVal) as T;
    }
    const mem = memoryStore.get(key);
    return mem != null ? (JSON.parse(mem) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const clearAllData = async (): Promise<void> => {
  memoryStore.clear();
  try {
    getWebStorage()?.clear();
  } catch {
    // ignore
  }
};

export const removeData = async (key: string): Promise<void> => {
  memoryStore.delete(key);
  try {
    getWebStorage()?.removeItem(key);
  } catch {
    // ignore
  }
};

export const getAccountStorageKey = (
  baseKey: string,
  userIdentifier?: string | null,
): string => {
  if (!userIdentifier) return `${baseKey}_guest`;
  const sanitized = userIdentifier.toLowerCase().replace(/[^a-z0-9_-]/g, "_");
  return `${baseKey}_${sanitized}`;
};

export const saveSecure = async (key: string, value: string): Promise<void> => {
  try {
    memoryStore.set(`__sec_${key}`, value);
    getWebStorage()?.setItem(`__sec_${key}`, value);
  } catch {
    // ignore
  }
};

export const loadSecure = async (key: string): Promise<string | null> => {
  try {
    const webVal = getWebStorage()?.getItem(`__sec_${key}`);
    if (webVal != null) {
      memoryStore.set(`__sec_${key}`, webVal);
      return webVal;
    }
    return memoryStore.get(`__sec_${key}`) || null;
  } catch {
    return memoryStore.get(`__sec_${key}`) || null;
  }
};

export const deleteSecure = async (key: string): Promise<void> => {
  try {
    memoryStore.delete(`__sec_${key}`);
    getWebStorage()?.removeItem(`__sec_${key}`);
  } catch {
    // ignore
  }
};

export const saveSecureJSON = async (key: string, value: any): Promise<void> => {
  await saveSecure(key, JSON.stringify(value));
};

export const loadSecureJSON = async <T>(key: string, fallback: T): Promise<T> => {
  const raw = await loadSecure(key);
  if (raw != null) {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
};
