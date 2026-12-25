import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { NotificationItem } from "@/types";

interface NotificationCardProps {
  item: NotificationItem;
  onPress?: () => void;
  onToggleRead?: () => void;
  onDelete?: () => void;
}

const NotificationCardComponent: React.FC<NotificationCardProps> = ({
  item,
  onPress,
  onToggleRead,
  onDelete,
}) => {
  const rawBody = item.body || item.message || "";
  const formattedMessage =
    rawBody.startsWith('"') && rawBody.endsWith('"')
      ? rawBody
      : `"${rawBody}"`;

  const displayTitle = item.title || "Notification";
  const categoryLower = (item.category || "").toLowerCase();
  const isSchedule =
    categoryLower === "schedule" || categoryLower.includes("jadwal");
  const isBudget =
    categoryLower === "budget" ||
    categoryLower.includes("anggaran") ||
    categoryLower.includes("budget");

  const tier = item.meta?.tier as "info" | "warning" | "critical" | undefined;
  const categoryLabel = isSchedule
    ? "Jadwal"
    : isBudget
      ? "Budget"
      : item.category || "Info";
  const categoryIcon: keyof typeof Ionicons.glyphMap = isSchedule
    ? "alarm-outline"
    : isBudget
      ? tier === "critical"
        ? "alert-circle-outline"
        : tier === "warning"
          ? "warning-outline"
          : "wallet-outline"
      : "notifications-outline";

  const tierDotColor =
    tier === "critical"
      ? "#F87171"
      : tier === "warning"
        ? "#FBBF24"
        : "#6EE7B7";

  return (
    <Pressable
      style={({ pressed, hovered }: any) => [
        styles.cardContainer,
        item.isRead && styles.cardRead,
        hovered && styles.cardHovered,
        pressed && styles.cardPressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Notifikasi: ${displayTitle}. ${rawBody}, waktu ${item.time}`}
    >
      {/* Header Card (Baris Atas: Judul/Kategori di kiri, Timestamp di kanan) */}
      <View style={styles.cardHeaderRow}>
        <View style={styles.titleGroup}>
          {!item.isRead && (
            <View
              style={[styles.unreadDot, { backgroundColor: tierDotColor }]}
            />
          )}
          <Text style={styles.notificationLabel} numberOfLines={1}>
            {displayTitle}
          </Text>
        </View>
        <Text style={styles.timeLabel}>{item.time}</Text>
      </View>

      {/* Body Card (Isi Pesan Sistem Terformat) */}
      <View style={styles.cardBody}>
        <Text style={styles.messageText}>{formattedMessage}</Text>
      </View>

      {/* Footer Card: Category Badge & Inline Actions (aman di Android & Web) */}
      <View style={styles.cardFooter}>
        <View style={styles.categoryBadge}>
          <Ionicons name={categoryIcon} size={12} color="#E2ECEE" />
          <Text style={styles.categoryBadgeText}>{categoryLabel}</Text>
        </View>

        <View
          style={styles.actionsRow}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          {...({
            onClick: (e: any) => {
              e?.stopPropagation?.();
            },
          } as any)}
        >
          {onToggleRead && (
            <Pressable
              style={({ pressed }) => [
                styles.inlineActionBtn,
                pressed && styles.inlineActionPressed,
              ]}
              onPressIn={(e) => {
                e?.stopPropagation?.();
              }}
              onPress={(e) => {
                e?.stopPropagation?.();
                onToggleRead();
              }}
              {...({
                onClick: (e: any) => {
                  e?.stopPropagation?.();
                },
              } as any)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={
                item.isRead
                  ? "Tandai belum dibaca"
                  : "Tandai sudah dibaca"
              }
            >
              <Ionicons
                name={item.isRead ? "mail-unread-outline" : "checkmark-done-outline"}
                size={13}
                color={Colors.white}
              />
              <Text style={styles.inlineActionText}>
                {item.isRead ? "Belum Dibaca" : "Tandai Dibaca"}
              </Text>
            </Pressable>
          )}
          {onDelete && (
            <Pressable
              style={({ pressed }) => [
                styles.deleteIconBtn,
                pressed && styles.inlineActionPressed,
              ]}
              onPressIn={(e) => {
                e?.stopPropagation?.();
              }}
              onPress={(e) => {
                e?.stopPropagation?.();
                onDelete();
              }}
              {...({
                onClick: (e: any) => {
                  e?.stopPropagation?.();
                },
              } as any)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Hapus notifikasi"
            >
              <Ionicons name="trash-outline" size={14} color="#FEE2E2" />
            </Pressable>
          )}
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: "#42767D",
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    borderColor: "#2D4E53",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md + 2,
    marginBottom: Spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3,
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  cardRead: {
    opacity: 0.82,
    borderColor: "#3D6369",
  },
  cardHovered: {
    borderColor: "#5E9EA7",
    shadowOpacity: 0.22,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.992 }],
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
    gap: 8,
  },
  titleGroup: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 6,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  notificationLabel: {
    color: Colors.white,
    fontSize: 13.5,
    fontWeight: "700",
    letterSpacing: 0.1,
    flex: 1,
  },
  timeLabel: {
    color: "#E2ECEE",
    fontSize: 12,
    fontWeight: "500",
  },
  cardBody: {
    marginTop: 2,
  },
  messageText: {
    color: Colors.white,
    fontSize: 12.5,
    fontWeight: "500",
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.14)",
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.round,
  },
  categoryBadgeText: {
    color: "#E2ECEE",
    fontSize: 11,
    fontWeight: "600",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  inlineActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0, 0, 0, 0.18)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  inlineActionText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: "600",
  },
  deleteIconBtn: {
    padding: 5,
    borderRadius: 8,
    backgroundColor: "rgba(220, 38, 38, 0.28)",
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  inlineActionPressed: {
    opacity: 0.7,
  },
});

export const NotificationCard = React.memo(NotificationCardComponent);

export default NotificationCard;
