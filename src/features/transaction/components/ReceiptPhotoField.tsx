import { showSnackbar } from "@/components/AppSnackbar";
import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { TransactionItem } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import React, { useEffect, useState } from "react";
import {
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

const NON_IMAGE_EXT_REGEX = /\.(pdf|doc|docx|xls|xlsx|csv|txt)(?:$|\?)/i;

const isNonImageDocumentUri = (uri: string): boolean => {
  const lower = uri.toLowerCase();
  if (lower.startsWith("data:application/pdf")) return true;
  if (lower.startsWith("data:image/")) return false;
  return NON_IMAGE_EXT_REGEX.test(lower);
};

const getReadableFileName = (uri: string): string => {
  if (uri.startsWith("data:")) return "Dokumen Terlampir";
  try {
    const clean = uri.split("?")[0];
    const parts = clean.split("/");
    const last = parts[parts.length - 1];
    return decodeURIComponent(last || "Dokumen Bukti");
  } catch {
    return "Dokumen Bukti";
  }
};

interface ReceiptPhotoFieldProps {
  receiptUri: string | null;
  type: "income" | "expense";
  onOpenCamera: () => void;
  onSelectDocument?: (uri: string) => void;
  onRemovePhoto: () => void;
}

/**
 * Komponen input bukti transaksi (pemasukan/pengeluaran) menggunakan kamera atau Document Picker.
 */
export const ReceiptPhotoField: React.FC<ReceiptPhotoFieldProps> = ({
  receiptUri,
  type,
  onOpenCamera,
  onSelectDocument,
  onRemovePhoto,
}) => {
  const hintText =
    type === "income"
      ? "Potret atau pilih file nota, transfer, atau slip (opsional)"
      : "Potret atau pilih file struk/invoice pengeluaran (opsional)";

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/*", "application/pdf"],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const pickedUri = result.assets[0].uri;
        if (pickedUri) {
          onSelectDocument?.(pickedUri);
        }
      }
    } catch (error: any) {
      showSnackbar({
        message:
          error?.message ||
          "Tidak dapat membuka pemilih dokumen di perangkat ini.",
        type: "error",
      });
    }
  };

  const isDocFile = receiptUri ? isNonImageDocumentUri(receiptUri) : false;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Bukti Transaksi (Opsional)</Text>
      {receiptUri ? (
        <View style={styles.previewCard}>
          {isDocFile ? (
            <View style={styles.docThumbnail}>
              <Ionicons
                name="document-text-outline"
                size={28}
                color={Colors.primary}
              />
            </View>
          ) : (
            <Image
              source={{ uri: receiptUri }}
              style={styles.thumbnail}
              contentFit="cover"
            />
          )}
          <View style={styles.previewActions}>
            <Text style={styles.previewReadyText} numberOfLines={1}>
              {isDocFile
                ? getReadableFileName(receiptUri)
                : "Bukti transaksi tersimpan"}
            </Text>
            <View style={styles.actionRow}>
              <Pressable style={styles.retakeBtn} onPress={onOpenCamera}>
                <Ionicons
                  name="camera-outline"
                  size={15}
                  color={Colors.primary}
                />
                <Text style={styles.retakeText}>Kamera</Text>
              </Pressable>
              {onSelectDocument ? (
                <Pressable style={styles.retakeBtn} onPress={handlePickDocument}>
                  <Ionicons
                    name="document-attach-outline"
                    size={15}
                    color={Colors.primary}
                  />
                  <Text style={styles.retakeText}>File</Text>
                </Pressable>
              ) : null}
              <Pressable style={styles.removeBtn} onPress={onRemovePhoto}>
                <Ionicons name="trash-outline" size={15} color="#C0392B" />
                <Text style={styles.removeText}>Hapus</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.pickerContainer}>
          <Text style={styles.helperSubText}>{hintText}</Text>
          <View style={styles.pickerBtnRow}>
            <Pressable style={styles.cameraBox} onPress={onOpenCamera}>
              <View style={styles.iconCircle}>
                <Ionicons
                  name="camera-outline"
                  size={20}
                  color={Colors.primary}
                />
              </View>
              <Text style={styles.cameraBtnTitle}>Kamera</Text>
            </Pressable>

            {onSelectDocument ? (
              <Pressable style={styles.cameraBox} onPress={handlePickDocument}>
                <View style={styles.iconCircle}>
                  <Ionicons
                    name="document-attach-outline"
                    size={20}
                    color={Colors.primary}
                  />
                </View>
                <Text style={styles.cameraBtnTitle}>Pilih Dokumen</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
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
  const [docError, setDocError] = useState("");

  useEffect(() => {
    setDocError("");
  }, [item]);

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
          {isNonImageDocumentUri(item.receiptUri) ? (
            <View style={styles.docPreviewBox}>
              <Ionicons
                name="document-text-outline"
                size={48}
                color={Colors.primary}
              />
              <Text style={styles.docPreviewName} numberOfLines={2}>
                {getReadableFileName(item.receiptUri)}
              </Text>
              <Pressable
                style={styles.openDocBtn}
                onPress={async () => {
                  try {
                    setDocError("");
                    await Linking.openURL(item.receiptUri!);
                  } catch {
                    setDocError(
                      "Tidak dapat membuka file. Dokumen tersimpan di perangkat lokal.",
                    );
                    showSnackbar({
                      message: "Tidak dapat membuka file dokumen.",
                      type: "error",
                    });
                  }
                }}
              >
                <Ionicons name="open-outline" size={16} color={Colors.white} />
                <Text style={styles.openDocBtnText}>Buka Dokumen</Text>
              </Pressable>
              {docError ? (
                <Text style={styles.docErrorText}>{docError}</Text>
              ) : null}
            </View>
          ) : (
            <Image
              source={{ uri: item.receiptUri }}
              style={styles.fullImage}
              contentFit="contain"
            />
          )}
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
  pickerContainer: {
    gap: 6,
  },
  helperSubText: {
    fontSize: 11.5,
    color: "#5C7074",
  },
  pickerBtnRow: {
    flexDirection: "row",
    gap: 10,
  },
  cameraBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#F4F8F8",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E0F2F1",
    justifyContent: "center",
    alignItems: "center",
  },
  cameraBtnTitle: {
    fontSize: 12.5,
    fontWeight: "700",
    color: Colors.primary,
  },
  docThumbnail: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: "#E0F2F1",
    justifyContent: "center",
    alignItems: "center",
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
  docPreviewBox: {
    width: "100%",
    paddingVertical: 32,
    paddingHorizontal: 16,
    borderRadius: BorderRadius.md,
    backgroundColor: "#F4F8F8",
    alignItems: "center",
    gap: 12,
  },
  docPreviewName: {
    fontSize: 13.5,
    fontWeight: "600",
    color: Colors.textPrimary,
    textAlign: "center",
  },
  openDocBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
  },
  openDocBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.white,
  },
  docErrorText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#DC2626",
    textAlign: "center",
    marginTop: 4,
  },
});
