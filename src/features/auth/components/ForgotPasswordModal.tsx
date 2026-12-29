import { Button, Input } from "@/components/ui";
import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "../context/AuthContext";

interface ForgotPasswordModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (email: string) => void;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const resetAllState = () => {
    setEmail("");
    setErrorMsg("");
    setIsLoading(false);
    setIsSent(false);
  };

  const handleClose = () => {
    resetAllState();
    onClose();
  };

  const handleSubmit = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg("Masukkan alamat email akun yang terdaftar.");
      return;
    }

    setErrorMsg("");
    setIsLoading(true);
    try {
      const res = await resetPassword(cleanEmail);
      if (res.success) {
        setIsSent(true);
        onSuccess?.(cleanEmail);
      } else {
        setErrorMsg(res.message || "Gagal mengirim tautan reset kata sandi.");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
          accessibilityLabel="Tutup modal lupa kata sandi"
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.keyboardWrap}
          pointerEvents="box-none"
        >
          <View style={styles.card}>
            {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerTitleWrap}>
                <Ionicons
                  name="lock-open-outline"
                  size={20}
                  color={Colors.primary}
                />
                <Text style={styles.title}>Lupa Kata Sandi</Text>
              </View>
              <Pressable
                style={styles.closeBtn}
                onPress={handleClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </Pressable>
            </View>

            {isSent ? (
              <View style={styles.successBox}>
                <View style={styles.successIconCircle}>
                  <Ionicons
                    name="mail-open-outline"
                    size={30}
                    color="#16A34A"
                  />
                </View>
                <Text style={styles.successTitle}>Tautan Reset Terkirim</Text>
                <Text style={styles.successDesc}>
                  Kami telah mengirim tautan pengaturan ulang kata sandi ke{" "}
                  <Text style={styles.boldText}>{email.trim()}</Text>. Silakan
                  periksa kotak masuk atau folder spam email Anda.
                </Text>
                <Button
                  title="Kembali ke Masuk"
                  onPress={handleClose}
                  style={styles.actionBtn}
                />
              </View>
            ) : (
              <View style={styles.formWrap}>
                <Text style={styles.subtitle}>
                  Masukkan email akun VORFÍNE yang terdaftar. Kami akan
                  mengirimkan tautan reset kata sandi melalui Supabase Auth.
                </Text>

                {errorMsg ? (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle" size={16} color="#DC2626" />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                <Input
                  label="Email Terdaftar"
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (errorMsg) setErrorMsg("");
                  }}
                  placeholder="contoh@email.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  leftIcon={
                    <Ionicons
                      name="mail-outline"
                      size={18}
                      color={Colors.textSecondary}
                    />
                  }
                />

                <Button
                  title="Kirim Tautan Reset"
                  onPress={handleSubmit}
                  loading={isLoading}
                  style={styles.actionBtn}
                />

                <Pressable
                  style={styles.cancelLink}
                  onPress={handleClose}
                  accessibilityRole="button"
                >
                  <Text style={styles.cancelLinkText}>Batal</Text>
                </Pressable>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  keyboardWrap: {
    width: "100%",
    alignItems: "center",
  },
  card: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.sm,
  },
  headerTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  formWrap: {
    gap: 4,
  },
  subtitle: {
    fontSize: 13,
    color: "#64748B",
    lineHeight: 19,
    marginBottom: Spacing.sm,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: BorderRadius.md,
    padding: 10,
    marginBottom: Spacing.xs,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    color: "#DC2626",
  },
  actionBtn: {
    marginTop: Spacing.sm,
  },
  cancelLink: {
    alignItems: "center",
    paddingVertical: 10,
  },
  cancelLinkText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#64748B",
  },
  successBox: {
    alignItems: "center",
    paddingTop: Spacing.sm,
  },
  successIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.md,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#14532D",
    marginBottom: 6,
  },
  successDesc: {
    fontSize: 13,
    color: "#475569",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: Spacing.md,
  },
  boldText: {
    fontWeight: "700",
    color: "#0F172A",
  },
});

export default ForgotPasswordModal;
