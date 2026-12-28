import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/config/env";
import { logger } from "@/utils/logger";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// 1. Environment Variables: Ambil nilai dari config/env (.env EXPO_PUBLIC_*, tanpa hardcode)
const supabaseUrl = SUPABASE_URL;
const supabasePublishableKey = SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey,
);

if (!isSupabaseConfigured) {
  logger.warn(
    "[Supabase] Kredensial EXPO_PUBLIC_SUPABASE_URL atau EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY tidak ditemukan pada file .env"
  );
}

// 2. SecureStore Adapter: Custom storage adapter menggunakan expo-secure-store
export const ExpoSecureStoreAdapter = {
  getItem: (key: string): Promise<string | null> | string | null => {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") {
        return localStorage.getItem(key);
      }
      return null;
    }
    return SecureStore.getItemAsync(key);
  },
  setItem: (key: string, value: string): Promise<void> | void => {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(key, value);
      }
      return;
    }
    return SecureStore.setItemAsync(key, value);
  },
  removeItem: (key: string): Promise<void> | void => {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(key);
      }
      return;
    }
    return SecureStore.deleteItemAsync(key);
  },
};

// 3. Create Client: Singleton instance Supabase dengan auth.storage SecureStore
// Menggunakan fallback placeholder agar aplikasi tidak crash saat clone bersih tanpa .env
export const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabasePublishableKey || "placeholder-publishable-key",
  {
    auth: {
      storage: ExpoSecureStoreAdapter,
      autoRefreshToken: isSupabaseConfigured,
      persistSession: isSupabaseConfigured,
      detectSessionInUrl: false,
    },
  },
);

export default supabase;
