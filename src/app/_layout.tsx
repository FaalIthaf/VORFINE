import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { InAppNotificationBanner } from "@/components/InAppNotificationBanner";
import { AppProvider } from "@/context/AppContext";
import { AuthProvider, useAuth } from "@/features/auth";
import {
  resolveNotificationNavigationTarget,
  subscribeNotificationResponse,
} from "@/services/notificationService";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

/**
 * Auth Guard component (Modul 4 - Step 4: Route Protection Guards):
 * - Melindungi rute aplikasi berdasarkan status sesi Supabase (user, loading, session).
 * - Jika loading === true: jangan lakukan redirect.
 * - Jika user === null dan berada di luar rute auth: arahkan ke halaman login.
 * - Jika user !== null dan berada di rute auth/login: arahkan ke halaman utama aplikasi.
 * - Saat logout (user menjadi null): arahkan kembali ke halaman login.
 */
function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  // Pastikan status loading diperiksa dari loading (atau isLoading)
  const isAuthLoading = loading ?? isLoading;

  const segs = segments as string[];
  const firstSegment = segs[0] || "";
  const authSubpage = segs[1] || "";

  // Cek apakah saat ini berada di rute auth/login
  const inAuthGroup = firstSegment === "auth" || firstSegment === "login";

  // Rute halaman masuk / pendaftaran yang perlu diredirect jika user sudah login
  const isLoginPageOrRegister =
    firstSegment === "login" ||
    (firstSegment === "auth" &&
      (authSubpage === "login" ||
        authSubpage === "register" ||
        authSubpage === ""));

  useEffect(() => {
    // 1. Guard Rule: Jika loading === true, jangan lakukan redirect
    if (isAuthLoading) return;

    // 2. Guard Rule: Jika user === null dan berada di luar rute auth (atau saat logout), arahkan ke halaman login
    if (!user && !inAuthGroup) {
      router.replace("/login" as any);
    }
    // 3. Guard Rule: Jika user !== null dan berada di rute auth/login, arahkan ke halaman utama aplikasi
    else if (user && isLoginPageOrRegister) {
      router.replace("/" as any);
    }
  }, [user, isAuthLoading, inAuthGroup, isLoginPageOrRegister]);

  useEffect(() => {
    const unsubscribe = subscribeNotificationResponse((response: any) => {
      if (!user || isAuthLoading) return;
      try {
        const content = response?.notification?.request?.content;
        const data = content?.data;
        const target = resolveNotificationNavigationTarget({
          category: data?.category,
          title: content?.title,
          body: content?.body,
          route: data?.route,
          meta: data,
        });
        requestAnimationFrame(() => {
          try {
            router.push({
              pathname: target.pathname,
              params: {
                ...(target.params || {}),
                notifTrigger: String(Date.now()),
              },
            } as any);
          } catch (navErr) {
            console.warn("[RootLayout] Gagal navigasi dari notifikasi:", navErr);
          }
        });
      } catch (err) {
        console.warn("[RootLayout] Error memproses respons notifikasi:", err);
      }
    });
    return unsubscribe;
  }, [user, isAuthLoading, router]);

  // Prevent flash of protected dashboard content before auth check completes or redirect fires
  if (isAuthLoading || (!user && !inAuthGroup)) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#F8F9FA",
        }}
      >
        <ActivityIndicator size="large" color="#1F4D47" />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <SafeAreaProvider>
          <AppProvider>
            <StatusBar style="light" />
            <AuthGuard>
              <Stack
                screenOptions={{
                  headerShown: false,
                  animation: "none",
                  contentStyle: { backgroundColor: "#F8F9FA" },
                }}
              >
                {/* Dashboard / Beranda Utama */}
                <Stack.Screen name="index" options={{ title: "Beranda" }} />

                {/* Fitur Utama */}
                <Stack.Screen name="finance" options={{ title: "Keuangan" }} />
                <Stack.Screen name="schedule" options={{ title: "Jadwal" }} />
                <Stack.Screen
                  name="location"
                  options={{ title: "Layanan Lokasi & Peta" }}
                />
                <Stack.Screen
                  name="expense"
                  options={{ title: "Detail Pengeluaran" }}
                />
                <Stack.Screen
                  name="income"
                  options={{ title: "Detail Pemasukan" }}
                />
                <Stack.Screen
                  name="notifications"
                  options={{ title: "Notifikasi" }}
                />
                <Stack.Screen
                  name="info"
                  options={{ title: "Informasi Aplikasi" }}
                />

                {/* Autentikasi (Task 3: Session Protection & Route Guard) */}
                <Stack.Screen name="login" options={{ title: "Masuk Akun" }} />
                <Stack.Screen
                  name="auth/login"
                  options={{ title: "Masuk Akun" }}
                />
                <Stack.Screen
                  name="auth/register"
                  options={{ title: "Daftar Akun" }}
                />
                <Stack.Screen
                  name="auth/fingerprint"
                  options={{ title: "Verifikasi Sidik Jari" }}
                />
                <Stack.Screen
                  name="auth/face-id"
                  options={{ title: "Verifikasi Face ID" }}
                />
                <Stack.Screen
                  name="camera"
                  options={{ title: "Kamera Bukti Transaksi" }}
                />
              </Stack>
              <InAppNotificationBanner />
            </AuthGuard>
          </AppProvider>
        </SafeAreaProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
