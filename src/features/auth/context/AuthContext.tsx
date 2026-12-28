import { User } from "@/types";
import {
  deleteSecure,
  loadSecureJSON,
  saveSecureJSON,
  SECURE_KEYS,
} from "@/utils/storage";
import * as SecureStore from "expo-secure-store";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { Session, User as SupabaseUser } from "@supabase/supabase-js";

export interface RegisteredUser {
  email: string;
  password: string;
  user: User;
}

export interface AuthContextType {
  user: User | null;
  supabaseUser: SupabaseUser | null;
  session: Session | null;
  loading: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  rememberMe: boolean;
  hasRegisteredUsers: boolean;
  accessToken: string | null;
  signOut: () => Promise<void>;
  logout: () => Promise<void>;
  login: (
    emailOrUsername: string,
    password: string,
    rememberMe?: boolean,
  ) => Promise<{ success: boolean; message?: string }>;
  register: (data: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    smartNotifications?: boolean;
  }) => Promise<{ success: boolean; message?: string }>;
  updateProfile: (updated: Partial<User>) => Promise<void>;
  verifyBiometric: (type: "face" | "fingerprint") => Promise<boolean>;
  toggleBiometrics: (enabled?: boolean) => Promise<void>;
  /** Instant switch — no re-login required */
  switchAccount: (
    email: string,
  ) => Promise<{ success: boolean; message?: string }>;
  /** Forgot-password: look up account by email/username */
  findAccount: (emailOrUsername: string) => Promise<RegisteredUser | null>;
  /** Forgot-password: reset password for a given email */
  resetPassword: (
    email: string,
    newPassword: string,
  ) => Promise<{ success: boolean; message?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const isLoading = loading;
  const [hasRegisteredUsers, setHasRegisteredUsers] = useState<boolean>(false);
  const [accessToken, setAccessToken] = useState<string | null>("vf_local_active");

  // ─── Ambil daftar pengguna tersimpan dari Secure Storage lokal ────
  const getRegisteredUsers = async (): Promise<RegisteredUser[]> => {
    const users = await loadSecureJSON<RegisteredUser[]>(
      SECURE_KEYS.REGISTERED_USERS,
      [],
    );
    return users || [];
  };

  // ─── Simpan pengguna ke Secure Storage lokal ───────────────────────
  const saveRegisteredUsers = async (
    users: RegisteredUser[],
  ): Promise<void> => {
    await saveSecureJSON(SECURE_KEYS.REGISTERED_USERS, users);
  };

  // ─── Simpan sesi aktif ke Secure Storage lokal ────────────────────
  const saveSession = async (
    activeUser: User,
    remMe: boolean,
    tokenString?: string | null,
  ): Promise<void> => {
    await saveSecureJSON(SECURE_KEYS.SESSION_TOKEN, {
      user: activeUser,
      rememberMe: remMe,
      token: tokenString || accessToken || "vf_local_active",
    });
  };

  // Helper: Konversi Supabase User ke model User VORFÍNE
  const mapSupabaseUserToAppUser = (sbUser: SupabaseUser): User => {
    const fullName =
      sbUser.user_metadata?.full_name ||
      sbUser.user_metadata?.fullName ||
      sbUser.email?.split("@")[0] ||
      "Pengguna VORFÍNE";
    const nameParts = fullName.trim().split(/\s+/);
    const initials =
      nameParts.length >= 2
        ? (nameParts[0][0] + nameParts[1][0]).toUpperCase()
        : (fullName.slice(0, 2) || "VF").toUpperCase();

    return {
      id: sbUser.id,
      fullName: fullName,
      email: sbUser.email || "",
      phone:
        sbUser.phone ||
        sbUser.user_metadata?.phone ||
        "+62 812-xxxx-xxxx",
      role: "Warga Terverifikasi",
      avatar: initials,
      biometricsEnabled: false,
      smartNotifications: true,
      sensor3DActive: false,
      encryptionStandard: "AES-256",
      securitySessionActive: true,
    };
  };

  // ─── 1. Initial Session & 2. Real-time Subscription ────────────────
  useEffect(() => {
    let isMounted = true;

    // Step 1: Initial Session (ambil saat mount)
    const initSession = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          console.warn("[AuthContext] getSession error:", error.message);
        }

        if (isMounted) {
          const currentSession = data?.session ?? null;
          setSession(currentSession);

          if (currentSession?.user) {
            setSupabaseUser(currentSession.user);
            const appUser = mapSupabaseUserToAppUser(currentSession.user);
            setUser(appUser);
            setIsAuthenticated(true);
            setAccessToken(currentSession.access_token);
            try {
              await SecureStore.setItemAsync("access_token", currentSession.access_token);
            } catch {}
          } else {
            // Fallback: cek session lokal jika belum ada session Supabase
            const localSession = await loadSecureJSON<{
              user: User;
              rememberMe: boolean;
              token?: string;
            } | null>(SECURE_KEYS.SESSION_TOKEN, null);

            if (
              localSession &&
              localSession.user &&
              localSession.user.id !== "usr_demo_03" &&
              localSession.user.email?.toLowerCase() !== "demo@vorfine.com"
            ) {
              setSupabaseUser(null);
              setUser(localSession.user);
              setIsAuthenticated(true);
              setRememberMe(localSession.rememberMe ?? true);
              setAccessToken(localSession.token || "vf_local_active");
            } else {
              setSupabaseUser(null);
              setUser(null);
              setAccessToken(null);
              setIsAuthenticated(false);
              await deleteSecure(SECURE_KEYS.SESSION_TOKEN);
            }
          }
        }
      } catch (err) {
        console.warn("[AuthContext] Failed to initialize session:", err);
        if (isMounted) {
          setSession(null);
          setSupabaseUser(null);
          setUser(null);
          setIsAuthenticated(false);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initSession();

    // Step 2: Real-time Subscription (onAuthStateChange)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, currentSession) => {
      if (!isMounted) return;

      setSession(currentSession);
      if (currentSession?.user) {
        setSupabaseUser(currentSession.user);
        const appUser = mapSupabaseUserToAppUser(currentSession.user);
        setUser(appUser);
        setIsAuthenticated(true);
        setAccessToken(currentSession.access_token);
        try {
          await SecureStore.setItemAsync("access_token", currentSession.access_token);
        } catch {}
      } else {
        setSupabaseUser(null);
        setUser(null);
        setIsAuthenticated(false);
        setAccessToken(null);
        try {
          await deleteSecure(SECURE_KEYS.SESSION_TOKEN);
          await SecureStore.deleteItemAsync("access_token");
        } catch {}
      }
    });

    // Cleanup subscription saat unmount
    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // ─── Login Supabase Auth (signInWithPassword) ─────────────────────
  const login = async (
    emailOrUsername: string,
    password: string,
    remMe: boolean = true,
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      if (!isSupabaseConfigured) {
        return {
          success: false,
          message:
            "Konfigurasi Supabase (.env) belum diisi. Salin .env.example menjadi .env lalu masukkan kredensial Supabase.",
        };
      }

      // 1. Sanitasi Input: Bersihkan input email menggunakan .trim()
      const cleanEmail = emailOrUsername.trim();
      if (!cleanEmail || !password.trim()) {
        return {
          success: false,
          message: "Email dan kata sandi wajib diisi.",
        };
      }

      // 2. Sign In: Panggil supabase.auth.signInWithPassword
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: password,
        });

      if (authError) {
        console.warn("[Auth] Supabase signIn error:", authError.message);
        return {
          success: false,
          message:
            authError.message === "Invalid login credentials"
              ? "Email atau kata sandi salah. Silakan periksa kembali."
              : authError.message || "Gagal masuk. Periksa kembali akun Anda.",
        };
      }

      const sbUser = authData.user;
      if (!sbUser) {
        return {
          success: false,
          message: "Gagal memverifikasi pengguna dari Supabase.",
        };
      }

      const fullName =
        sbUser.user_metadata?.full_name ||
        sbUser.user_metadata?.fullName ||
        sbUser.email?.split("@")[0] ||
        "Pengguna VORFÍNE";
      const nameParts = fullName.trim().split(/\s+/);
      const initials =
        nameParts.length >= 2
          ? (nameParts[0][0] + nameParts[1][0]).toUpperCase()
          : (fullName.slice(0, 2) || "VF").toUpperCase();

      const authenticatedUser: User = {
        id: sbUser.id,
        fullName: fullName,
        email: sbUser.email || cleanEmail,
        phone:
          sbUser.phone ||
          sbUser.user_metadata?.phone ||
          "+62 812-xxxx-xxxx",
        role: "Warga Terverifikasi",
        avatar: initials,
        biometricsEnabled: false,
        smartNotifications: true,
        sensor3DActive: false,
        encryptionStandard: "AES-256",
        securitySessionActive: true,
      };

      const token = authData.session?.access_token || `sb_session_${Date.now()}`;
      setAccessToken(token);

      try {
        await SecureStore.setItemAsync("access_token", token);
      } catch {
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.localStorage.setItem("access_token", token);
        }
      }

      setUser(authenticatedUser);
      setIsAuthenticated(true);
      setRememberMe(remMe);
      await saveSession(authenticatedUser, remMe, token);

      return { success: true };
    } catch (err: any) {
      console.warn("Login exception:", err);
      return {
        success: false,
        message:
          err?.message ||
          "Terjadi kesalahan koneksi saat masuk. Silakan coba lagi.",
      };
    }
  };

  // ─── Register Supabase Auth (signUp) ──────────────────────────────
  const register = async (data: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    smartNotifications?: boolean;
  }): Promise<{ success: boolean; message?: string }> => {
    try {
      if (!isSupabaseConfigured) {
        return {
          success: false,
          message:
            "Konfigurasi Supabase (.env) belum diisi. Salin .env.example menjadi .env lalu masukkan kredensial Supabase.",
        };
      }

      // 1. Sanitasi Input: Bersihkan input email dan data teks menggunakan .trim()
      const cleanEmail = data.email.trim();
      const cleanFullName = data.fullName.trim();
      const cleanPhone = data.phone?.trim() || "";

      if (!cleanFullName || !cleanEmail || !data.password.trim()) {
        return {
          success: false,
          message: "Lengkapi semua data pendaftaran dengan benar.",
        };
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanEmail)) {
        return {
          success: false,
          message: "Format email tidak valid. Gunakan format: nama@domain.com",
        };
      }

      if (data.password.length < 6) {
        return {
          success: false,
          message: "Kata sandi minimal harus 6 karakter.",
        };
      }

      // 2. Sign Up: Panggil supabase.auth.signUp
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: data.password,
        options: {
          data: {
            full_name: cleanFullName,
            fullName: cleanFullName,
            phone: cleanPhone,
            smart_notifications: data.smartNotifications ?? true,
          },
        },
      });

      if (authError) {
        console.warn("[Auth] Supabase signUp error:", authError.message);
        return {
          success: false,
          message: authError.message || "Gagal melakukan pendaftaran akun.",
        };
      }

      const sbUser = authData.user;
      const newId = sbUser ? sbUser.id : `usr_${Date.now()}`;

      const nameParts = cleanFullName.split(/\s+/);
      const initials =
        nameParts.length >= 2
          ? (nameParts[0][0] + nameParts[1][0]).toUpperCase()
          : (cleanFullName.slice(0, 2) || "VF").toUpperCase();

      const newUser: User = {
        id: newId,
        fullName: cleanFullName,
        email: cleanEmail,
        phone: cleanPhone || "+62 812-xxxx-xxxx",
        role: "Warga Terverifikasi",
        avatar: initials,
        biometricsEnabled: false,
        smartNotifications: data.smartNotifications ?? true,
        sensor3DActive: false,
        encryptionStandard: "AES-256",
        securitySessionActive: true,
      };

      const token = authData.session?.access_token || `sb_session_${Date.now()}`;
      setAccessToken(token);

      try {
        await SecureStore.setItemAsync("access_token", token);
      } catch {
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.localStorage.setItem("access_token", token);
        }
      }

      // Simpan session pengguna
      setUser(newUser);
      setIsAuthenticated(true);
      setRememberMe(true);
      await saveSession(newUser, true, token);

      return { success: true };
    } catch (err: any) {
      console.warn("Register error:", err);
      return {
        success: false,
        message: err?.message || "Terjadi kesalahan saat pendaftaran akun.",
      };
    }
  };

  // ─── Instant Account Switch (NO re-login!) ────────────────────────
  const switchAccount = async (
    email: string,
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      const registeredUsers = await getRegisteredUsers();
      const target = registeredUsers.find(
        (u) => u.email.toLowerCase() === email.toLowerCase(),
      );

      if (!target) {
        return { success: false, message: "Akun tidak ditemukan." };
      }

      const activeUser = target.user;
      setUser(activeUser);
      setIsAuthenticated(true);
      setRememberMe(true);
      await saveSession(activeUser, true);

      return { success: true };
    } catch (err) {
      console.warn("Switch account error:", err);
      return { success: false, message: "Gagal mengganti akun." };
    }
  };

  // ─── Find Account (for Forgot Password step 1) ────────────────────
  const findAccount = async (
    emailOrUsername: string,
  ): Promise<RegisteredUser | null> => {
    try {
      const trimmed = emailOrUsername.trim().toLowerCase();
      const registeredUsers = await getRegisteredUsers();
      const found = registeredUsers.find(
        (u) =>
          u.email.toLowerCase() === trimmed ||
          u.user.fullName.toLowerCase() === trimmed,
      );
      return found || null;
    } catch {
      return null;
    }
  };

  // ─── Reset Password (for Forgot Password step 3) ──────────────────
  const resetPassword = async (
    email: string,
    newPassword: string,
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      if (newPassword.length < 6) {
        return { success: false, message: "Kata sandi minimal 6 karakter." };
      }
      const registeredUsers = await getRegisteredUsers();
      const idx = registeredUsers.findIndex(
        (u) => u.email.toLowerCase() === email.toLowerCase(),
      );
      if (idx === -1) {
        return { success: false, message: "Akun tidak ditemukan." };
      }
      registeredUsers[idx] = { ...registeredUsers[idx], password: newPassword };
      await saveRegisteredUsers(registeredUsers);
      return { success: true };
    } catch {
      return { success: false, message: "Gagal mengatur ulang kata sandi." };
    }
  };

  // ─── Sign Out Supabase Auth (signOut & logout) ────────────────────
  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn("Supabase signOut error:", err);
    }

    try {
      await SecureStore.deleteItemAsync("access_token");
    } catch (err) {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.localStorage.removeItem("access_token");
      }
    }

    setSession(null);
    setSupabaseUser(null);
    setUser(null);
    setAccessToken(null);
    setRememberMe(false);
    setIsAuthenticated(false);

    try {
      await deleteSecure(SECURE_KEYS.SESSION_TOKEN);
    } catch (err) {
      console.warn("Failed to delete session on logout:", err);
    }
  };

  const logout = signOut;

  // ─── Update Profile ───────────────────────────────────────────────
  const updateProfile = async (updated: Partial<User>) => {
    if (user) {
      const newUser = { ...user, ...updated };
      setUser(newUser);
      await updateRegisteredUser(newUser);
      await saveSession(newUser, rememberMe);
    }
  };

  // ─── Biometrics ───────────────────────────────────────────────────
  const verifyBiometric = async (
    _type: "face" | "fingerprint",
  ): Promise<boolean> => {
    if (user) {
      setIsAuthenticated(true);
      await saveSession(user, true);
    }
    return true;
  };

  const toggleBiometrics = async (enabled?: boolean) => {
    if (user) {
      const nextVal = enabled !== undefined ? enabled : !user.biometricsEnabled;
      await updateProfile({ biometricsEnabled: nextVal });
    }
  };

  const updateRegisteredUser = async (updatedUser: User) => {
    const registeredUsers = await getRegisteredUsers();
    const updatedList = registeredUsers.map((ru) =>
      ru.user.id === updatedUser.id ? { ...ru, user: updatedUser } : ru,
    );
    await saveRegisteredUsers(updatedList);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        supabaseUser,
        session,
        loading,
        isLoading: loading,
        isAuthenticated,
        rememberMe,
        hasRegisteredUsers,
        accessToken,
        signOut,
        logout,
        login,
        register,
        updateProfile,
        verifyBiometric,
        toggleBiometrics,
        switchAccount,
        findAccount,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export default AuthContext;
