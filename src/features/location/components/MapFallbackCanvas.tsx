import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import {
  formatDistanceMeters,
  GeofenceTarget,
  LocationCoordinates,
} from "../utils/locationUtils";
import { MapRegion } from "./LocationMapView.types";

interface MapFallbackCanvasProps {
  modeLabel: string;
  modeIcon: "globe-outline" | "compass-outline" | "map-outline";
  externalLinkLabel: string;
  userLocation: LocationCoordinates | null;
  geofenceTarget: GeofenceTarget;
  isInsideGeofence: boolean;
  distanceMeters: number | null;
  cameraRegion: MapRegion;
  lastCenteredAt: string | null;
  onCenterPress: () => void;
  nativeContent?: React.ReactNode;
  noticeBanner?: React.ReactNode;
}

/**
 * Shared container, fallback visual radar/pin canvas, dan kontrol kamera/pusatkan
 * untuk LocationMapView di Web maupun Native fallback (Expo Go).
 */
export const MapFallbackCanvas: React.FC<MapFallbackCanvasProps> = ({
  modeLabel,
  modeIcon,
  externalLinkLabel,
  userLocation,
  geofenceTarget,
  isInsideGeofence,
  distanceMeters,
  cameraRegion,
  lastCenteredAt,
  onCenterPress,
  nativeContent,
  noticeBanner,
}) => {
  const handleOpenExternalMap = () => {
    const lat = userLocation?.latitude ?? geofenceTarget.latitude;
    const lon = userLocation?.longitude ?? geofenceTarget.longitude;
    const url = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`;
    Linking.openURL(url).catch(() => {});
  };

  // Hitung offset relatif marker pengguna terhadap target geofence
  const getRelativeOffset = () => {
    if (!userLocation) return { dx: 0, dy: 0 };
    const maxScaleDeg = 0.004;
    const rawDx =
      ((userLocation.longitude - geofenceTarget.longitude) / maxScaleDeg) * 52;
    const rawDy =
      (-(userLocation.latitude - geofenceTarget.latitude) / maxScaleDeg) * 52;
    const clamp = (val: number) => Math.max(-56, Math.min(56, val));
    return { dx: clamp(rawDx), dy: clamp(rawDy) };
  };

  const { dx, dy } = getRelativeOffset();

  return (
    <View style={styles.container}>
      {/* Header Status Mode Peta */}
      <View style={styles.headerBar}>
        <View style={styles.modeBadge}>
          <Ionicons name={modeIcon} size={14} color={Colors.primary} />
          <Text style={styles.modeBadgeText}>{modeLabel}</Text>
        </View>
        <Pressable
          onPress={handleOpenExternalMap}
          style={({ pressed }) => [
            styles.externalLinkBtn,
            pressed && { opacity: 0.7 },
          ]}
        >
          <Ionicons name="open-outline" size={13} color={Colors.primary} />
          <Text style={styles.externalLinkText}>{externalLinkLabel}</Text>
        </Pressable>
      </View>

      {/* Optional Notice Banner (misal saat offline / tile gagal dimuat) */}
      {noticeBanner}

      {/* Canvas Peta Native (jika tersedia) atau Fallback Visual */}
      {nativeContent ? (
        nativeContent
      ) : (
        <View style={styles.mapCanvas}>
          <View style={styles.gridHorizontal} />
          <View style={styles.gridVertical} />

          {/* Lingkaran Radius Geofence Target */}
          <View
            style={[
              styles.geofenceCircle,
              {
                borderColor: isInsideGeofence ? "#16A34A" : "#D97706",
                backgroundColor: isInsideGeofence
                  ? "rgba(22, 163, 74, 0.14)"
                  : "rgba(217, 119, 6, 0.10)",
              },
            ]}
          >
            <View style={styles.targetPinWrapper}>
              <MaterialCommunityIcons
                name="target"
                size={22}
                color={isInsideGeofence ? "#15803D" : "#B45309"}
              />
              <Text style={styles.targetPinLabel} numberOfLines={1}>
                {geofenceTarget.name}
              </Text>
            </View>
          </View>

          {/* Marker Lokasi Pengguna */}
          {userLocation ? (
            <View
              style={[
                styles.userMarkerWrapper,
                {
                  transform: [{ translateX: dx }, { translateY: dy }],
                },
              ]}
            >
              <View style={styles.userPulseRing} />
              <View style={styles.userMarkerDot}>
                <Ionicons name="navigate" size={13} color={Colors.white} />
              </View>
              <View style={styles.userMarkerTag}>
                <Text style={styles.userMarkerTagText}>Lokasi Anda</Text>
              </View>
            </View>
          ) : (
            <View style={styles.noLocationOverlay}>
              <Ionicons name="location-outline" size={24} color="#64748B" />
              <Text style={styles.noLocationText}>
                Tekan "Ambil Lokasi" untuk menampilkan marker pada peta
              </Text>
            </View>
          )}

          {/* Badge Jarak & Radius di sudut peta */}
          <View style={styles.mapOverlayBadges}>
            <View style={styles.overlayPill}>
              <Text style={styles.overlayPillText}>
                Radius Target: {geofenceTarget.radiusMeters} m
              </Text>
            </View>
            {distanceMeters !== null && (
              <View
                style={[
                  styles.overlayPill,
                  {
                    backgroundColor: isInsideGeofence ? "#DCFCE7" : "#FEF3C7",
                    borderColor: isInsideGeofence ? "#86EFAC" : "#FDE68A",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.overlayPillText,
                    { color: isInsideGeofence ? "#166534" : "#92400E" },
                  ]}
                >
                  Jarak: {formatDistanceMeters(distanceMeters)}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Footer Info Kamera & Tombol Pusatkan */}
      <View style={styles.footerRow}>
        <View style={styles.regionInfo}>
          <Text style={styles.regionLabel}>Posisi Kamera (Region):</Text>
          <Text style={styles.regionValue}>
            {cameraRegion.latitude.toFixed(5)},{" "}
            {cameraRegion.longitude.toFixed(5)} (Δ{" "}
            {cameraRegion.latitudeDelta.toFixed(3)})
          </Text>
          {lastCenteredAt && (
            <Text style={styles.centeredFeedback}>
              Kamera dipusatkan pukul {lastCenteredAt}
            </Text>
          )}
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.centerBtn,
            !userLocation && styles.centerBtnDisabled,
            pressed && userLocation && { opacity: 0.8 },
          ]}
          onPress={onCenterPress}
          disabled={!userLocation}
          accessibilityRole="button"
          accessibilityLabel="Pusatkan Peta ke Lokasi Pengguna"
        >
          <Ionicons name="locate" size={16} color={Colors.white} />
          <Text style={styles.centerBtnText}>Pusatkan</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    backgroundColor: Colors.white,
    overflow: "hidden",
  },
  headerBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: "#F1F5F9",
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  modeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
    marginRight: 8,
  },
  modeBadgeText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  externalLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  externalLinkText: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.primary,
  },
  mapCanvas: {
    height: 220,
    backgroundColor: "#E8F0EE",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    overflow: "hidden",
  },
  gridHorizontal: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(44, 110, 106, 0.15)",
  },
  gridVertical: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: "rgba(44, 110, 106, 0.15)",
  },
  geofenceCircle: {
    width: 124,
    height: 124,
    borderRadius: 62,
    borderWidth: 2,
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
  },
  targetPinWrapper: {
    alignItems: "center",
  },
  targetPinLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#334155",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 2,
    maxWidth: 130,
  },
  userMarkerWrapper: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  userPulseRing: {
    position: "absolute",
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(44, 110, 106, 0.25)",
  },
  userMarkerDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.white,
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
  },
  userMarkerTag: {
    marginTop: 3,
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  userMarkerTagText: {
    color: Colors.white,
    fontSize: 10,
    fontWeight: "700",
  },
  noLocationOverlay: {
    position: "absolute",
    bottom: 32,
    left: 20,
    right: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  noLocationText: {
    flex: 1,
    fontSize: 11.5,
    color: "#475569",
    fontWeight: "500",
  },
  mapOverlayBadges: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  overlayPill: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: BorderRadius.round,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  overlayPillText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: Spacing.md,
    gap: Spacing.sm,
    backgroundColor: Colors.white,
  },
  regionInfo: {
    flex: 1,
  },
  regionLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  regionValue: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginTop: 2,
  },
  centeredFeedback: {
    fontSize: 10.5,
    color: Colors.primary,
    fontWeight: "600",
    marginTop: 2,
  },
  centerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: BorderRadius.md,
  },
  centerBtnDisabled: {
    backgroundColor: "#94A3B8",
  },
  centerBtnText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: "700",
  },
});
