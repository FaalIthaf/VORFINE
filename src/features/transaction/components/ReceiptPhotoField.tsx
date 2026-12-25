import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { TransactionItem } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

interface ReceiptPhotoFieldProps {
  receiptUri: string | null;
  type: "income" | "expense";
  onOpenCamera: () => void;
  onRemovePhoto: () => void;
}

/**
 * Komponen input foto bukti transaksi (pemasukan/pengeluaran) menggunakan kamera.
 */
export const ReceiptPhotoField: React.FC<ReceiptPhotoFieldProps> = ({
  receiptUri,
  type,
  onOpenCamera,
  onRemovePhoto,
}) => {
  const hintText =
    type === "income"
      ? "Potret bukti sumber uang didapat (nota, transfer, atau slip)"
      : "Potret struk atau barang untuk pengingat pengeluaran";

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Bukti Foto Pengingat (Opsional)</Text>
      {receiptUri ? (
        <View style={styles.previewCard}>
          <Image
            source={{ uri: receiptUri }}
            style={styles.thumbnail}
            contentFit="cover"
          />
          <View style={styles.previewActions}>
            <Text style={styles.previewReadyText}>Bukti foto tersimpan</Text>
            <View style={styles.actionRow}>
              <Pressable style={styles.retakeBtn} onPress={onOpenCamera}>
                <Ionicons
                  name="camera-outline"
                  size={15}
                  color={Colors.primary}
                />
                <Text style={styles.retakeText}>Foto Ulang</Text>
              </Pressable>
              <Pressable style={styles.removeBtn} onPress={onRemovePhoto}>
                <Ionicons name="trash-outline" size={15} color="#C0392B" />
                <Text style={styles.removeText}>Hapus</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <Pressable style={styles.cameraBox} onPress={onOpenCamera}>
          <View style={styles.iconCircle}>
            <Ionicons name="camera-outline" size={22} color={Colors.primary} />
          </View>
          <View style={styles.cameraTextWrap}>
            <Text style={styles.cameraBtnTitle}>Buka Kamera</Text>
            <Text style={styles.cameraBtnSub}>{hintText}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#8B9DA0" />
        </Pressable>
      )}
    </View>
  );
};

interface ReceiptPreviewModalProps {
  item: TransactionItem | null;
  onClose: () => void;
}

/**
 * Modal untuk melihat ulang foto bukti transaksi yang sudah tersimpan.
 */
export const ReceiptPreviewModal: React.FC<ReceiptPreviewModalProps> = ({
  item,
  onClose,
}) => {
  if (!item || !item.receiptUri) return null;

  return (
    <Modal
      visible={!!item}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={styles.modalCard}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.modalHeader}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.modalSub}>
                {item.amount} • {item.date}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color="#526569" />
            </Pressable>
          </View>
          <Image
            source={{ uri: item.receiptUri }}
            style={styles.fullImage}
            contentFit="contain"
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  label: {
    fontSize: 12.5,
    fontWeight: "600",
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  cameraBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F4F8F8",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#E0F2F1",
    justifyContent: "center",
    alignItems: "center",
  },
  cameraTextWrap: {
    flex: 1,
  },
  cameraBtnTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.primary,
  },
  cameraBtnSub: {
    fontSize: 11.5,
    color: "#5C7074",
    marginTop: 2,
  },
  previewCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F8FAFB",
    borderWidth: 1,
    borderColor: "#D0D5DD",
    borderRadius: BorderRadius.md,
    padding: 8,
  },
  thumbnail: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: "#E2E8F0",
  },
  previewActions: {
    flex: 1,
  },
  previewReadyText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#1E8449",
    marginBottom: 6,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
  retakeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#E0F2F1",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  retakeText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: Colors.primary,
  },
  removeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  removeText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#C0392B",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.sm,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  modalSub: {
    fontSize: 12,
    color: "#526569",
    marginTop: 2,
  },
  fullImage: {
    width: "100%",
    height: 360,
    borderRadius: BorderRadius.md,
    backgroundColor: "#111827",
  },
});
