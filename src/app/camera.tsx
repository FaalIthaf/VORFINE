import { showSnackbar } from "@/components/AppSnackbar";
import { Colors, Spacing } from "@/constants/theme";
import { useApp } from "@/context/AppContext";
import { Ionicons } from "@expo/vector-icons";
import { CameraType, CameraView, useCameraPermissions } from "expo-camera";
import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Halaman Kamera Bukti Transaksi VORFÍNE.
 * Memotret bukti sumber pemasukan atau rincian pengeluaran,
 * menampilkan pratinjau, lalu menyimpan foto ke form transaksi aktif.
 */
export default function CameraScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { setCapturedReceiptUri } = useApp();

  const cameraRef = useRef<CameraView>(null);
  const [facing, setFacing] = useState<CameraType>("back");
  const [permission, requestPermission] = useCameraPermissions();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);

  const isIncome = params.mode === "income";
  const helperHint = isIncome
    ? "Potret bukti sumber pemasukan Anda (nota, transfer, atau slip)"
    : "Potret struk atau barang pengeluaran sebagai pengingat";

  const handlePickWebImage = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "image/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (err: any) {
      showSnackbar({
        message: err?.message || "Tidak dapat memilih gambar dari perangkat.",
        type: "error",
      });
    }
  };

  if (Platform.OS === "web" && !photoUri) {
    return (
      <View style={styles.permissionContainer}>
        <View style={styles.permissionIconCircle}>
          <Ionicons name="camera-outline" size={40} color={Colors.primary} />
        </View>
        <Text style={styles.permissionTitle}>Mode Preview Web</Text>
        <Text style={styles.permissionDesc}>
          Akses kamera langsung tersedia pada aplikasi Android/iOS (APK). Di
          browser Web Preview, Anda tetap dapat melampirkan foto bukti transaksi
          dari perangkat.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={handlePickWebImage}>
          <Text style={styles.primaryBtnText}>Pilih Foto dari Perangkat</Text>
        </Pressable>
        <Pressable
          style={styles.secondaryBtn}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/finance" as any)
          }
        >
          <Text style={styles.secondaryBtnText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <View style={styles.permissionIconCircle}>
          <Ionicons name="camera-outline" size={40} color={Colors.primary} />
        </View>
        <Text style={styles.permissionTitle}>Izin Kamera Diperlukan</Text>
        <Text style={styles.permissionDesc}>
          VORFÍNE membutuhkan akses kamera agar Anda dapat memotret bukti
          pemasukan atau struk pengeluaran sebagai pengingat.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={requestPermission}>
          <Text style={styles.primaryBtnText}>Izinkan Kamera</Text>
        </Pressable>
        <Pressable
          style={styles.secondaryBtn}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        >
          <Text style={styles.secondaryBtnText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  const handleTakePicture = async () => {
    if (!cameraRef.current || isCapturing) return;
    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.7,
      });
      if (photo?.uri) {
        setPhotoUri(photo.uri);
      } else {
        showSnackbar({
          message: "Foto tidak berhasil diambil. Silakan coba lagi.",
          type: "error",
        });
      }
    } catch (err: any) {
      showSnackbar({
        message: err?.message || "Tidak dapat mengambil foto saat ini.",
        type: "error",
      });
    } finally {
      setIsCapturing(false);
    }
  };

  const handleSavePhoto = () => {
    if (!photoUri) return;
    setCapturedReceiptUri(photoUri);
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/finance" as any);
    }
  };

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/finance" as any);
    }
  };

  if (photoUri) {
    return (
      <View style={styles.cameraContainer}>
        <Image
          source={{ uri: photoUri }}
          style={styles.previewImage}
          contentFit="contain"
        />

        <View
          style={[
            styles.topOverlay,
            { paddingTop: Math.max(insets.top, 16) + 8 },
          ]}
        >
          <Text style={styles.overlayTitle}>Pratinjau Bukti Foto</Text>
          <Text style={styles.overlaySubtitle}>
            Pastikan foto jelas sebelum disimpan ke transaksi
          </Text>
        </View>

        <View
          style={[
            styles.previewControls,
            { paddingBottom: Math.max(insets.bottom, 20) + 12 },
          ]}
        >
          <TouchableOpacity
            style={styles.retakeBtn}
            onPress={() => setPhotoUri(null)}
          >
            <Ionicons name="refresh-outline" size={20} color="#FFFFFF" />
            <Text style={styles.controlText}>Foto Ulang</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.saveBtn} onPress={handleSavePhoto}>
            <Ionicons name="checkmark-circle" size={22} color="#FFFFFF" />
            <Text style={styles.controlText}>Simpan Foto</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.cameraContainer}>
      <CameraView ref={cameraRef} style={styles.camera} facing={facing} />

      <View
        style={[
          styles.topOverlay,
          { paddingTop: Math.max(insets.top, 16) + 8 },
        ]}
      >
        <View style={styles.topBarRow}>
          <TouchableOpacity style={styles.iconCircleBtn} onPress={handleClose}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.overlayTitle}>Kamera Bukti Transaksi</Text>
          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={() =>
              setFacing((prev) => (prev === "back" ? "front" : "back"))
            }
          >
            <Ionicons name="camera-reverse-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <Text style={styles.overlaySubtitle}>{helperHint}</Text>
      </View>

      <View
        style={[
          styles.captureControls,
          { paddingBottom: Math.max(insets.bottom, 24) + 12 },
        ]}
      >
        <TouchableOpacity
          style={[styles.shutterOuter, isCapturing && { opacity: 0.6 }]}
          onPress={handleTakePicture}
          disabled={isCapturing}
          accessibilityRole="button"
          accessibilityLabel="Ambil Foto"
        >
          <View style={styles.shutterInner}>
            {isCapturing ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : null}
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
    backgroundColor: Colors.background,
  },
  permissionIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#E0F2F1",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    textAlign: "center",
  },
  permissionDesc: {
    fontSize: 14,
    color: "#526569",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: Spacing.xl,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 13,
    paddingHorizontal: 28,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 28,
    width: "100%",
    alignItems: "center",
  },
  secondaryBtnText: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: "600",
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },
  camera: {
    flex: 1,
  },
  previewImage: {
    flex: 1,
    width: "100%",
  },
  topOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  topBarRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  overlayTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  overlaySubtitle: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 12.5,
    textAlign: "center",
    marginTop: 2,
  },
  captureControls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: Spacing.md,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  previewControls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: "rgba(0,0,0,0.55)",
    gap: 12,
  },
  retakeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  saveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#1E8449",
  },
  controlText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
