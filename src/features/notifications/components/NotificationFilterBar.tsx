import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Colors, Spacing } from "@/constants/theme";

interface NotificationFilterBarProps {
  isChecked: boolean;
  onToggle: () => void;
  unreadCount?: number;
  totalCount?: number;
  onMarkAllRead?: () => void;
  onClearAll?: () => void;
  onOpenPushTest?: () => void;
}

export const NotificationFilterBar: React.FC<NotificationFilterBarProps> = ({
  isChecked,
  onToggle,
  unreadCount = 0,
  totalCount = 0,
  onMarkAllRead,
  onClearAll,
  onOpenPushTest,
}) => {
  return (
    <View
      style={[
        styles.container,
        isChecked ? styles.containerChecked : styles.containerUnchecked,
      ]}
    >
      <View style={styles.barContent}>
        <Pressable
          style={({ pressed }) => [styles.row, pressed && styles.pressedState]}
          onPress={onToggle}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isChecked }}
          accessibilityLabel="Filter notifikasi belum dibaca"
        >
          {/* Custom Square Checkbox */}
          <View
            style={[
              styles.checkboxBase,
              isChecked ? styles.checkboxChecked : styles.checkboxUnchecked,
            ]}
          >
            {isChecked && (
              <Ionicons name="checkmark" size={13} color={Colors.white} />
            )}
          </View>

          {/* Label Teks "Belum Dibaca" */}
          <Text style={styles.labelText}>
            Belum Dibaca{unreadCount > 0 ? ` (${unreadCount})` : ""}
          </Text>
        </Pressable>

        {/* Action Buttons */}
        <View style={styles.actionsRow}>
          {onOpenPushTest && (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                pressed && styles.pressedState,
              ]}
              onPress={onOpenPushTest}
              accessibilityRole="button"
              accessibilityLabel="Buka pendaftaran token dan uji push notification"
            >
              <Ionicons name="paper-plane-outline" size={14} color="#42767D" />
              <Text style={styles.actionBtnText}>Push Token</Text>
            </Pressable>
          )}
          {unreadCount > 0 && onMarkAllRead && (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                pressed && styles.pressedState,
              ]}
              onPress={onMarkAllRead}
              accessibilityRole="button"
              accessibilityLabel="Tandai semua notifikasi sudah dibaca"
            >
              <Ionicons name="checkmark-done" size={14} color="#42767D" />
              <Text style={styles.actionBtnText}>Tandai Semua</Text>
            </Pressable>
          )}
          {totalCount > 0 && onClearAll && (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                styles.clearBtn,
                pressed && styles.pressedState,
              ]}
              onPress={onClearAll}
              accessibilityRole="button"
              accessibilityLabel="Hapus semua notifikasi"
            >
              <Ionicons name="trash-outline" size={14} color="#C0392B" />
              <Text style={styles.clearBtnText}>Hapus</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md - 2,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  containerChecked: {
    backgroundColor: "#E2E8EA",
  },
  containerUnchecked: {
    backgroundColor: "#F2F4F5",
  },
  barContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  checkboxBase: {
    width: 19,
    height: 19,
    borderRadius: 3,
    borderWidth: 1.6,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 9,
  },
  checkboxChecked: {
    backgroundColor: "#42767D",
    borderColor: "#32575C",
  },
  checkboxUnchecked: {
    backgroundColor: Colors.white,
    borderColor: "#4A6B70",
  },
  labelText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#2C3E50",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  actionBtnText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#2D4E53",
  },
  clearBtn: {
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
  },
  clearBtnText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#C0392B",
  },
  pressedState: {
    opacity: 0.75,
  },
});

export default NotificationFilterBar;
