import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { useAuth } from "@/features/auth";
import { Profile } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface ProfileModalProps {
  visible: boolean;
  onClose: () => void;
  profiles: Profile[];
  selectedProfileId: string;
  onSelectProfile: (id: string) => void;
  onAddProfile: (name: string) => void;
  onDeleteProfile?: (id: string) => void;
}

const getInitials = (name: string): string => {
  const cleaned = name.trim();
  if (!cleaned) return "VF";
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
};

export const ProfileModal: React.FC<ProfileModalProps> = ({
  visible,
  onClose,
  profiles,
  selectedProfileId,
  onSelectProfile,
  onAddProfile,
  onDeleteProfile,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { user, logout } = useAuth();

  const [isAdding, setIsAdding] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [addError, setAddError] = useState("");
  const [confirmDeleteProfile, setConfirmDeleteProfile] =
    useState<Profile | null>(null);
  const [inlineNotice, setInlineNotice] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = (
    message: string,
    type: "success" | "error" = "success",
  ) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    setInlineNotice({ message, type });
    noticeTimerRef.current = setTimeout(() => {
      setInlineNotice(null);
    }, 2500);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Reset state setiap kali modal ditutup
  useEffect(() => {
    if (!visible) {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      setIsAdding(false);
      setNewProfileName("");
      setAddError("");
      setConfirmDeleteProfile(null);
      setInlineNotice(null);
    }
  }, [visible]);

  const handleCreate = () => {
    const trimmed = newProfileName.trim();
    if (!trimmed) {
      setAddError("Nama profil wajib diisi.");
      return;
    }
    onAddProfile(trimmed);
    setNewProfileName("");
    setAddError("");
    setIsAdding(false);
    showNotice(`Profil "${trimmed}" berhasil dibuat!`, "success");
  };

  const handleSelectProfile = (id: string) => {
    setConfirmDeleteProfile(null);
    onSelectProfile(id);
    onClose();
  };

  const handleRequestDelete = (profile: Profile) => {
    setIsAdding(false);
    setAddError("");
    setConfirmDeleteProfile(profile);
  };

  const handleConfirmDelete = () => {
    if (!confirmDeleteProfile || !onDeleteProfile) return;
    const targetId = confirmDeleteProfile.id;
    const targetName = confirmDeleteProfile.name;
    setConfirmDeleteProfile(null);
    onDeleteProfile(targetId);
    showNotice(`Profil "${targetName}" telah dihapus.`, "success");
  };

  const handleLogout = async () => {
    onClose();
    try {
      await SecureStore.deleteItemAsync("access_token");
    } catch {}
    await logout();
    router.replace("/login" as any);
  };

  if (!visible) {
    return null;
  }

  const accountName = user?.fullName || "Pengguna VORFÍNE";
  const accountEmail = user?.email || "";
  const canDelete = Boolean(onDeleteProfile) && profiles.length > 1;

  const isCompactMobile = width < 600;
  const sheetHeight = isCompactMobile
    ? Math.round(height * 0.86)
    : Math.min(Math.round(height * 0.82), 680);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        {/* Sibling backdrop pressable agar tidak nested button di Web */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Tutup menu akun dan profil"
        />

        <View
          style={[
            styles.sheet,
            {
              height: sheetHeight,
              maxWidth: isCompactMobile ? undefined : 500,
            },
          ]}
        >
          {/* Pinned Header */}
          <View style={styles.headerContainer}>
            <View style={styles.dragHandleWrap}>
              <View style={styles.dragHandle} />
            </View>

            <View style={styles.headerRow}>
              <View style={styles.headerTextCol}>
                <Text style={styles.sheetTitle}>Akun & Profil</Text>
                <Text style={styles.sheetSubtitle}>
                  Kelola akun dan profil keuanganmu
                </Text>
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.closeBtn,
                  pressed && styles.pressed,
                ]}
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
              >
                <Ionicons name="close" size={22} color="#334155" />
              </Pressable>
            </View>
          </View>

          {/* Scrollable Body with proper KeyboardAvoidingView */}
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.bodyKeyboardView}
          >
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={styles.bodyScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Inline Status Banner (terlihat langsung di atas Modal native) */}
              {inlineNotice ? (
                <View
                  style={[
                    styles.inlineNoticeBanner,
                    inlineNotice.type === "error"
                      ? styles.inlineNoticeError
                      : styles.inlineNoticeSuccess,
                  ]}
                >
                  <Ionicons
                    name={
                      inlineNotice.type === "error"
                        ? "alert-circle"
                        : "checkmark-circle"
                    }
                    size={19}
                    color={
                      inlineNotice.type === "error" ? "#DC2626" : "#16A34A"
                    }
                  />
                  <Text
                    style={[
                      styles.inlineNoticeText,
                      inlineNotice.type === "error"
                        ? styles.inlineNoticeTextError
                        : styles.inlineNoticeTextSuccess,
                    ]}
                  >
                    {inlineNotice.message}
                  </Text>
                </View>
              ) : null}

              {/* Account Summary Card */}
              <View style={styles.accountCard}>
                <View style={styles.accountAvatar}>
                  <Text style={styles.accountAvatarText}>
                    {getInitials(accountName)}
                  </Text>
                </View>
                <View style={styles.accountInfoCol}>
                  <Text style={styles.accountName} numberOfLines={1}>
                    {accountName}
                  </Text>
                  {accountEmail ? (
                    <Text style={styles.accountEmail} numberOfLines={1}>
                      {accountEmail}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.accountStatusBadge}>
                  <View style={styles.accountStatusDot} />
                  <Text style={styles.accountStatusText}>Aktif</Text>
                </View>
              </View>

              {/* Section Title */}
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  Profil Keuangan ({profiles.length})
                </Text>
                <Text style={styles.sectionHint}>
                  Ketuk kartu untuk beralih
                </Text>
              </View>

              {/* Full-Width "+ Buat Profil Baru" Button */}
              {!isAdding ? (
                <Pressable
                  style={({ pressed }) => [
                    styles.createProfileBtn,
                    pressed && styles.createProfileBtnPressed,
                  ]}
                  onPress={() => {
                    setConfirmDeleteProfile(null);
                    setIsAdding(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Buat profil keuangan baru"
                >
                  <Ionicons
                    name="add-circle"
                    size={20}
                    color={Colors.primary}
                  />
                  <Text style={styles.createProfileBtnText}>
                    Buat Profil Baru
                  </Text>
                </Pressable>
              ) : (
                <View style={styles.addFormCard}>
                  <Text style={styles.addFormLabel}>Nama Profil Baru</Text>
                  <TextInput
                    style={[
                      styles.addInput,
                      addError ? styles.addInputError : null,
                    ]}
                    placeholder="Contoh: Tabungan, Usaha, Keluarga..."
                    placeholderTextColor="#94A3B8"
                    value={newProfileName}
                    onChangeText={(val) => {
                      setNewProfileName(val);
                      if (addError) setAddError("");
                    }}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={handleCreate}
                  />
                  {addError ? (
                    <Text style={styles.addErrorText}>{addError}</Text>
                  ) : null}
                  <View style={styles.addFormActions}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.formBtn,
                        styles.cancelFormBtn,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => {
                        setIsAdding(false);
                        setNewProfileName("");
                        setAddError("");
                      }}
                    >
                      <Text style={styles.cancelFormBtnText}>Batal</Text>
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [
                        styles.formBtn,
                        styles.saveFormBtn,
                        pressed && styles.pressed,
                      ]}
                      onPress={handleCreate}
                    >
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={Colors.white}
                      />
                      <Text style={styles.saveFormBtnText}>Simpan</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {/* Inline Delete Confirmation Card */}
              {confirmDeleteProfile ? (
                <View style={styles.confirmDeleteCard}>
                  <View style={styles.confirmDeleteHeader}>
                    <Ionicons
                      name="warning-outline"
                      size={20}
                      color="#DC2626"
                    />
                    <Text style={styles.confirmDeleteTitle}>
                      Hapus profil "{confirmDeleteProfile.name}"?
                    </Text>
                  </View>
                  <Text style={styles.confirmDeleteDesc}>
                    Semua transaksi, anggaran, dan jadwal di profil ini akan
                    ikut terhapus permanen.
                  </Text>
                  <View style={styles.confirmDeleteActions}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.formBtn,
                        styles.cancelDeleteBtn,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setConfirmDeleteProfile(null)}
                    >
                      <Text style={styles.cancelDeleteBtnText}>Batal</Text>
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [
                        styles.formBtn,
                        styles.confirmDeleteBtn,
                        pressed && styles.pressed,
                      ]}
                      onPress={handleConfirmDelete}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={17}
                        color={Colors.white}
                      />
                      <Text style={styles.confirmDeleteBtnText}>Ya, Hapus</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {/* Profile Cards */}
              <View style={styles.profileCardsWrap}>
                {profiles.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Ionicons
                      name="folder-open-outline"
                      size={36}
                      color="#94A3B8"
                    />
                    <Text style={styles.emptyTitle}>Belum Ada Profil</Text>
                    <Text style={styles.emptySub}>
                      Ketuk tombol "Buat Profil Baru" di atas untuk membuat
                      profil keuangan pertamamu.
                    </Text>
                  </View>
                ) : (
                  profiles.map((profile) => {
                    const isSelected = profile.id === selectedProfileId;
                    return (
                      <View
                        key={profile.id}
                        style={[
                          styles.profileCard,
                          isSelected && styles.profileCardSelected,
                        ]}
                      >
                        <Pressable
                          style={({ pressed }) => [
                            styles.profileCardMain,
                            pressed && styles.pressed,
                          ]}
                          onPress={() => handleSelectProfile(profile.id)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                          accessibilityLabel={`Pilih profil ${profile.name}`}
                        >
                          <View
                            style={[
                              styles.profileAvatar,
                              isSelected && styles.profileAvatarSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.profileAvatarText,
                                isSelected && styles.profileAvatarTextSelected,
                              ]}
                            >
                              {getInitials(profile.name)}
                            </Text>
                          </View>

                          <View style={styles.profileTextCol}>
                            <Text
                              style={[
                                styles.profileName,
                                isSelected && styles.profileNameSelected,
                              ]}
                              numberOfLines={1}
                            >
                              {profile.name}
                            </Text>
                            <Text
                              style={[
                                styles.profileMeta,
                                isSelected && styles.profileMetaSelected,
                              ]}
                            >
                              {isSelected
                                ? "Sedang aktif"
                                : "Ketuk untuk beralih"}
                            </Text>
                          </View>

                          {isSelected ? (
                            <Ionicons
                              name="checkmark-circle"
                              size={24}
                              color="#16A34A"
                            />
                          ) : null}
                        </Pressable>

                        {canDelete ? (
                          <Pressable
                            hitSlop={6}
                            style={({ pressed }) => [
                              styles.deleteIconBtn,
                              pressed && styles.deleteIconBtnPressed,
                            ]}
                            onPress={() => handleRequestDelete(profile)}
                            accessibilityRole="button"
                            accessibilityLabel={`Hapus profil ${profile.name}`}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={20}
                              color="#DC2626"
                            />
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </View>
            </ScrollView>
          </KeyboardAvoidingView>

          {/* Pinned Footer above Android/iOS Safe Area */}
          <View
            style={[
              styles.footerContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <Pressable
              style={({ pressed }) => [
                styles.logoutBtn,
                pressed && styles.logoutBtnPressed,
              ]}
              onPress={handleLogout}
              accessibilityRole="button"
              accessibilityLabel="Keluar atau logout dari akun"
            >
              <Ionicons name="log-out-outline" size={20} color="#DC2626" />
              <Text style={styles.logoutBtnText}>Keluar (Logout)</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    width: "100%",
    alignSelf: "center",
    backgroundColor: Colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 22,
  },
  headerContainer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    backgroundColor: Colors.white,
  },
  dragHandleWrap: {
    alignItems: "center",
    marginBottom: 12,
  },
  dragHandle: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: "#CBD5E1",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
  },
  sheetSubtitle: {
    fontSize: 13.5,
    color: "#64748B",
    marginTop: 2,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  bodyKeyboardView: {
    flex: 1,
  },
  bodyScroll: {
    flex: 1,
  },
  bodyScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 16,
  },
  inlineNoticeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  inlineNoticeSuccess: {
    backgroundColor: "#F0FDF4",
    borderColor: "#86EFAC",
  },
  inlineNoticeError: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
  },
  inlineNoticeText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
  },
  inlineNoticeTextSuccess: {
    color: "#15803D",
  },
  inlineNoticeTextError: {
    color: "#B91C1C",
  },
  accountCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 16,
    padding: 14,
    gap: 14,
  },
  accountAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  accountAvatarText: {
    color: Colors.white,
    fontSize: 17,
    fontWeight: "700",
  },
  accountInfoCol: {
    flex: 1,
  },
  accountName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  accountEmail: {
    fontSize: 13.5,
    color: "#64748B",
    marginTop: 2,
  },
  accountStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.round,
  },
  accountStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#16A34A",
  },
  accountStatusText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#15803D",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  sectionHint: {
    fontSize: 12.5,
    color: "#64748B",
  },
  createProfileBtn: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: "#F0FDF9",
    borderWidth: 1.5,
    borderColor: "#5EEAD4",
    borderStyle: "dashed",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  createProfileBtnPressed: {
    backgroundColor: "#CCFBF1",
  },
  createProfileBtnText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: Colors.primary,
  },
  addFormCard: {
    backgroundColor: "#F0FDF9",
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: 16,
    padding: 14,
  },
  addFormLabel: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#1F4D47",
    marginBottom: 8,
  },
  addInput: {
    minHeight: 48,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: "#0F172A",
  },
  addInputError: {
    borderColor: "#DC2626",
  },
  addErrorText: {
    fontSize: 12.5,
    color: "#DC2626",
    marginTop: 6,
    fontWeight: "500",
  },
  addFormActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  formBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  cancelFormBtn: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  cancelFormBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#475569",
  },
  saveFormBtn: {
    backgroundColor: Colors.primary,
  },
  saveFormBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.white,
  },
  confirmDeleteCard: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 16,
    padding: 14,
  },
  confirmDeleteHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  confirmDeleteTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#991B1B",
  },
  confirmDeleteDesc: {
    fontSize: 13.5,
    color: "#B91C1C",
    lineHeight: 19,
    marginBottom: 12,
  },
  confirmDeleteActions: {
    flexDirection: "row",
    gap: 10,
  },
  cancelDeleteBtn: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  cancelDeleteBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7F1D1D",
  },
  confirmDeleteBtn: {
    backgroundColor: "#DC2626",
  },
  confirmDeleteBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.white,
  },
  profileCardsWrap: {
    gap: 12,
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.md,
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderStyle: "dashed",
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: "700",
    color: "#334155",
    marginTop: 8,
  },
  emptySub: {
    fontSize: 13.5,
    color: "#64748B",
    textAlign: "center",
    marginTop: 4,
    lineHeight: 19,
  },
  profileCard: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 16,
    paddingRight: 10,
    overflow: "hidden",
  },
  profileCardSelected: {
    backgroundColor: "#F0FDF4",
    borderColor: "#86EFAC",
  },
  profileCardMain: {
    flex: 1,
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingLeft: 14,
    paddingRight: 10,
    gap: 14,
  },
  profileAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarSelected: {
    backgroundColor: "#16A34A",
  },
  profileAvatarText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#334155",
  },
  profileAvatarTextSelected: {
    color: Colors.white,
  },
  profileTextCol: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#0F172A",
  },
  profileNameSelected: {
    fontWeight: "700",
    color: "#14532D",
  },
  profileMeta: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
  profileMetaSelected: {
    color: "#16A34A",
    fontWeight: "600",
  },
  deleteIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },
  deleteIconBtnPressed: {
    backgroundColor: "#FEE2E2",
    opacity: 0.85,
  },
  footerContainer: {
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: Colors.white,
  },
  logoutBtn: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 14,
    paddingVertical: 12,
  },
  logoutBtnPressed: {
    backgroundColor: "#FEE2E2",
  },
  logoutBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#DC2626",
  },
  pressed: {
    opacity: 0.78,
  },
});

export default ProfileModal;
