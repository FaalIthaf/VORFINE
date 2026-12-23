import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { logger } from "@/utils/logger";
import { Ionicons } from "@expo/vector-icons";
import React, { Component, ErrorInfo, ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

/**
 * Global Error Boundary VORFÍNE:
 * Menangkap error tak terduga saat render agar aplikasi tidak crash mentah
 * dan tidak membocorkan detail internal/stack trace ke pengguna pada build produksi.
 */
export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logger.error("Unhandled UI error caught by AppErrorBoundary", {
      message: error?.message,
      componentStack: __DEV__ ? errorInfo?.componentStack : undefined,
    });
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <View style={styles.card}>
            <View style={styles.iconCircle}>
              <Ionicons name="alert-circle-outline" size={38} color="#DC2626" />
            </View>
            <Text style={styles.brand}>VORFÍNE</Text>
            <Text style={styles.title}>Terjadi Gangguan Sementara</Text>
            <Text style={styles.description}>
              Mohon maaf, tampilan ini mengalami kendala tak terduga. Data Anda
              tetap aman. Silakan tekan tombol di bawah untuk memuat ulang.
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.retryButtonPressed,
              ]}
              onPress={this.handleReset}
              accessibilityRole="button"
              accessibilityLabel="Muat ulang aplikasi VORFÍNE"
            >
              <Ionicons name="reload-outline" size={18} color={Colors.white} />
              <Text style={styles.retryButtonText}>Coba Muat Ulang</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  brand: {
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 2,
    color: Colors.primary,
    marginBottom: 4,
    fontFamily: Platform.select({ ios: "Times New Roman", default: "serif" }),
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
    marginBottom: Spacing.sm,
  },
  description: {
    fontSize: 13.5,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: Spacing.xl,
  },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.md,
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  retryButtonPressed: {
    opacity: 0.85,
  },
  retryButtonText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: "700",
  },
});

export default AppErrorBoundary;
