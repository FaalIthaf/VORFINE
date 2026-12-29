import { showSnackbar } from "@/components/AppSnackbar";
import {
    BorderRadius,
    Colors,
    MaxContentWidth,
    Spacing,
} from "@/constants/theme";
import { useApp } from "@/context/AppContext";
import { resolveNotificationNavigationTarget } from "@/services/notificationHelpers";
import { NotificationItem } from "@/types";
import { useRouter } from "expo-router";
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    FlatList,
    ListRenderItem,
    Platform,
    RefreshControl,
    StatusBar,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { NotificationCard } from "../components/NotificationCard";
import { NotificationFilterBar } from "../components/NotificationFilterBar";
import { NotificationHeader } from "../components/NotificationHeader";

export const NotificationScreen: React.FC = () => {
  const router = useRouter();
  const {
    notifications,
    unreadNotificationCount,
    toggleReadNotification,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearNotifications,
    setActiveTab,
  } = useApp();

  // State Checkbox Filter "Belum Dibaca" (default false agar seluruh riwayat langsung tampil)
  const [isUnreadOnly, setIsUnreadOnly] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  const showFeedback = useCallback((msg: string) => {
    showSnackbar({ message: msg, type: "success" });
  }, []);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }, [router]);

  const handleToggleFilter = useCallback(() => {
    setIsUnreadOnly((prev) => !prev);
  }, []);

  const handleCardPress = useCallback(
    (item: NotificationItem) => {
      if (!item.isRead) {
        markNotificationRead(item.id);
      }

      const target = resolveNotificationNavigationTarget({
        category: item.category,
        title: item.title,
        body: item.body,
        message: item.message,
        meta: item.meta,
      });

      if (target.type === "notifications") {
        if (!item.isRead) {
          showFeedback("Notifikasi ditandai sudah dibaca.");
        }
        return;
      }

      if (target.type === "schedule") {
        setActiveTab("schedule");
      } else if (target.type === "budget") {
        setActiveTab("finance");
      }

      router.push({
        pathname: target.pathname,
        params: {
          ...(target.params || {}),
          notifTrigger: String(Date.now()),
        },
      } as any);
    },
    [markNotificationRead, setActiveTab, router, showFeedback],
  );

  const handleToggleRead = useCallback(
    (item: NotificationItem) => {
      toggleReadNotification(item.id);
      showFeedback(
        item.isRead
          ? "Notifikasi ditandai belum dibaca."
          : "Notifikasi ditandai sudah dibaca.",
      );
    },
    [toggleReadNotification, showFeedback],
  );

  const handleDelete = useCallback(
    (item: NotificationItem) => {
      deleteNotification(item.id);
      showFeedback("Notifikasi dihapus.");
    },
    [deleteNotification, showFeedback],
  );

  const handleMarkAllRead = useCallback(() => {
    markAllNotificationsRead();
    showFeedback("Semua notifikasi ditandai sudah dibaca.");
  }, [markAllNotificationsRead, showFeedback]);

  const handleClearAll = useCallback(() => {
    clearNotifications();
    showFeedback("Semua notifikasi berhasil dihapus.");
  }, [clearNotifications, showFeedback]);

  const onRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    setRefreshing(true);
    refreshTimerRef.current = setTimeout(() => {
      setRefreshing(false);
      showFeedback("Daftar notifikasi diperbarui");
    }, 500);
  }, [showFeedback]);

  // Urutkan terbaru di atas berdasarkan timestamp
  const displayedNotifications = useMemo(() => {
    const sorted = [...notifications].sort(
      (a, b) => (b.timestamp || 0) - (a.timestamp || 0),
    );
    if (isUnreadOnly) {
      return sorted.filter((notif) => !notif.isRead);
    }
    return sorted;
  }, [notifications, isUnreadOnly]);

  const keyExtractor = useCallback((item: NotificationItem) => item.id, []);

  const renderItem: ListRenderItem<NotificationItem> = useCallback(
    ({ item }) => (
      <View style={styles.responsiveWrapper}>
        <NotificationCard
          item={item}
          onPress={() => handleCardPress(item)}
          onToggleRead={() => handleToggleRead(item)}
          onDelete={() => handleDelete(item)}
        />
      </View>
    ),
    [handleCardPress, handleToggleRead, handleDelete],
  );

  const listEmptyComponent = useMemo(
    () => (
      <View style={styles.responsiveWrapper}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {isUnreadOnly
              ? "Tidak ada notifikasi baru yang belum dibaca."
              : "Belum ada riwayat notifikasi. Notifikasi jadwal dan budget akan muncul di sini."}
          </Text>
        </View>
      </View>
    ),
    [isUnreadOnly],
  );

  // Skema background dinamis:
  // Checked: Mode Kiri (#D0D7D9 - abu-abu kebiruan gelap)
  // Unchecked: Mode Kanan (#FFFFFF - terang)
  const currentBackgroundColor = isUnreadOnly
    ? Colors.notificationBgDark
    : Colors.notificationBgLight;

  return (
    <View
      style={[
        styles.rootContainer,
        { backgroundColor: currentBackgroundColor },
      ]}
    >
      <StatusBar
        {...({
          barStyle: "light-content",
          backgroundColor: Colors.primary,
        } as any)}
      />

      {/* Top Bar Header */}
      <NotificationHeader onBackPress={handleBack} />

      {/* Filter Checkbox "Belum Dibaca" + Aksi Massal */}
      <NotificationFilterBar
        isChecked={isUnreadOnly}
        onToggle={handleToggleFilter}
        unreadCount={unreadNotificationCount}
        totalCount={notifications.length}
        onMarkAllRead={handleMarkAllRead}
        onClearAll={handleClearAll}
      />

      {/* Virtualized Notification List (FlatList untuk performa optimal) */}
      <FlatList
        data={displayedNotifications}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListEmptyComponent={listEmptyComponent}
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md + 4,
    paddingBottom: Spacing.xxl + 16,
  },
  responsiveWrapper: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
  },
  emptyContainer: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#BDC7C9",
    marginVertical: Spacing.lg,
  },
  emptyText: {
    color: "#5F7478",
    fontSize: 13,
    textAlign: "center",
    fontWeight: "500",
    lineHeight: 19,
  },
});

export default NotificationScreen;
