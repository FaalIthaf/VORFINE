import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { useAuth } from "@/features/auth";
import { Profile } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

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
  const { user, logout } = useAuth();
  const [isAdding, setIsAdding] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [addError, setAddError] = useState("");
  const [confirmDeleteProfile, setConfirmDeleteProfile] =
    useState<Profile | null>(null);

  // Reset state setiap kali modal ditutup
  useEffect(() => {
    if (!visible) {
      setIsAdding(false);
      setNewProfileName("");
      setAddError("");
      setConfirmDeleteProfile(null);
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
    setConfirmDeleteProfile(null);
    onDeleteProfile(targetId);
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

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        {/* Sibling backdrop pressable agar tidak nested button di Web */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Tutup menu akun dan profil"
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.keyboardView}
          pointerEvents="box-none"
        >
          <View style={styles.sheet}>
            {/* Drag Handle */}
            <View style={styles.dragHandleWrap}>
              <View style={styles.dragHandle} />
            </View>

            {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerTextCol}>
                <Text style={styles.sheetTitle}>Akun & Profil</Text>
                <Text style={styles.sheetSubtitle}>
                  Kelola profil keuanganmu dengan mudah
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
                <Ionicons name="close" size={20} color="#475569" />
              </Pressable>
            </View>

            {/* Kartu Akun Aktif */}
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

            {/* Header Seksi Profil + Tombol Tambah */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                Profil Keuangan ({profiles.length})
              </Text>
              {!isAdding && (
                <Pressable
                  style={({ pressed }) => [
                    styles.addPillBtn,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    setConfirmDeleteProfile(null);
                    setIsAdding(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Tambah profil baru"
                >
                  <Ionicons name="add" size={16} color={Colors.white} />
                  <Text style={styles.addPillText}>Tambah</Text>
                </Pressable>
              )}
            </View>

            {/* Form Tambah Profil Inline */}
            {isAdding && (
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
                      size={16}
                      color={Colors.white}
                    />
                    <Text style={styles.saveFormBtnText}>Simpan</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Banner Konfirmasi Hapus Inline (Berfungsi di Web, Android & iOS) */}
            {confirmDeleteProfile && (
              <View style={styles.confirmDeleteCard}>
                <View style={styles.confirmDeleteHeader}>
                  <Ionicons name="warning-outline" size={18} color="#DC2626" />
                  <Text style={styles.confirmDeleteTitle}>
                    Hapus profil "{confirmDeleteProfile.name}"?
                  </Text>
                </View>
                <Text style={styles.confirmDeleteDesc}>
                  Semua transaksi, anggaran, dan jadwal di profil ini akan ikut
                  terhapus permanen.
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
                      size={15}
                      color={Colors.white}
                    />
                    <Text style={styles.confirmDeleteBtnText}>Ya, Hapus</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Daftar Kartu Profil */}
            <ScrollView
              style={styles.profileList}
              contentContainerStyle={styles.profileListContent}
              bounces={false}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {profiles.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons
                    name="folder-open-outline"
                    size={32}
                    color="#94A3B8"
                  />
                  <Text style={styles.emptyTitle}>Belum Ada Profil</Text>
                  <Text style={styles.emptySub}>
                    Ketuk tombol Tambah di atas untuk membuat profil keuangan
                    pertamamu.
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
                            {isSelected ? "Sedang aktif" : "Ketuk untuk beralih"}
                          </Text>
                        </View>

                        {isSelected && (
                          <Ionicons
                            name="checkmark-circle"
                            size={22}
                            color="#16A34A"
                          />
                        )}
                      </Pressable>

                      {canDelete && (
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
                            size={18}
                            color="#DC2626"
                          />
                        </Pressable>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>

            {/* Footer Action: Keluar (Logout) */}
            <View style={styles.footerDivider} />
            <Pressable
              style={({ pressed }) => [
                styles.logoutBtn,
                pressed && styles.logoutBtnPressed,
              ]}
              onPress={handleLogout}
              accessibilityRole="button"
              accessibilityLabel="Keluar atau logout dari akun"
            >
              <Ionicons name="log-out-outline" size={18} color="#DC2626" />
              <Text style={styles.logoutBtnText}>Keluar (Logout)</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "flex-end",
  },
  keyboardView: {
    width: "100%",
  },
  sheet: {
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    backgroundColor: Colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 34 : Spacing.lg,
    maxHeight: "85%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 18,
  },
  dragHandleWrap: {
    alignItems: "center",
    marginBottom: 12,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  headerTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  sheetTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#0F172A",
  },
  sheetSubtitle: {
    fontSize: 12.5,
    color: "#64748B",
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  accountCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: BorderRadius.lg,
    padding: 12,
    marginBottom: Spacing.md,
    gap: 12,
  },
  accountAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  accountAvatarText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: "700",
  },
  accountInfoCol: {
    flex: 1,
  },
  accountName: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  accountEmail: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  accountStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: BorderRadius.round,
  },
  accountStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#16A34A",
  },
  accountStatusText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#15803D",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#334155",
  },
  addPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.round,
  },
  addPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.white,
  },
  addFormCard: {
    backgroundColor: "#F0FDF9",
    borderWidth: 1,
    borderColor: "#99F6E4",
    borderRadius: BorderRadius.lg,
    padding: 12,
    marginBottom: 10,
  },
  addFormLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1F4D47",
    marginBottom: 6,
  },
  addInput: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: BorderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0F172A",
  },
  addInputError: {
    borderColor: "#DC2626",
  },
  addErrorText: {
    fontSize: 11.5,
    color: "#DC2626",
    marginTop: 4,
  },
  addFormActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  formBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 9,
    borderRadius: BorderRadius.md,
  },
  cancelFormBtn: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  cancelFormBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  saveFormBtn: {
    backgroundColor: Colors.primary,
  },
  saveFormBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.white,
  },
  confirmDeleteCard: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: BorderRadius.lg,
    padding: 12,
    marginBottom: 10,
  },
  confirmDeleteHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  confirmDeleteTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "700",
    color: "#991B1B",
  },
  confirmDeleteDesc: {
    fontSize: 12,
    color: "#B91C1C",
    lineHeight: 17,
    marginBottom: 10,
  },
  confirmDeleteActions: {
    flexDirection: "row",
    gap: 8,
  },
  cancelDeleteBtn: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  cancelDeleteBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7F1D1D",
  },
  confirmDeleteBtn: {
    backgroundColor: "#DC2626",
  },
  confirmDeleteBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.white,
  },
  profileList: {
    maxHeight: 280,
  },
  profileListContent: {
    gap: 8,
    paddingBottom: 6,
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.md,
    backgroundColor: "#F8FAFC",
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderStyle: "dashed",
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#334155",
    marginTop: 8,
  },
  emptySub: {
    fontSize: 12.5,
    color: "#64748B",
    textAlign: "center",
    marginTop: 4,
    lineHeight: 18,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: BorderRadius.lg,
    paddingRight: 8,
    overflow: "hidden",
  },
  profileCardSelected: {
    backgroundColor: "#F0FDF4",
    borderColor: "#86EFAC",
  },
  profileCardMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    paddingLeft: 12,
    paddingRight: 8,
    gap: 11,
  },
  profileAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarSelected: {
    backgroundColor: "#16A34A",
  },
  profileAvatarText: {
    fontSize: 13.5,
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
    fontSize: 14.5,
    fontWeight: "600",
    color: "#0F172A",
  },
  profileNameSelected: {
    fontWeight: "700",
    color: "#14532D",
  },
  profileMeta: {
    fontSize: 11.5,
    color: "#64748B",
    marginTop: 1,
  },
  profileMetaSelected: {
    color: "#16A34A",
    fontWeight: "600",
  },
  deleteIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteIconBtnPressed: {
    backgroundColor: "#FEE2E2",
    opacity: 0.85,
  },
  footerDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: BorderRadius.lg,
    paddingVertical: 12,
  },
  logoutBtnPressed: {
    backgroundColor: "#FEE2E2",
  },
  logoutBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#DC2626",
  },
  pressed: {
    opacity: 0.78,
  },
});

export default ProfileModal;
