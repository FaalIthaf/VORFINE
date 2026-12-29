import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { useAuth } from "@/features/auth";
import {
  InAppBannerPayload,
  resolveNotificationNavigationTarget,
  subscribeInAppBanner,
} from "@/services/notificationService";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const InAppNotificationBanner: React.FC = () => {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [banner, setBanner] = useState<InAppBannerPayload | null>(null);
  const [translateY] = useState(() => new Animated.Value(-120));
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissBanner = React.useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    Animated.timing(translateY, {
      toValue: -140,
      duration: 220,
      useNativeDriver: Platform.OS !== "web",
    }).start(() => {
      setBanner(null);
    });
  }, [translateY]);

  useEffect(() => {
    if (!user) {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      setBanner(null);
    }
  }, [user]);

  useEffect(() => {
    const unsubscribe = subscribeInAppBanner((payload) => {
      if (!user) return;
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
      }
      setBanner(payload);
      translateY.setValue(-120);
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: Platform.OS !== "web",
        tension: 80,
        friction: 10,
      }).start();

      hideTimerRef.current = setTimeout(() => {
        dismissBanner();
      }, 4500);
    });

    return () => {
      unsubscribe();
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
      }
    };
  }, [user, dismissBanner, translateY]);

  if (!banner) return null;

  const isCritical = banner.tier === "critical";
  const isWarning = banner.tier === "warning";
  const isSchedule = banner.category === "schedule";

  const accentColor = isCritical
    ? "#DC2626"
    : isWarning
      ? "#D97706"
      : isSchedule
        ? "#42767D"
        : "#0284C7";

  const iconName: keyof typeof Ionicons.glyphMap = isSchedule
    ? "alarm-outline"
    : isCritical
      ? "alert-circle"
      : isWarning
        ? "warning"
        : "notifications";

  const handlePress = () => {
    dismissBanner();
    try {
      const target = resolveNotificationNavigationTarget({
        category: banner.category,
        title: banner.title,
        body: banner.body,
        route: banner.meta?.route,
        meta: banner.meta,
      });
      router.push({
        pathname: target.pathname,
        params: {
          ...(target.params || {}),
          notifTrigger: String(Date.now()),
        },
      } as any);
    } catch (err) {
      console.warn("[InAppNotificationBanner] Gagal navigasi:", err);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { paddingTop: Math.max(insets.top, 10) + 6 }]}
    >
      <Animated.View
        style={[
          styles.bannerCard,
          { borderLeftColor: accentColor, transform: [{ translateY }] },
        ]}
      >
        <View style={styles.bannerContent}>
          <Pressable
            style={styles.bannerMainTouchable}
            onPress={handlePress}
            accessibilityRole="button"
            accessibilityLabel={`Notifikasi: ${banner.title}. ${banner.body}`}
          >
            <View
              style={[styles.iconCircle, { backgroundColor: `${accentColor}1A` }]}
            >
              <Ionicons name={iconName} size={20} color={accentColor} />
            </View>
            <View style={styles.textColumn}>
              <Text style={styles.titleText} numberOfLines={1}>
                {banner.title}
              </Text>
              <Text style={styles.bodyText} numberOfLines={2}>
                {banner.body}
              </Text>
            </View>
          </Pressable>
          <Pressable
            style={styles.closeBtn}
            onPress={dismissBanner}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Tutup notifikasi"
          >
            <Ionicons name="close" size={18} color="#64748B" />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    zIndex: 99999,
    ...(Platform.OS === "web" ? { pointerEvents: "box-none" as any } : {}),
  },
  bannerCard: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
  },
  bannerContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
    gap: Spacing.sm + 2,
  },
  bannerMainTouchable: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm + 2,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  textColumn: {
    flex: 1,
  },
  titleText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 2,
  },
  bodyText: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 16,
  },
  closeBtn: {
    padding: 4,
  },
});

export default InAppNotificationBanner;
