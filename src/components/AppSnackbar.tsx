import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type SnackbarType = "success" | "error" | "warning" | "info";

export interface SnackbarOptions {
  message: string;
  type?: SnackbarType;
  duration?: number;
}

interface InternalSnackbarPayload {
  id: number;
  message: string;
  type: SnackbarType;
  duration: number;
}

type SnackbarListener = (payload: InternalSnackbarPayload) => void;

const listeners = new Set<SnackbarListener>();
let nextId = 1;

/**
 * Menampilkan Snackbar modern VORFÍNE secara global di Android, iOS, dan Web.
 */
export function showSnackbar(
  messageOrOptions: string | SnackbarOptions,
  type: SnackbarType = "info",
  duration: number = 3000,
): void {
  const payload: InternalSnackbarPayload =
    typeof messageOrOptions === "string"
      ? {
          id: nextId++,
          message: messageOrOptions,
          type,
          duration,
        }
      : {
          id: nextId++,
          message: messageOrOptions.message,
          type: messageOrOptions.type ?? "info",
          duration: messageOrOptions.duration ?? 3000,
        };

  listeners.forEach((listener) => {
    try {
      listener(payload);
    } catch {
      // Abaikan error listener individu
    }
  });
}

function subscribeSnackbar(listener: SnackbarListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const SNACKBAR_THEME: Record<
  SnackbarType,
  { accent: string; bg: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  success: {
    accent: "#22C55E",
    bg: "rgba(34, 197, 94, 0.18)",
    icon: "checkmark-circle",
  },
  error: {
    accent: "#EF4444",
    bg: "rgba(239, 68, 68, 0.18)",
    icon: "alert-circle",
  },
  warning: {
    accent: "#F59E0B",
    bg: "rgba(245, 158, 11, 0.18)",
    icon: "warning",
  },
  info: {
    accent: "#38BDF8",
    bg: "rgba(56, 189, 248, 0.18)",
    icon: "information-circle",
  },
};

export const AppSnackbar: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [snackbar, setSnackbar] = useState<InternalSnackbarPayload | null>(
    null,
  );
  const translateY = useRef(new Animated.Value(28)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 24,
        duration: 180,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setSnackbar(null);
      }
    });
  }, [opacity, translateY]);

  useEffect(() => {
    const unsubscribe = subscribeSnackbar((payload) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      setSnackbar(payload);
      translateY.setValue(28);
      opacity.setValue(0);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          tension: 90,
          friction: 11,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]).start();

      timerRef.current = setTimeout(() => {
        dismiss();
      }, payload.duration);
    });

    return () => {
      unsubscribe();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [dismiss, opacity, translateY]);

  if (!snackbar) return null;

  const visual = SNACKBAR_THEME[snackbar.type];
  const bottomOffset = Math.max(insets.bottom, 12) + 70;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { bottom: bottomOffset }]}
    >
      <Animated.View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          styles.container,
          {
            borderLeftColor: visual.accent,
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={[styles.iconCircle, { backgroundColor: visual.bg }]}>
          <Ionicons name={visual.icon} size={20} color={visual.accent} />
        </View>

        <Text style={styles.message} numberOfLines={3}>
          {snackbar.message}
        </Text>

        <Pressable
          onPress={dismiss}
          hitSlop={8}
          style={({ pressed }) => [
            styles.closeBtn,
            pressed && styles.closeBtnPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Tutup pesan"
        >
          <Ionicons name="close" size={18} color="#94A3B8" />
        </Pressable>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    zIndex: 99999,
    ...(Platform.OS === "web" ? { pointerEvents: "box-none" as any } : {}),
  },
  container: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: "#0F172A",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderLeftWidth: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 20,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  message: {
    flex: 1,
    color: Colors.white,
    fontSize: 13.5,
    fontWeight: "600",
    lineHeight: 19,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.round,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnPressed: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
});

export default AppSnackbar;
