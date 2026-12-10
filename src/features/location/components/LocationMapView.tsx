import { Colors } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { Component, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, UIManager, View } from "react-native";
import { LocationMapViewProps, MapRegion } from "./LocationMapView.types";
import { MapFallbackCanvas } from "./MapFallbackCanvas";

interface MapsModule {
  default: React.ComponentType<any>;
  Marker: React.ComponentType<any>;
  Circle: React.ComponentType<any>;
}

/**
 * Memeriksa ketersediaan native view manager AIRMap (`react-native-maps`) secara aman
 * agar tidak crash di Expo Go atau environment tanpa konfigurasi Google Maps SDK.
 */
function loadSafeMapsModule(): MapsModule | null {
  try {
    const hasNativeAirMap = Boolean(
      typeof UIManager?.getViewManagerConfig === "function" &&
        UIManager.getViewManagerConfig("AIRMap"),
    );

    if (!hasNativeAirMap) {
      return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const maps = require("react-native-maps");
    if (maps && maps.default && maps.Marker && maps.Circle) {
      return maps as MapsModule;
    }
    return null;
  } catch {
    return null;
  }
}

class MapErrorBoundary extends Component<
  { children: React.ReactNode; onError: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

/**
 * Komponen Peta untuk Android / iOS (Task 02 & Task 03).
 * Menggunakan `react-native-maps` pada native/dev build dengan fallback aman
 * apabila native module tidak tersedia (misalnya Expo Go tanpa Google Maps key).
 */
export const LocationMapView: React.FC<LocationMapViewProps> = ({
  userLocation,
  geofenceTarget,
  isInsideGeofence,
  distanceMeters,
  focusTrigger,
  onCenterPress,
}) => {
  const mapRef = useRef<any>(null);
  const [mapsModule] = useState<MapsModule | null>(() => loadSafeMapsModule());
  const [nativeMapFailed, setNativeMapFailed] = useState<boolean>(false);
  const [lastCenteredAt, setLastCenteredAt] = useState<string | null>(null);

  const [cameraRegion, setCameraRegion] = useState<MapRegion>({
    latitude: userLocation?.latitude ?? geofenceTarget.latitude,
    longitude: userLocation?.longitude ?? geofenceTarget.longitude,
    latitudeDelta: 0.005,
    longitudeDelta: 0.005,
  });

  useEffect(() => {
    if (!userLocation) return;

    const nextRegion: MapRegion = {
      latitude: userLocation.latitude,
      longitude: userLocation.longitude,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    };

    setCameraRegion(nextRegion);

    if (mapsModule && !nativeMapFailed && mapRef.current?.animateToRegion) {
      mapRef.current.animateToRegion(nextRegion, 500);
    }

    if (focusTrigger > 0) {
      setLastCenteredAt(new Date().toLocaleTimeString("id-ID"));
    }
  }, [
    userLocation?.latitude,
    userLocation?.longitude,
    focusTrigger,
    mapsModule,
    nativeMapFailed,
  ]);

  const canRenderNativeMap = Boolean(mapsModule && !nativeMapFailed);

  const nativeMapContent =
    canRenderNativeMap && mapsModule ? (
      <MapErrorBoundary onError={() => setNativeMapFailed(true)}>
        <View style={styles.nativeMapWrapper}>
          <mapsModule.default
            ref={mapRef}
            style={styles.nativeMap}
            initialRegion={cameraRegion}
            showsUserLocation={true}
            showsMyLocationButton={false}
            onRegionChangeComplete={(region: MapRegion) =>
              setCameraRegion(region)
            }
          >
            {userLocation && (
              <mapsModule.Marker
                coordinate={{
                  latitude: userLocation.latitude,
                  longitude: userLocation.longitude,
                }}
                title="Lokasi Anda Saat Ini"
                description={`Akurasi: ${userLocation.accuracy !== null ? `${userLocation.accuracy.toFixed(1)} m` : "-"}`}
                pinColor={Colors.primary}
              />
            )}

            <mapsModule.Marker
              coordinate={{
                latitude: geofenceTarget.latitude,
                longitude: geofenceTarget.longitude,
              }}
              title={geofenceTarget.name}
              description={`Radius target: ${geofenceTarget.radiusMeters} m`}
              pinColor={isInsideGeofence ? "#16A34A" : "#D97706"}
            />
            <mapsModule.Circle
              center={{
                latitude: geofenceTarget.latitude,
                longitude: geofenceTarget.longitude,
              }}
              radius={geofenceTarget.radiusMeters}
              strokeWidth={2}
              strokeColor={
                isInsideGeofence
                  ? "rgba(22, 163, 74, 0.9)"
                  : "rgba(217, 119, 6, 0.9)"
              }
              fillColor={
                isInsideGeofence
                  ? "rgba(22, 163, 74, 0.18)"
                  : "rgba(217, 119, 6, 0.14)"
              }
            />
          </mapsModule.default>

          <Pressable
            style={({ pressed }) => [
              styles.floatingCenterBtn,
              !userLocation && styles.centerBtnDisabled,
              pressed && userLocation && { opacity: 0.85 },
            ]}
            onPress={onCenterPress}
            disabled={!userLocation}
            accessibilityRole="button"
            accessibilityLabel="Pusatkan Peta ke Lokasi Saya"
          >
            <Ionicons name="locate" size={18} color={Colors.white} />
          </Pressable>
        </View>
      </MapErrorBoundary>
    ) : undefined;

  return (
    <MapFallbackCanvas
      modeLabel={
        canRenderNativeMap
          ? "Maps Native SDK Aktif"
          : "Mode Peta Fallback (Expo Go / Simulasi)"
      }
      modeIcon={canRenderNativeMap ? "map-outline" : "compass-outline"}
      externalLinkLabel="Buka Peta"
      userLocation={userLocation}
      geofenceTarget={geofenceTarget}
      isInsideGeofence={isInsideGeofence}
      distanceMeters={distanceMeters}
      cameraRegion={cameraRegion}
      lastCenteredAt={lastCenteredAt}
      onCenterPress={onCenterPress}
      nativeContent={nativeMapContent}
    />
  );
};

const styles = StyleSheet.create({
  nativeMapWrapper: {
    height: 240,
    position: "relative",
  },
  nativeMap: {
    width: "100%",
    height: "100%",
  },
  floatingCenterBtn: {
    position: "absolute",
    right: 12,
    bottom: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
  },
  centerBtnDisabled: {
    backgroundColor: "#94A3B8",
  },
});
