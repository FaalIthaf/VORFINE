import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { formatDistanceMeters } from "../utils/locationUtils";
import { LocationMapViewProps, MapRegion } from "./LocationMapView.types";
import { MapFallbackCanvas } from "./MapFallbackCanvas";

const MAP_CHANNEL = "VORFINE_LEAFLET_MAP";

interface LeafletHtmlConfig {
  lat: number;
  lon: number;
  zoom: number;
  targetLat: number;
  targetLon: number;
  targetName: string;
  radiusMeters: number;
  isInsideGeofence: boolean;
  hasUserLocation: boolean;
  accuracy: number | null;
}

function buildLeafletSrcDoc(initial: LeafletHtmlConfig): string {
  const initialJson = JSON.stringify(initial).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #E8F0EE;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      overflow: hidden;
    }
    .vorfine-user-marker {
      display: flex;
      flex-direction: column;
      align-items: center;
      pointer-events: auto;
    }
    .vorfine-user-dot-wrap {
      position: relative;
      width: 24px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vorfine-user-pulse {
      position: absolute;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: rgba(44, 110, 106, 0.28);
      animation: vorfinePulse 2s ease-out infinite;
    }
    .vorfine-user-dot {
      position: relative;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #2C6E6A;
      border: 3px solid #FFFFFF;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
    }
    .vorfine-user-label {
      margin-top: 4px;
      padding: 2px 7px;
      border-radius: 6px;
      background: #1F4E4B;
      color: #FFFFFF;
      font-size: 10.5px;
      font-weight: 700;
      white-space: nowrap;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
    }
    .vorfine-target-label {
      background: rgba(255, 255, 255, 0.94);
      border: 1px solid #CBD5E1;
      border-radius: 6px;
      color: #1E293B;
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 6px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
    }
    @keyframes vorfinePulse {
      0% { transform: scale(0.75); opacity: 0.9; }
      70% { transform: scale(1.35); opacity: 0.15; }
      100% { transform: scale(1.45); opacity: 0; }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    (function () {
      var CHANNEL = "${MAP_CHANNEL}";
      var INITIAL = ${initialJson};
      var map = null;
      var userMarker = null;
      var targetMarker = null;
      var geofenceCircle = null;
      var lastUserLat = INITIAL.hasUserLocation ? INITIAL.lat : null;
      var lastUserLon = INITIAL.hasUserLocation ? INITIAL.lon : null;
      var lastFocusTrigger = 0;
      var loadedTileCount = 0;
      var errorTileCount = 0;

      function postToParent(type, extra) {
        try {
          window.parent.postMessage(
            Object.assign({ channel: CHANNEL, type: type }, extra || {}),
            "*"
          );
        } catch (e) {}
      }

      function escapeHtml(str) {
        return String(str || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      function createUserIcon() {
        return L.divIcon({
          className: "",
          html:
            '<div class="vorfine-user-marker">' +
              '<div class="vorfine-user-dot-wrap">' +
                '<div class="vorfine-user-pulse"></div>' +
                '<div class="vorfine-user-dot"></div>' +
              "</div>" +
              '<div class="vorfine-user-label">Lokasi Anda</div>' +
            "</div>",
          iconSize: [96, 46],
          iconAnchor: [48, 12],
          popupAnchor: [0, -14],
        });
      }

      function applyState(state) {
        if (!map || typeof L === "undefined" || !state) return;

        var target = state.geofenceTarget;
        var inside = Boolean(state.isInsideGeofence);
        var userLoc = state.userLocation;
        var focusTrigger = Number(state.focusTrigger || 0);

        var circleColor = inside ? "#16A34A" : "#D97706";
        var fillColor = inside ? "#16A34A" : "#D97706";

        if (target) {
          var targetLatLng = [target.latitude, target.longitude];
          var safeTargetName = escapeHtml(target.name);
          var targetPopup =
            "<strong>" +
            safeTargetName +
            "</strong><br/>Radius target: " +
            Number(target.radiusMeters || 200) +
            " m";

          if (!geofenceCircle) {
            geofenceCircle = L.circle(targetLatLng, {
              radius: target.radiusMeters,
              color: circleColor,
              weight: 2,
              fillColor: fillColor,
              fillOpacity: 0.16,
            }).addTo(map);
          } else {
            geofenceCircle.setLatLng(targetLatLng);
            geofenceCircle.setRadius(target.radiusMeters);
            geofenceCircle.setStyle({ color: circleColor, fillColor: fillColor });
          }

          if (!targetMarker) {
            targetMarker = L.circleMarker(targetLatLng, {
              radius: 7,
              color: "#FFFFFF",
              weight: 2,
              fillColor: circleColor,
              fillOpacity: 1,
            })
              .addTo(map)
              .bindPopup(targetPopup)
              .bindTooltip(safeTargetName, {
                permanent: false,
                direction: "top",
                className: "vorfine-target-label",
              });
          } else {
            targetMarker.setLatLng(targetLatLng);
            targetMarker.setStyle({ fillColor: circleColor });
            targetMarker.setPopupContent(targetPopup);
            targetMarker.setTooltipContent(safeTargetName);
          }
        }

        if (userLoc && typeof userLoc.latitude === "number" && typeof userLoc.longitude === "number") {
          var userLatLng = [userLoc.latitude, userLoc.longitude];
          var accText =
            typeof userLoc.accuracy === "number"
              ? userLoc.accuracy.toFixed(1) + " m"
              : "-";
          var userPopup =
            "<strong>Lokasi Anda</strong><br/>" +
            userLoc.latitude.toFixed(6) +
            ", " +
            userLoc.longitude.toFixed(6) +
            "<br/>Akurasi: " +
            accText;

          if (!userMarker) {
            userMarker = L.marker(userLatLng, { icon: createUserIcon(), zIndexOffset: 500 })
              .addTo(map)
              .bindPopup(userPopup);
          } else {
            userMarker.setLatLng(userLatLng);
            userMarker.setPopupContent(userPopup);
          }

          var coordsChanged =
            lastUserLat === null ||
            lastUserLon === null ||
            Math.abs(lastUserLat - userLoc.latitude) > 1e-7 ||
            Math.abs(lastUserLon - userLoc.longitude) > 1e-7;
          var focusChanged = focusTrigger > lastFocusTrigger;

          if (coordsChanged || focusChanged) {
            var nextZoom = focusChanged ? 16 : Math.max(map.getZoom(), 16);
            map.flyTo(userLatLng, nextZoom, { animate: true, duration: 0.55 });
          }

          lastUserLat = userLoc.latitude;
          lastUserLon = userLoc.longitude;
          lastFocusTrigger = focusTrigger;
        } else {
          if (userMarker) {
            map.removeLayer(userMarker);
            userMarker = null;
          }
          lastUserLat = null;
          lastUserLon = null;
          if (target) {
            map.panTo([target.latitude, target.longitude]);
          }
        }
      }

      function initLeafletMap() {
        if (typeof L === "undefined") {
          postToParent("MAP_ERROR", {
            reason: "Library Leaflet gagal dimuat dari CDN. Periksa koneksi internet Anda.",
          });
          return;
        }

        map = L.map("map", {
          zoomControl: true,
          attributionControl: true,
        }).setView([INITIAL.lat, INITIAL.lon], INITIAL.zoom);

        var tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap contributors",
        });

        tiles.on("tileload", function () {
          loadedTileCount += 1;
          errorTileCount = 0;
          postToParent("TILE_OK");
        });

        tiles.on("tileerror", function () {
          errorTileCount += 1;
          if (errorTileCount >= 3 && loadedTileCount === 0) {
            postToParent("TILE_ERROR", {
              reason:
                "Tile peta OpenStreetMap gagal dimuat. Pastikan koneksi internet aktif dan tidak diblokir.",
            });
          }
        });

        tiles.addTo(map);

        map.on("moveend", function () {
          var center = map.getCenter();
          var bounds = map.getBounds();
          postToParent("REGION_CHANGE", {
            region: {
              latitude: center.lat,
              longitude: center.lng,
              latitudeDelta: Math.abs(bounds.getNorth() - bounds.getSouth()),
              longitudeDelta: Math.abs(bounds.getEast() - bounds.getWest()),
            },
          });
        });

        applyState({
          userLocation: INITIAL.hasUserLocation
            ? {
                latitude: INITIAL.lat,
                longitude: INITIAL.lon,
                accuracy: INITIAL.accuracy,
              }
            : null,
          geofenceTarget: {
            latitude: INITIAL.targetLat,
            longitude: INITIAL.targetLon,
            name: INITIAL.targetName,
            radiusMeters: INITIAL.radiusMeters,
          },
          isInsideGeofence: INITIAL.isInsideGeofence,
          focusTrigger: 0,
        });

        postToParent("LEAFLET_READY");
      }

      window.addEventListener("message", function (event) {
        var data = event && event.data;
        if (!data || data.channel !== CHANNEL) return;
        if (data.type === "UPDATE_MAP") {
          applyState(data.payload);
        }
      });

      function loadStylesheet(href, fallbackHref) {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        if (fallbackHref) {
          link.onerror = function () {
            loadStylesheet(fallbackHref, null);
          };
        }
        document.head.appendChild(link);
      }

      function loadScript(src, fallbackSrc) {
        var script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.onload = function () {
          initLeafletMap();
        };
        script.onerror = function () {
          if (fallbackSrc) {
            loadScript(fallbackSrc, null);
          } else {
            postToParent("MAP_ERROR", {
              reason: "Gagal memuat library peta Leaflet (periksa koneksi internet).",
            });
          }
        };
        document.body.appendChild(script);
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        postToParent("TILE_ERROR", {
          reason: "Perangkat sedang offline. Tile peta OpenStreetMap tidak dapat dimuat.",
        });
        return;
      }

      loadStylesheet(
        "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
        "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css"
      );
      loadScript(
        "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
        "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"
      );
    })();
  </script>
</body>
</html>`;
}

/**
 * Komponen Peta untuk platform Web (Task 02 & Task 03).
 * Menggunakan Leaflet + tile OpenStreetMap di dalam iframe `srcDoc` yang aman terhadap
 * Expo static SSR dan CSS bundler, dengan sinkronisasi kamera halus & fallback offline.
 */
export const LocationMapView: React.FC<LocationMapViewProps> = ({
  userLocation,
  geofenceTarget,
  isInsideGeofence,
  distanceMeters,
  focusTrigger,
  onCenterPress,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [isClient, setIsClient] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [isMapReady, setIsMapReady] = useState<boolean>(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState<number>(0);

  const [cameraRegion, setCameraRegion] = useState<MapRegion>({
    latitude: userLocation?.latitude ?? geofenceTarget.latitude,
    longitude: userLocation?.longitude ?? geofenceTarget.longitude,
    latitudeDelta: 0.005,
    longitudeDelta: 0.005,
  });

  const [lastCenteredAt, setLastCenteredAt] = useState<string | null>(null);

  // Snapshot nilai awal untuk membangun srcDoc sekali (update berikutnya via postMessage agar tidak berkedip)
  const latestConfigRef = useRef<LeafletHtmlConfig>({
    lat: userLocation?.latitude ?? geofenceTarget.latitude,
    lon: userLocation?.longitude ?? geofenceTarget.longitude,
    zoom: userLocation ? 16 : 15,
    targetLat: geofenceTarget.latitude,
    targetLon: geofenceTarget.longitude,
    targetName: geofenceTarget.name,
    radiusMeters: geofenceTarget.radiusMeters,
    isInsideGeofence,
    hasUserLocation: Boolean(userLocation),
    accuracy: userLocation?.accuracy ?? null,
  });

  latestConfigRef.current = {
    lat: userLocation?.latitude ?? geofenceTarget.latitude,
    lon: userLocation?.longitude ?? geofenceTarget.longitude,
    zoom: userLocation ? 16 : 15,
    targetLat: geofenceTarget.latitude,
    targetLon: geofenceTarget.longitude,
    targetName: geofenceTarget.name,
    radiusMeters: geofenceTarget.radiusMeters,
    isInsideGeofence,
    hasUserLocation: Boolean(userLocation),
    accuracy: userLocation?.accuracy ?? null,
  };

  const leafletSrcDoc = useMemo(() => {
    void reloadKey;
    return buildLeafletSrcDoc(latestConfigRef.current);
  }, [reloadKey]);

  const handleRetryMap = useCallback(() => {
    setMapError(null);
    setIsMapReady(false);
    setIsOffline(typeof navigator !== "undefined" ? !navigator.onLine : false);
    setReloadKey((prev) => prev + 1);
  }, []);

  // Tandai client mount & pantau status online/offline browser
  useEffect(() => {
    setIsClient(true);

    if (typeof window === "undefined") return;

    const syncOnlineStatus = () => {
      const offline =
        typeof navigator !== "undefined" ? !navigator.onLine : false;
      setIsOffline(offline);
      if (offline) {
        setMapError(
          "Perangkat sedang offline. Tile peta OpenStreetMap tidak dapat dimuat.",
        );
      } else {
        setMapError(null);
        setIsMapReady(false);
        setReloadKey((prev) => prev + 1);
      }
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOffline(true);
      setMapError(
        "Perangkat sedang offline. Tile peta OpenStreetMap tidak dapat dimuat.",
      );
    }

    window.addEventListener("online", syncOnlineStatus);
    window.addEventListener("offline", syncOnlineStatus);
    return () => {
      window.removeEventListener("online", syncOnlineStatus);
      window.removeEventListener("offline", syncOnlineStatus);
    };
  }, []);

  // Dengarkan event dari iframe Leaflet (siap, error tile, perpindahan kamera)
  useEffect(() => {
    if (!isClient || typeof window === "undefined") return;

    const handleMessage = (event: MessageEvent) => {
      const data = event?.data;
      if (!data || data.channel !== MAP_CHANNEL) return;
      if (
        iframeRef.current?.contentWindow &&
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }

      if (data.type === "LEAFLET_READY") {
        setIsMapReady(true);
        setMapError(null);
      } else if (data.type === "TILE_OK") {
        setMapError(null);
      } else if (data.type === "TILE_ERROR" || data.type === "MAP_ERROR") {
        setMapError(
          data.reason ||
            "Peta OpenStreetMap gagal dimuat. Periksa koneksi internet Anda.",
        );
      } else if (data.type === "REGION_CHANGE" && data.region) {
        setCameraRegion(data.region);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [isClient]);

  // Timeout pengaman jika CDN Leaflet tidak merespons
  useEffect(() => {
    if (!isClient || isOffline || mapError || isMapReady) return;

    const timer = setTimeout(() => {
      setMapError(
        "Layanan peta OpenStreetMap terlalu lama merespons. Menampilkan tampilan fallback.",
      );
    }, 10000);

    return () => clearTimeout(timer);
  }, [isClient, isOffline, mapError, isMapReady, reloadKey]);

  // Sinkronkan region state & waktu pemusatan saat koordinat/tombol Pusatkan berubah
  useEffect(() => {
    if (!userLocation) return;
    setCameraRegion((prev) => ({
      ...prev,
      latitude: userLocation.latitude,
      longitude: userLocation.longitude,
    }));
    if (focusTrigger > 0) {
      setLastCenteredAt(new Date().toLocaleTimeString("id-ID"));
    }
  }, [userLocation?.latitude, userLocation?.longitude, focusTrigger]);

  // Kirim pembaruan posisi, geofence, & trigger kamera ke iframe Leaflet
  useEffect(() => {
    if (!isClient || !isMapReady || isOffline || mapError) return;
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;

    targetWindow.postMessage(
      {
        channel: MAP_CHANNEL,
        type: "UPDATE_MAP",
        payload: {
          userLocation,
          geofenceTarget,
          isInsideGeofence,
          focusTrigger,
        },
      },
      "*",
    );
  }, [
    isClient,
    isMapReady,
    isOffline,
    mapError,
    userLocation,
    geofenceTarget,
    isInsideGeofence,
    focusTrigger,
  ]);

  const showFallback = !isClient || isOffline || Boolean(mapError);

  const fallbackNoticeBanner =
    isClient && (isOffline || Boolean(mapError)) ? (
      <View style={styles.errorBanner}>
        <Ionicons name="cloud-offline-outline" size={16} color="#92400E" />
        <Text style={styles.errorBannerText}>
          {mapError ||
            "Perangkat sedang offline. Menampilkan tampilan peta fallback."}
        </Text>
        <Pressable
          onPress={handleRetryMap}
          style={({ pressed }) => [
            styles.retryBtn,
            pressed && { opacity: 0.75 },
          ]}
        >
          <Text style={styles.retryBtnText}>Muat Ulang</Text>
        </Pressable>
      </View>
    ) : undefined;

  const leafletMapContent = !showFallback ? (
    <View style={styles.webMapWrapper}>
      <iframe
        key={reloadKey}
        ref={iframeRef}
        title="Peta Interaktif OpenStreetMap VORFÍNE"
        srcDoc={leafletSrcDoc}
        style={iframeElementStyle}
      />

      {!isMapReady && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.loadingText}>Memuat peta OpenStreetMap...</Text>
        </View>
      )}

      {/* Badge Radius & Jarak di sudut kanan atas (tidak menghalangi interaksi peta) */}
      <View style={styles.overlayBadgeRow} pointerEvents="none">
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

      {/* Tombol Mengambang Pusatkan Kamera (konsisten dengan mode native) */}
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
  ) : undefined;

  return (
    <MapFallbackCanvas
      modeLabel={
        showFallback
          ? "Mode Peta Fallback (Offline / Tile Gagal Dimuat)"
          : "Peta Interaktif Web (Leaflet • OpenStreetMap)"
      }
      modeIcon={showFallback ? "compass-outline" : "globe-outline"}
      externalLinkLabel="Buka OSM"
      userLocation={userLocation}
      geofenceTarget={geofenceTarget}
      isInsideGeofence={isInsideGeofence}
      distanceMeters={distanceMeters}
      cameraRegion={cameraRegion}
      lastCenteredAt={lastCenteredAt}
      onCenterPress={onCenterPress}
      noticeBanner={fallbackNoticeBanner}
      nativeContent={leafletMapContent}
    />
  );
};

const iframeElementStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  border: "none",
  display: "block",
};

const styles = StyleSheet.create({
  webMapWrapper: {
    height: 280,
    width: "100%",
    position: "relative",
    backgroundColor: "#E8F0EE",
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(232, 240, 238, 0.86)",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.primaryDark,
  },
  overlayBadgeRow: {
    position: "absolute",
    top: 10,
    right: 10,
    left: 52,
    flexDirection: "row",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 6,
  },
  overlayPill: {
    backgroundColor: "rgba(255, 255, 255, 0.94)",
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
  floatingCenterBtn: {
    position: "absolute",
    right: 12,
    bottom: 24,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 4,
  },
  centerBtnDisabled: {
    backgroundColor: "#94A3B8",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF3C7",
    borderBottomWidth: 1,
    borderBottomColor: "#FDE68A",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 11.5,
    color: "#92400E",
    fontWeight: "600",
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F59E0B",
  },
  retryBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#92400E",
  },
});
