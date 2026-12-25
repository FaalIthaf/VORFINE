import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/config/env";
import { logger } from "@/utils/logger";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// 1. Environment Variables: Ambil nilai dari config/env (.env EXPO_PUBLIC_*, tanpa hardcode)
const supabaseUrl = SUPABASE_URL;
const supabasePublishableKey = SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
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
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export default supabase;
