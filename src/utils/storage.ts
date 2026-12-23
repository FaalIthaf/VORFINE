// src/utils/storage.ts
// Native storage adapter (expo-secure-store + in-memory fallback).
// Catatan: Tidak memakai require("@react-native-async-storage/async-storage") statis
// agar Metro/Expo Web tidak melempar unresolved module error / fetchThenEvalJs error
// saat paket tersebut belum terpasang di node_modules.
// Web menggunakan src/utils/storage.web.ts secara otomatis.
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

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

// In-memory fallback cache memastikan konsistensi data lintas komponen selama sesi berjalan
const memoryStore = new Map<string, string>();
const isWeb = Platform.OS === "web";

const getWebStorage = (): Storage | null => {
  if (isWeb && typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
};

// ─── Regular Storage ─────────────────────────────────────────────────────────
export const saveData = async (key: string, value: any): Promise<void> => {
  try {
    const json = JSON.stringify(value);
    memoryStore.set(key, json);

    if (isWeb) {
      try {
        getWebStorage()?.setItem(key, json);
      } catch {
        // ignore quota/privacy errors
      }
      return;
    }

    // Simpan ke SecureStore jika ukuran aman (< 2000 byte per key)
    if (json.length < 2000) {
      try {
        if (await SecureStore.isAvailableAsync()) {
          await SecureStore.setItemAsync(`_fb_${key}`, json);
        }
      } catch {
        // fallback tetap di memoryStore
      }
    }
  } catch {
    // fallback tetap di memoryStore
  }
};

export const loadData = async <T>(key: string, fallback: T): Promise<T> => {
  try {
    if (isWeb) {
      try {
        const webVal = getWebStorage()?.getItem(key);
        if (webVal != null) {
          memoryStore.set(key, webVal);
          return JSON.parse(webVal) as T;
        }
      } catch {
        // ignore
      }
      const mem = memoryStore.get(key);
      return mem != null ? (JSON.parse(mem) as T) : fallback;
    }

    try {
      if (await SecureStore.isAvailableAsync()) {
        const fb = await SecureStore.getItemAsync(`_fb_${key}`);
        if (fb != null) {
          memoryStore.set(key, fb);
          return JSON.parse(fb) as T;
        }
      }
    } catch {
      // ignore
    }

    const mem = memoryStore.get(key);
    return mem != null ? (JSON.parse(mem) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const clearAllData = async (): Promise<void> => {
  memoryStore.clear();
  if (isWeb) {
    try {
      getWebStorage()?.clear();
    } catch {
      // ignore
    }
  }
};

export const removeData = async (key: string): Promise<void> => {
  memoryStore.delete(key);
  if (isWeb) {
    try {
      getWebStorage()?.removeItem(key);
    } catch {
      // ignore
    }
    return;
  }

  try {
    if (await SecureStore.isAvailableAsync()) {
      await SecureStore.deleteItemAsync(`_fb_${key}`);
    }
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

// ─── Secure Storage (expo-secure-store on Native, localStorage on Web) ──────
export const saveSecure = async (key: string, value: string): Promise<void> => {
  try {
    memoryStore.set(`__sec_${key}`, value);
    if (isWeb) {
      try {
        getWebStorage()?.setItem(`__sec_${key}`, value);
      } catch {
        // ignore
      }
      return;
    }

    if (await SecureStore.isAvailableAsync()) {
      await SecureStore.setItemAsync(key, value);
    }
  } catch {
    // memoryStore holds it
  }
};

export const loadSecure = async (key: string): Promise<string | null> => {
  try {
    if (isWeb) {
      try {
        const webVal = getWebStorage()?.getItem(`__sec_${key}`);
        if (webVal != null) {
          memoryStore.set(`__sec_${key}`, webVal);
          return webVal;
        }
      } catch {
        // ignore
      }
      return memoryStore.get(`__sec_${key}`) || null;
    }

    if (await SecureStore.isAvailableAsync()) {
      const val = await SecureStore.getItemAsync(key);
      if (val != null) {
        memoryStore.set(`__sec_${key}`, val);
        return val;
      }
    }

    return memoryStore.get(`__sec_${key}`) || null;
  } catch {
    return memoryStore.get(`__sec_${key}`) || null;
  }
};

export const deleteSecure = async (key: string): Promise<void> => {
  try {
    memoryStore.delete(`__sec_${key}`);
    if (isWeb) {
      try {
        getWebStorage()?.removeItem(`__sec_${key}`);
      } catch {
        // ignore
      }
      return;
    }

    if (await SecureStore.isAvailableAsync()) {
      await SecureStore.deleteItemAsync(key);
    }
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
