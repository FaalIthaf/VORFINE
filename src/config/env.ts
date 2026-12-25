import { Platform } from "react-native";

/**
 * Konfigurasi Lingkungan Terpusat VORFÍNE (Development vs Production).
 * Semua kredensial publik dibaca dari environment variable EXPO_PUBLIC_*.
 * Jangan pernah menyimpan secret/private key/service_role key di bundle klien.
 */

export type AppEnvironment = "development" | "production";

export const APP_ENV: AppEnvironment = __DEV__ ? "development" : "production";
export const IS_DEV = __DEV__;
export const IS_PROD = !__DEV__;
export const APP_DISPLAY_NAME = "VORFÍNE";
export const APP_VERSION = "1.0.0";
export const REQUEST_TIMEOUT_MS = 12000;
export const ENABLE_DEBUG_LOGS = IS_DEV;

export const SUPABASE_URL = (
  process.env.EXPO_PUBLIC_SUPABASE_URL || ""
).trim();

export const SUPABASE_PUBLISHABLE_KEY = (
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ""
).trim();

const ENV_API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || ""
).trim();

export const ensureHttpsInProd = (url: string): string => {
  const cleaned = url.trim().replace(/\/+$/, "");
  if (!cleaned) return "";
  if (IS_PROD && cleaned.startsWith("http://")) {
    return cleaned.replace(/^http:\/\//i, "https://");
  }
  return cleaned;
};

export const getDefaultApiBaseUrl = (devLocalIp: string): string => {
  if (ENV_API_BASE_URL) {
    return ensureHttpsInProd(ENV_API_BASE_URL);
  }
  if (IS_PROD) {
    // Pada build produksi, gunakan Supabase / endpoint HTTPS yang dikonfigurasi di .env
    return "";
  }
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const host = window.location.hostname || "localhost";
    return `http://${host}:5000`;
  }
  return `http://${devLocalIp}:5000`;
};
