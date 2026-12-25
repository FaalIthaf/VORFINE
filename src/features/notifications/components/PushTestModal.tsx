import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import {
  getStoredPushToken,
  isValidExpoPushToken,
  NOTIFICATION_CHANNELS,
  registerForPushNotificationsAsync,
  sendRemotePushTest,
} from "@/services/notificationService";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface PushTestModalProps {
  visible: boolean;
  onClose: () => void;
}

type RouteTargetKey = "budget" | "schedule" | "notifications";

const ROUTE_TARGETS: Array<{
  key: RouteTargetKey;
  label: string;
  route: string;
  category: string;
  channelId: string;
}> = [
  {
    key: "budget",
    label: "Keuangan (/finance)",
    route: "/finance",
    category: "budget",
    channelId: NOTIFICATION_CHANNELS.BUDGET,
  },
  {
    key: "schedule",
    label: "Jadwal (/schedule)",
    route: "/schedule",
    category: "schedule",
    channelId: NOTIFICATION_CHANNELS.SCHEDULE,
  },
  {
    key: "notifications",
    label: "Notifikasi",
    route: "/notifications",
    category: "notifications",
    channelId: NOTIFICATION_CHANNELS.BUDGET,
  },
];

export const PushTestModal: React.FC<PushTestModalProps> = ({
  visible,
  onClose,
}) => {
  const [registeredToken, setRegisteredToken] = useState<string | null>(null);
  const [regStatus, setRegStatus] = useState<
    "idle" | "registered" | "unsupported" | "denied" | "missing_project_id" | "error"
  >("idle");
  const [regMessage, setRegMessage] = useState<string>("");
  const [isRegistering, setIsRegistering] = useState<boolean>(false);

  // Remote push test form state
  const [targetToken, setTargetToken] = useState<string>("");
  const [pushTitle, setPushTitle] = useState<string>(
    "Uji Push VORFÍNE (Jarak Jauh)",
  );
  const [pushBody, setPushBody] = useState<string>(
    "Notifikasi push jarak jauh berhasil diterima. Ketuk untuk membuka halaman tujuan.",
  );
  const [selectedTarget, setSelectedTarget] = useState<RouteTargetKey>("budget");
  const [isSending, setIsSending] = useState<boolean>(false);
  const [sendResult, setSendResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!visible) return;
    let isMounted = true;
    getStoredPushToken().then((saved) => {
      if (!isMounted || !saved) return;
      setRegisteredToken(saved);
      setRegStatus("registered");
      setRegMessage("Menggunakan Expo Push Token yang tersimpan di perangkat.");
      setTargetToken((prev) => prev || saved);
    });
    return () => {
      isMounted = false;
    };
  }, [visible]);

  const handleRegisterToken = async () => {
    setIsRegistering(true);
    setRegMessage("");
    try {
      const result = await registerForPushNotificationsAsync();
      setRegStatus(result.status);
      setRegMessage(result.message);
      if (result.token) {
        setRegisteredToken(result.token);
        setTargetToken(result.token);
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const handleSendRemotePush = async () => {
    setSendResult(null);
    const trimmedToken = targetToken.trim();
    if (!isValidExpoPushToken(trimmedToken)) {
      setSendResult({
        success: false,
        message:
          "Masukkan Expo Push Token yang valid (ExponentPushToken[...]).",
      });
      return;
    }

    const targetConfig =
      ROUTE_TARGETS.find((t) => t.key === selectedTarget) || ROUTE_TARGETS[0];

    setIsSending(true);
    try {
      const res = await sendRemotePushTest({
        to: trimmedToken,
        title: pushTitle,
        body: pushBody,
        channelId: targetConfig.channelId,
        data: {
          category: targetConfig.category,
          route: targetConfig.route,
          source: "remote-push-test",
          ...(targetConfig.key === "budget"
            ? { focusBudget: "true", periodType: "monthly" }
            : {}),
        },
      });
      setSendResult({ success: res.success, message: res.message });
    } finally {
      setIsSending(false);
    }
  };

  const statusColor =
    regStatus === "registered"
      ? "#15803D"
      : regStatus === "idle"
        ? "#475569"
        : "#B45309";
  const statusBg =
    regStatus === "registered"
      ? "#DCFCE7"
      : regStatus === "idle"
        ? "#F1F5F9"
        : "#FEF3C7";
  const statusLabel =
    regStatus === "registered"
      ? "Terdaftar"
      : regStatus === "unsupported"
        ? "Perlu Dev Build / HP Fisik"
        : regStatus === "missing_project_id"
          ? "Perlu EAS projectId"
          : regStatus === "denied"
            ? "Izin Ditolak"
            : regStatus === "error"
              ? "Gagal"
              : "Belum Terdaftar";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={styles.card}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleGroup}>
              <Ionicons name="paper-plane-outline" size={20} color={Colors.primary} />
              <Text style={styles.headerTitle}>Token & Uji Push Jarak Jauh</Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Tutup panel push notification"
            >
              <Ionicons name="close" size={22} color="#64748B" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Bagian 1: Pendaftaran Token Push */}
            <View style={styles.sectionBox}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>1. Pendaftaran Token Push</Text>
                <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                  <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                    {statusLabel}
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionDesc}>
                Mendaftarkan Expo Push Token perangkat fisik agar dapat menerima
                push notification jarak jauh dari server/Expo Push Service.
              </Text>

              {registeredToken ? (
                <View style={styles.tokenBox}>
                  <Text style={styles.tokenLabel}>Expo Push Token:</Text>
                  <Text style={styles.tokenValue} selectable>
                    {registeredToken}
                  </Text>
                </View>
              ) : null}

              {regMessage ? (
                <Text
                  style={[
                    styles.infoText,
                    regStatus === "registered"
                      ? styles.infoSuccess
                      : styles.infoWarn,
                  ]}
                >
                  {regMessage}
                </Text>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  isRegistering && styles.btnDisabled,
                  pressed && !isRegistering && styles.pressed,
                ]}
                onPress={handleRegisterToken}
                disabled={isRegistering}
                accessibilityRole="button"
                accessibilityLabel="Daftarkan Expo Push Token"
              >
                {isRegistering ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <Ionicons name="key-outline" size={16} color={Colors.white} />
                )}
                <Text style={styles.primaryBtnText}>
                  {isRegistering ? "Mendaftarkan..." : "Daftarkan Push Token"}
                </Text>
              </Pressable>
            </View>

            {/* Bagian 2: Pengujian Push Jarak Jauh */}
            <View style={styles.sectionBox}>
              <Text style={styles.sectionTitle}>
                2. Uji Pengiriman Push Jarak Jauh
              </Text>
              <Text style={styles.sectionDesc}>
                Mengirim notifikasi via Expo Push API (exp.host) menggunakan
                token terdaftar atau tempelkan token HP fisik lain.
              </Text>

              <Text style={styles.fieldLabel}>Target Expo Push Token</Text>
              <TextInput
                style={styles.input}
                value={targetToken}
                onChangeText={setTargetToken}
                placeholder="ExponentPushToken[xxxxxxxxxxxxxxxx]"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Text style={styles.fieldLabel}>Judul Notifikasi</Text>
              <TextInput
                style={styles.input}
                value={pushTitle}
                onChangeText={setPushTitle}
                placeholder="Judul push notification"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.fieldLabel}>Isi Pesan</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={pushBody}
                onChangeText={setPushBody}
                placeholder="Pesan push notification..."
                placeholderTextColor="#94A3B8"
                multiline
              />

              <Text style={styles.fieldLabel}>Tujuan Navigasi (Data Payload)</Text>
              <View style={styles.chipsRow}>
                {ROUTE_TARGETS.map((target) => {
                  const active = selectedTarget === target.key;
                  return (
                    <Pressable
                      key={target.key}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setSelectedTarget(target.key)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {target.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {sendResult ? (
                <View
                  style={[
                    styles.resultBox,
                    sendResult.success ? styles.resultSuccess : styles.resultError,
                  ]}
                >
                  <Ionicons
                    name={
                      sendResult.success ? "checkmark-circle" : "alert-circle"
                    }
                    size={16}
                    color={sendResult.success ? "#15803D" : "#DC2626"}
                  />
                  <Text
                    style={[
                      styles.resultText,
                      { color: sendResult.success ? "#166534" : "#991B1B" },
                    ]}
                  >
                    {sendResult.message}
                  </Text>
                </View>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  styles.sendBtn,
                  isSending && styles.btnDisabled,
                  pressed && !isSending && styles.pressed,
                ]}
                onPress={handleSendRemotePush}
                disabled={isSending}
                accessibilityRole="button"
                accessibilityLabel="Kirim uji push notification jarak jauh"
              >
                {isSending ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <Ionicons name="send-outline" size={16} color={Colors.white} />
                )}
                <Text style={styles.primaryBtnText}>
                  {isSending ? "Mengirim..." : "Kirim Uji Push Jarak Jauh"}
                </Text>
              </Pressable>

              <Text style={styles.hintText}>
                Tip: Token di atas juga bisa ditempel ke Expo Push Notification
                Tool (expo.dev/notifications) untuk pengujian eksternal.
              </Text>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  card: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: "88%",
    paddingTop: Spacing.md,
    paddingBottom: Platform.OS === "ios" ? 32 : Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: Spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  headerTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  scrollBody: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
  },
  sectionBox: {
    backgroundColor: "#F8FAFC",
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: Spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  sectionDesc: {
    fontSize: 12,
    color: "#64748B",
    lineHeight: 17,
    marginBottom: Spacing.sm + 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  tokenBox: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: BorderRadius.md,
    padding: Spacing.sm + 2,
    marginBottom: Spacing.sm,
  },
  tokenLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
    marginBottom: 2,
  },
  tokenValue: {
    fontSize: 12,
    color: "#0F172A",
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  infoText: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: Spacing.sm,
  },
  infoSuccess: {
    color: "#166534",
  },
  infoWarn: {
    color: "#92400E",
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 4,
    marginTop: 6,
  },
  input: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: BorderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 10 : 8,
    fontSize: 12.5,
    color: "#0F172A",
  },
  textArea: {
    minHeight: 62,
    textAlignVertical: "top",
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
    marginBottom: Spacing.sm + 2,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.round,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  chipActive: {
    backgroundColor: "#42767D",
    borderColor: "#42767D",
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#334155",
  },
  chipTextActive: {
    color: Colors.white,
  },
  resultBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    borderRadius: BorderRadius.md,
    padding: 10,
    marginBottom: Spacing.sm,
    borderWidth: 1,
  },
  resultSuccess: {
    backgroundColor: "#DCFCE7",
    borderColor: "#86EFAC",
  },
  resultError: {
    backgroundColor: "#FEE2E2",
    borderColor: "#FCA5A5",
  },
  resultText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: 11,
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  sendBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#42767D",
    borderRadius: BorderRadius.md,
    paddingVertical: 11,
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  primaryBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: "700",
  },
  btnDisabled: {
    opacity: 0.65,
  },
  pressed: {
    opacity: 0.85,
  },
  hintText: {
    fontSize: 11,
    color: "#64748B",
    marginTop: Spacing.sm,
    lineHeight: 15,
    textAlign: "center",
  },
});

export default PushTestModal;
