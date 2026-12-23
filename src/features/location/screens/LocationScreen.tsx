import { BrandLogo } from "@/components/BrandLogo";
import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { useApp } from "@/context/AppContext";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  ToastAndroid,
  Vibration,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocationMapView } from "../components/LocationMapView";
import {
  calculateHaversineDistanceMeters,
  DEFAULT_GEOFENCE_TARGET,
  formatDistanceMeters,
  formatNominatimAddress,
  GeofenceTarget,
  LocationCoordinates,
  NominatimReverseResponse,
  tryFormatGeocodedAddress,
} from "../utils/locationUtils";

type PermissionUIStatus = "undetermined" | "granted" | "denied";

export const LocationScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addNotification } = useApp();

  // ─────────────────────────────────────────────────────────────
  // Task 01: State Izin & Koordinat GPS
  // ─────────────────────────────────────────────────────────────
  const [permissionStatus, setPermissionStatus] =
    useState<PermissionUIStatus>("undetermined");
  const [canAskAgain, setCanAskAgain] = useState<boolean>(true);
  const [userLocation, setUserLocation] = useState<LocationCoordinates | null>(
    null,
  );
  const [isLoadingLocation, setIsLoadingLocation] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Optimasi Baterai: gunakan Balanced accuracy & watch interval terukur
  const [useHighAccuracy, setUseHighAccuracy] = useState<boolean>(false);
  const [isWatchingLocation, setIsWatchingLocation] = useState<boolean>(false);
  const [isAppActive, setIsAppActive] = useState<boolean>(
    AppState.currentState === "active",
  );

  // ─────────────────────────────────────────────────────────────
  // Task 02: Trigger pemusatan kamera peta
  // ─────────────────────────────────────────────────────────────
  const [focusTrigger, setFocusTrigger] = useState<number>(0);

  // ─────────────────────────────────────────────────────────────
  // Task 03: State Reverse Geocoding & Geofencing
  // ─────────────────────────────────────────────────────────────
  const [addressText, setAddressText] = useState<string>(
    "Belum ada alamat. Ambil lokasi terlebih dahulu.",
  );
  const [addressError, setAddressError] = useState<string | null>(null);
  const [addressUpdatedAt, setAddressUpdatedAt] = useState<number | null>(null);
  const [addressSourceLabel, setAddressSourceLabel] = useState<string | null>(
    null,
  );
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);
  const [geofenceTarget, setGeofenceTarget] = useState<GeofenceTarget>(
    DEFAULT_GEOFENCE_TARGET,
  );
  const [targetSyncCount, setTargetSyncCount] = useState<number>(0);
  const [lastEnterEventTime, setLastEnterEventTime] = useState<string | null>(
    null,
  );
  const [enterEventBanner, setEnterEventBanner] = useState<string | null>(null);

  const wasInsideGeofenceRef = useRef<boolean>(false);
  const lastGeocodedCoordsRef = useRef<{ lat: number; lon: number } | null>(
    null,
  );
  const geocodeRequestIdRef = useRef<number>(0);

  // Helper feedback lintas platform
  const showFeedback = useCallback((title: string, message: string) => {
    if (Platform.OS === "android") {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    }
    Alert.alert(title, message);
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Task 03a: Reverse Geocoding (Koordinat -> Alamat Terbaca)
  // ─────────────────────────────────────────────────────────────
  const resolveAddress = useCallback(
    async (latitude: number, longitude: number, force = false) => {
      // Hindari request berulang untuk titik yang hampir sama (< 15 meter) jika alamat sudah valid
      if (!force && lastGeocodedCoordsRef.current) {
        const moved = calculateHaversineDistanceMeters(
          lastGeocodedCoordsRef.current.lat,
          lastGeocodedCoordsRef.current.lon,
          latitude,
          longitude,
        );
        if (moved < 15) {
          setAddressUpdatedAt(Date.now());
          return;
        }
      }

      const requestId = ++geocodeRequestIdRef.current;
      setIsGeocoding(true);
      setAddressError(null);

      let nativeErrorReason: string | null = null;
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      try {
        // 1. Jalankan reverseGeocodeAsync bawaan Expo Location terlebih dahulu
        try {
          const results = await Location.reverseGeocodeAsync({
            latitude,
            longitude,
          });

          if (requestId !== geocodeRequestIdRef.current) return;

          if (results && results.length > 0) {
            const readable = tryFormatGeocodedAddress(results[0]);
            if (readable) {
              setAddressText(readable);
              setAddressError(null);
              setAddressSourceLabel("Layanan Lokasi Perangkat");
              setAddressUpdatedAt(Date.now());
              lastGeocodedCoordsRef.current = { lat: latitude, lon: longitude };
              return;
            }
          }
        } catch (nativeErr: any) {
          nativeErrorReason = nativeErr?.message || null;
        }

        // 2. Fallback ke OpenStreetMap Nominatim jika hasil kosong ([]) atau tidak didukung (Web / gagal)
        const controller =
          typeof AbortController !== "undefined" ? new AbortController() : null;
        if (geocodeAbortRef.current) {
          geocodeAbortRef.current.abort();
        }
        geocodeAbortRef.current = controller;
        if (controller) {
          timeoutId = setTimeout(() => controller.abort(), 10000);
        }

        const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          String(latitude),
        )}&lon=${encodeURIComponent(String(longitude))}`;

        const headers: Record<string, string> = {
          Accept: "application/json",
          "Accept-Language": "id",
        };
        if (Platform.OS !== "web") {
          headers["User-Agent"] = "VORFINE-App/1.0";
        }

        const resp = await fetch(nominatimUrl, {
          method: "GET",
          headers,
          signal: controller?.signal,
        });

        if (requestId !== geocodeRequestIdRef.current) return;

        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }

        const json = (await resp.json()) as NominatimReverseResponse;

        if (requestId !== geocodeRequestIdRef.current) return;

        if (json?.error) {
          lastGeocodedCoordsRef.current = null;
          setAddressError(`Layanan alamat: ${json.error}`);
          setAddressSourceLabel(null);
          setAddressUpdatedAt(Date.now());
          setAddressText(
            `Alamat tidak ditemukan untuk koordinat (${latitude.toFixed(6)}, ${longitude.toFixed(6)}) — ${json.error}.`,
          );
          return;
        }

        const formatted = formatNominatimAddress(json);
        if (formatted) {
          setAddressText(formatted);
          setAddressError(null);
          setAddressSourceLabel("OpenStreetMap Nominatim");
          setAddressUpdatedAt(Date.now());
          lastGeocodedCoordsRef.current = { lat: latitude, lon: longitude };
          return;
        }

        lastGeocodedCoordsRef.current = null;
        setAddressError("Data alamat tidak tersedia dari penyedia peta.");
        setAddressSourceLabel(null);
        setAddressUpdatedAt(Date.now());
        setAddressText(
          `Alamat tidak ditemukan untuk koordinat (${latitude.toFixed(6)}, ${longitude.toFixed(6)}) karena detail jalan/wilayah belum tersedia.`,
        );
      } catch (err: any) {
        if (requestId !== geocodeRequestIdRef.current) return;

        lastGeocodedCoordsRef.current = null;
        const reason =
          err?.name === "AbortError"
            ? "waktu permintaan habis (timeout)"
            : err?.message || nativeErrorReason || "gagal terhubung ke jaringan";

        setAddressError(reason);
        setAddressSourceLabel(null);
        setAddressUpdatedAt(Date.now());
        setAddressText(
          `Gagal memuat alamat untuk koordinat (${latitude.toFixed(6)}, ${longitude.toFixed(6)}): ${reason}. Tekan Perbarui untuk mencoba lagi.`,
        );
      } finally {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        if (requestId === geocodeRequestIdRef.current) {
          setIsGeocoding(false);
        }
      }
    },
    [],
  );

  // ─────────────────────────────────────────────────────────────
  // Task 03b: Evaluasi Geofence (Haversine & Enter Event)
  // ─────────────────────────────────────────────────────────────
  const distanceMeters = useMemo(() => {
    if (!userLocation) return null;
    return calculateHaversineDistanceMeters(
      userLocation.latitude,
      userLocation.longitude,
      geofenceTarget.latitude,
      geofenceTarget.longitude,
    );
  }, [
    userLocation,
    geofenceTarget.latitude,
    geofenceTarget.longitude,
  ]);

  const isInsideGeofence = useMemo(() => {
    if (distanceMeters === null) return false;
    return distanceMeters <= geofenceTarget.radiusMeters;
  }, [distanceMeters, geofenceTarget.radiusMeters]);

  useEffect(() => {
    if (distanceMeters === null) return;

    const enteredNow = isInsideGeofence && !wasInsideGeofenceRef.current;
    wasInsideGeofenceRef.current = isInsideGeofence;

    if (enteredNow) {
      const timeLabel = new Date().toLocaleTimeString("id-ID");
      const msg = `Anda memasuki zona "${geofenceTarget.name}" (jarak ${formatDistanceMeters(distanceMeters)}).`;

      setLastEnterEventTime(timeLabel);
      setEnterEventBanner(msg);

      // Tambahkan notifikasi ke pusat notifikasi VORFÍNE
      addNotification({
        message: `[Geofence Enter] ${msg}`,
        category: "Lokasi",
      });

      try {
        if (Platform.OS !== "web") {
          Vibration.vibrate(250);
        }
      } catch {
        // Abaikan jika perangkat tidak mendukung getar
      }

      showFeedback("Geofence Enter Event", msg);
    } else if (!isInsideGeofence) {
      setEnterEventBanner(null);
    }
  }, [
    distanceMeters,
    isInsideGeofence,
    geofenceTarget.name,
    targetSyncCount,
    addNotification,
    showFeedback,
  ]);

  // Helper pembaruan state koordinat + reverse geocoding
  const applyLocationFix = useCallback(
    (loc: Location.LocationObject) => {
      const nextCoords: LocationCoordinates = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracy:
          typeof loc.coords.accuracy === "number" ? loc.coords.accuracy : null,
        timestamp: loc.timestamp || Date.now(),
      };
      setUserLocation(nextCoords);
      setLocationError(null);
      resolveAddress(nextCoords.latitude, nextCoords.longitude);
    },
    [resolveAddress],
  );

  // ─────────────────────────────────────────────────────────────
  // Task 01: Minta Izin & Ambil Lokasi Saat Ini (getCurrentPositionAsync)
  // ─────────────────────────────────────────────────────────────
  const requestAndFetchLocation = useCallback(async () => {
    setIsLoadingLocation(true);
    setLocationError(null);

    try {
      // 1. Cek apakah layanan GPS/Lokasi di perangkat aktif (native)
      if (Platform.OS !== "web") {
        try {
          const servicesEnabled = await Location.hasServicesEnabledAsync();
          if (!servicesEnabled) {
            setLocationError(
              "GPS atau Layanan Lokasi pada perangkat sedang nonaktif. Silakan aktifkan GPS terlebih dahulu.",
            );
            return;
          }
        } catch {
          // Lanjutkan ke pengecekan permission
        }
      }

      // 2. Minta izin Foreground Location
      const perm = await Location.requestForegroundPermissionsAsync();
      setCanAskAgain(perm.canAskAgain ?? true);

      if (perm.status !== "granted") {
        setPermissionStatus("denied");
        setLocationError(
          perm.canAskAgain === false
            ? "Izin lokasi ditolak permanen. Buka Pengaturan aplikasi untuk mengaktifkan akses lokasi."
            : "Izin akses lokasi ditolak. VORFÍNE memerlukan izin lokasi untuk menampilkan koordinat dan peta.",
        );
        return;
      }

      setPermissionStatus("granted");

      // 3. Ambil posisi saat ini dengan akurasi terukur
      const currentPos = await Location.getCurrentPositionAsync({
        accuracy: useHighAccuracy
          ? Location.Accuracy.High
          : Location.Accuracy.Balanced,
      });

      applyLocationFix(currentPos);
      setFocusTrigger((prev) => prev + 1);
    } catch (err: any) {
      const rawMsg = err?.message || "Gagal mengambil lokasi perangkat.";
      if (
        rawMsg.toLowerCase().includes("denied") ||
        rawMsg.toLowerCase().includes("permission")
      ) {
        setPermissionStatus("denied");
        setLocationError(
          "Izin lokasi ditolak oleh browser atau sistem perangkat.",
        );
      } else if (
        rawMsg.toLowerCase().includes("unavailable") ||
        rawMsg.toLowerCase().includes("disabled")
      ) {
        setLocationError(
          "Layanan GPS/lokasi tidak tersedia atau dalam keadaan mati.",
        );
      } else {
        setLocationError(`Gagal mendapatkan lokasi: ${rawMsg}`);
      }
    } finally {
      setIsLoadingLocation(false);
    }
  }, [useHighAccuracy, applyLocationFix]);

  // Pantau status foreground/background aplikasi demi efisiensi baterai
  const geocodeAbortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    return () => {
      if (geocodeAbortRef.current) {
        geocodeAbortRef.current.abort();
        geocodeAbortRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const appStateSub = AppState.addEventListener("change", (nextState) => {
      setIsAppActive(nextState === "active");
    });
    return () => {
      appStateSub.remove();
    };
  }, []);

  // Cek status izin awal saat screen dibuka
  useEffect(() => {
    let isMounted = true;
    Location.getForegroundPermissionsAsync()
      .then((perm) => {
        if (!isMounted) return;
        if (perm.status === "granted") {
          setPermissionStatus("granted");
        } else if (perm.status === "denied") {
          setPermissionStatus("denied");
          setCanAskAgain(perm.canAskAgain ?? true);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Efisiensi Baterai: Watch Position terkendali + cleanup wajib
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isWatchingLocation || !isAppActive) return;

    let isMounted = true;
    let subscription: Location.LocationSubscription | null = null;

    const startWatching = async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!isMounted) return;

        if (perm.status !== "granted") {
          setPermissionStatus("denied");
          setIsWatchingLocation(false);
          setLocationError("Izin lokasi ditolak. Pemantauan berkala dihentikan.");
          return;
        }

        setPermissionStatus("granted");
        subscription = await Location.watchPositionAsync(
          {
            accuracy: useHighAccuracy
              ? Location.Accuracy.High
              : Location.Accuracy.Balanced,
            timeInterval: 10000, // Minimal 10 detik antar pembaruan (hemat baterai)
            distanceInterval: 15, // Hanya update jika berpindah >= 15 meter
          },
          (loc) => {
            if (isMounted) {
              applyLocationFix(loc);
            }
          },
        );
      } catch (err: any) {
        if (isMounted) {
          setIsWatchingLocation(false);
          setLocationError(
            err?.message || "Gagal memulai pemantauan lokasi berkala.",
          );
        }
      }
    };

    startWatching();

    return () => {
      isMounted = false;
      if (subscription) {
        subscription.remove();
      }
    };
  }, [isWatchingLocation, isAppActive, useHighAccuracy, applyLocationFix]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/" as any);
    }
  };

  const handleSetCurrentAsTarget = useCallback(() => {
    if (!userLocation) {
      const msg =
        "Ambil lokasi Anda terlebih dahulu sebelum menjadikannya target uji geofence.";
      setLocationError(msg);
      showFeedback("Lokasi Belum Tersedia", msg);
      return;
    }
    wasInsideGeofenceRef.current = false;
    setGeofenceTarget({
      id: "custom-current",
      name: "Zona Target (Lokasi Anda)",
      description: "Target uji geofence di sekitar titik Anda saat ini",
      latitude: userLocation.latitude,
      longitude: userLocation.longitude,
      radiusMeters: 200,
    });
    setTargetSyncCount((prev) => prev + 1);
  }, [userLocation, showFeedback]);

  const handleResetTarget = useCallback(() => {
    wasInsideGeofenceRef.current = false;
    setGeofenceTarget(DEFAULT_GEOFENCE_TARGET);
    setTargetSyncCount((prev) => prev + 1);
  }, []);

  const permissionBadgeMeta =
    permissionStatus === "granted"
      ? { label: "Izin Diberikan", bg: "#DCFCE7", text: "#166534" }
      : permissionStatus === "denied"
        ? { label: "Izin Ditolak", bg: "#FEE2E2", text: "#B91C1C" }
        : { label: "Belum Diminta", bg: "#E2E8F0", text: "#475569" };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Header */}
      <View
        style={[
          styles.headerContainer,
          { paddingTop: Math.max(insets.top, 12) + 8 },
        ]}
      >
        <View style={styles.headerRow}>
          <Pressable
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressedState,
            ]}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
          >
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </Pressable>

          <View style={styles.headerTitleCenter}>
            <Text style={styles.headerMainTitle}>Layanan Lokasi & Peta</Text>
            <Text style={styles.headerSubtitle}>
              GPS, Maps & Geofencing VORFÍNE
            </Text>
          </View>

          <BrandLogo size="small" />
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner Enter Event Geofence (Task 03) */}
        {enterEventBanner && (
          <View style={styles.enterBanner}>
            <MaterialCommunityIcons
              name="map-marker-check"
              size={24}
              color="#15803D"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.enterBannerTitle}>
                Geofence Enter Event Terdeteksi!
              </Text>
              <Text style={styles.enterBannerBody}>{enterEventBanner}</Text>
              {lastEnterEventTime && (
                <Text style={styles.enterBannerTime}>
                  Tercatat pukul {lastEnterEventTime}
                </Text>
              )}
            </View>
          </View>
        )}

        {/* ─────────────────────────────────────────────────────────── */}
        {/* TASK 01: Implement GPS Location                             */}
        {/* ─────────────────────────────────────────────────────────── */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <Ionicons name="navigate-circle" size={22} color={Colors.primary} />
              <Text style={styles.cardTitle}>1. Koordinat GPS & Izin</Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: permissionBadgeMeta.bg },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: permissionBadgeMeta.text },
                ]}
              >
                {permissionBadgeMeta.label}
              </Text>
            </View>
          </View>

          {/* Error / Permission Denied Notice */}
          {locationError && (
            <View style={styles.errorBox}>
              <Ionicons name="warning-outline" size={18} color="#B91C1C" />
              <View style={{ flex: 1 }}>
                <Text style={styles.errorBoxText}>{locationError}</Text>
                {permissionStatus === "denied" &&
                  !canAskAgain &&
                  Platform.OS !== "web" && (
                    <Pressable
                      onPress={() => Linking.openSettings()}
                      style={styles.settingsLinkBtn}
                    >
                      <Text style={styles.settingsLinkText}>
                        Buka Pengaturan Perangkat
                      </Text>
                    </Pressable>
                  )}
              </View>
            </View>
          )}

          {/* Grid Koordinat: Latitude, Longitude, Accuracy */}
          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Latitude</Text>
              <Text style={styles.metricValue}>
                {userLocation ? userLocation.latitude.toFixed(6) : "-"}
              </Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Longitude</Text>
              <Text style={styles.metricValue}>
                {userLocation ? userLocation.longitude.toFixed(6) : "-"}
              </Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Akurasi</Text>
              <Text style={styles.metricValue}>
                {userLocation && userLocation.accuracy !== null
                  ? `${userLocation.accuracy.toFixed(1)} m`
                  : "-"}
              </Text>
            </View>
          </View>

          {userLocation && (
            <Text style={styles.timestampText}>
              Pembaruan terakhir:{" "}
              {new Date(userLocation.timestamp).toLocaleTimeString("id-ID")}
            </Text>
          )}

          {/* Tombol Ambil / Perbarui Lokasi */}
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              isLoadingLocation && styles.primaryBtnLoading,
              pressed && !isLoadingLocation && styles.pressedState,
            ]}
            onPress={requestAndFetchLocation}
            disabled={isLoadingLocation}
            accessibilityRole="button"
            accessibilityLabel="Ambil atau Perbarui Lokasi GPS"
          >
            {isLoadingLocation ? (
              <>
                <ActivityIndicator size="small" color={Colors.white} />
                <Text style={styles.primaryBtnText}>
                  Mengambil Koordinat GPS...
                </Text>
              </>
            ) : (
              <>
                <Ionicons name="locate-outline" size={18} color={Colors.white} />
                <Text style={styles.primaryBtnText}>
                  {userLocation ? "Perbarui Lokasi" : "Ambil Lokasi Saat Ini"}
                </Text>
              </>
            )}
          </Pressable>

          {/* Kontrol Efisiensi Baterai */}
          <View style={styles.batterySection}>
            <View style={styles.switchRow}>
              <View style={styles.switchTextCol}>
                <Text style={styles.switchLabel}>
                  Pemantauan Berkala (Hemat Baterai)
                </Text>
                <Text style={styles.switchSub}>
                  Interval 10 dtk / jarak 15 m, otomatis berhenti saat layar ditutup
                </Text>
              </View>
              <Switch
                value={isWatchingLocation}
                onValueChange={setIsWatchingLocation}
                trackColor={{ false: "#CBD5E1", true: Colors.primaryLight }}
                thumbColor={isWatchingLocation ? Colors.primary : "#F8FAFC"}
              />
            </View>

            <View style={[styles.switchRow, styles.switchDivider]}>
              <View style={styles.switchTextCol}>
                <Text style={styles.switchLabel}>Mode Akurasi Tinggi (GPS)</Text>
                <Text style={styles.switchSub}>
                  Nonaktif = Balanced (lebih hemat daya baterai)
                </Text>
              </View>
              <Switch
                value={useHighAccuracy}
                onValueChange={setUseHighAccuracy}
                trackColor={{ false: "#CBD5E1", true: Colors.primaryLight }}
                thumbColor={useHighAccuracy ? Colors.primary : "#F8FAFC"}
              />
            </View>
          </View>
        </View>

        {/* ─────────────────────────────────────────────────────────── */}
        {/* TASK 02: Display Location on Map                            */}
        {/* ─────────────────────────────────────────────────────────── */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <Ionicons name="map" size={20} color={Colors.primary} />
              <Text style={styles.cardTitle}>2. Peta & Posisi Kamera</Text>
            </View>
          </View>

          <LocationMapView
            userLocation={userLocation}
            geofenceTarget={geofenceTarget}
            isInsideGeofence={isInsideGeofence}
            distanceMeters={distanceMeters}
            focusTrigger={focusTrigger}
            onCenterPress={() => {
              if (!userLocation) {
                requestAndFetchLocation();
                return;
              }
              setFocusTrigger((prev) => prev + 1);
            }}
          />
        </View>

        {/* ─────────────────────────────────────────────────────────── */}
        {/* TASK 03a: Reverse Geocoding                                 */}
        {/* ─────────────────────────────────────────────────────────── */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <Ionicons name="location" size={20} color={Colors.primary} />
              <Text style={styles.cardTitle}>
                3A. Alamat Terdeteksi (Reverse Geocoding)
              </Text>
            </View>
            {userLocation && (
              <Pressable
                onPress={() =>
                  resolveAddress(
                    userLocation.latitude,
                    userLocation.longitude,
                    true,
                  )
                }
                disabled={isGeocoding}
                style={({ pressed }) => [
                  styles.smallOutlineBtn,
                  isGeocoding && { opacity: 0.6 },
                  pressed && !isGeocoding && styles.pressedState,
                ]}
              >
                <Ionicons name="refresh" size={14} color={Colors.primary} />
                <Text style={styles.smallOutlineBtnText}>
                  {isGeocoding ? "Memuat..." : "Perbarui"}
                </Text>
              </Pressable>
            )}
          </View>

          <View style={styles.addressBox}>
            {isGeocoding ? (
              <View style={styles.geocodingRow}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.addressLoadingText}>
                  Menerjemahkan koordinat menjadi alamat...
                </Text>
              </View>
            ) : (
              <Text
                style={[
                  styles.addressValueText,
                  Boolean(addressError) && styles.addressErrorText,
                ]}
              >
                {addressText}
              </Text>
            )}
          </View>

          {!isGeocoding && addressUpdatedAt && (
            <Text style={styles.addressMetaText}>
              Pembaruan alamat:{" "}
              {new Date(addressUpdatedAt).toLocaleTimeString("id-ID")}
              {addressSourceLabel ? ` • Sumber: ${addressSourceLabel}` : ""}
            </Text>
          )}
        </View>

        {/* ─────────────────────────────────────────────────────────── */}
        {/* TASK 03b: Geofencing & Enter Event                          */}
        {/* ─────────────────────────────────────────────────────────── */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <MaterialCommunityIcons
                name="radar"
                size={22}
                color={Colors.primary}
              />
              <Text style={styles.cardTitle}>
                3B. Geofencing & Zona Target
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: !userLocation
                    ? "#E2E8F0"
                    : isInsideGeofence
                      ? "#DCFCE7"
                      : "#FEF3C7",
                },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  {
                    color: !userLocation
                      ? "#475569"
                      : isInsideGeofence
                        ? "#166534"
                        : "#92400E",
                  },
                ]}
              >
                {!userLocation
                  ? "Menunggu GPS"
                  : isInsideGeofence
                    ? "Di Dalam Area"
                    : "Di Luar Area"}
              </Text>
            </View>
          </View>

          <View style={styles.geofenceInfoBox}>
            <Text style={styles.geofenceName}>{geofenceTarget.name}</Text>
            <Text style={styles.geofenceDesc}>{geofenceTarget.description}</Text>

            <View style={styles.geofenceStatsRow}>
              <View style={styles.geofenceStatItem}>
                <Text style={styles.geofenceStatLabel}>Pusat Target</Text>
                <Text style={styles.geofenceStatVal}>
                  {geofenceTarget.latitude.toFixed(5)},{" "}
                  {geofenceTarget.longitude.toFixed(5)}
                </Text>
              </View>
              <View style={styles.geofenceStatItem}>
                <Text style={styles.geofenceStatLabel}>Radius Zona</Text>
                <Text style={styles.geofenceStatVal}>
                  {geofenceTarget.radiusMeters} meter
                </Text>
              </View>
              <View style={styles.geofenceStatItem}>
                <Text style={styles.geofenceStatLabel}>Jarak Haversine</Text>
                <Text
                  style={[
                    styles.geofenceStatVal,
                    {
                      color: isInsideGeofence ? "#15803D" : Colors.textPrimary,
                    },
                  ]}
                >
                  {distanceMeters !== null
                    ? formatDistanceMeters(distanceMeters)
                    : "-"}
                </Text>
              </View>
            </View>

            {isInsideGeofence && lastEnterEventTime && (
              <Text style={styles.geofenceEnterNote}>
                Notifikasi masuk zona tercatat pukul {lastEnterEventTime}
              </Text>
            )}
          </View>

          {/* Aksi Uji Geofence */}
          <View style={styles.geofenceActionRow}>
            <Pressable
              style={({ pressed }) => [
                styles.secondaryBtn,
                { flex: 1 },
                pressed && styles.pressedState,
              ]}
              onPress={handleSetCurrentAsTarget}
            >
              <MaterialCommunityIcons
                name="crosshairs-gps"
                size={16}
                color={Colors.primary}
              />
              <Text style={styles.secondaryBtnText}>
                Jadikan Lokasi Saya Target
              </Text>
            </Pressable>

            {geofenceTarget.id !== DEFAULT_GEOFENCE_TARGET.id && (
              <Pressable
                style={({ pressed }) => [
                  styles.smallOutlineBtn,
                  pressed && styles.pressedState,
                ]}
                onPress={handleResetTarget}
              >
                <Text style={styles.smallOutlineBtnText}>Reset Default</Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.screenBackground,
  },
  headerContainer: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
  },
  headerTitleCenter: {
    flex: 1,
    paddingHorizontal: Spacing.sm,
  },
  headerMainTitle: {
    fontSize: 17.5,
    fontWeight: "700",
    color: Colors.white,
  },
  headerSubtitle: {
    fontSize: 11,
    color: "rgba(255, 255, 255, 0.85)",
    marginTop: 1,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl + 12,
    gap: Spacing.md,
  },
  enterBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#DCFCE7",
    borderColor: "#86EFAC",
    borderWidth: 1.5,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  enterBannerTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#166534",
  },
  enterBannerBody: {
    fontSize: 12,
    color: "#15803D",
    marginTop: 2,
    lineHeight: 17,
  },
  enterBannerTime: {
    fontSize: 11,
    color: "#166534",
    fontWeight: "600",
    marginTop: 4,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md + 2,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.sm + 2,
    gap: 8,
  },
  cardTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.textPrimary,
    flexShrink: 1,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: BorderRadius.round,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: BorderRadius.md,
    padding: Spacing.sm + 2,
    marginBottom: Spacing.sm + 2,
  },
  errorBoxText: {
    fontSize: 12,
    color: "#991B1B",
    lineHeight: 17,
  },
  settingsLinkBtn: {
    marginTop: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "#FEE2E2",
    borderRadius: BorderRadius.sm,
  },
  settingsLinkText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#991B1B",
  },
  metricsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: Spacing.sm,
  },
  metricBox: {
    flex: 1,
    backgroundColor: Colors.inputBg,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  metricLabel: {
    fontSize: 10.5,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  metricValue: {
    fontSize: 12.5,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginTop: 3,
  },
  timestampText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm + 2,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 11,
    borderRadius: BorderRadius.md,
  },
  primaryBtnLoading: {
    backgroundColor: Colors.primaryLight,
  },
  primaryBtnText: {
    color: Colors.white,
    fontSize: 13.5,
    fontWeight: "700",
  },
  batterySection: {
    marginTop: Spacing.md,
    backgroundColor: Colors.inputBg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    paddingHorizontal: Spacing.sm + 2,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Spacing.sm + 2,
    gap: 10,
  },
  switchDivider: {
    borderTopWidth: 1,
    borderTopColor: Colors.inputBorder,
  },
  switchTextCol: {
    flex: 1,
  },
  switchLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  switchSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  addressBox: {
    backgroundColor: Colors.inputBg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    padding: Spacing.md,
  },
  geocodingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addressLoadingText: {
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  addressValueText: {
    fontSize: 13,
    color: Colors.textPrimary,
    lineHeight: 19,
    fontWeight: "500",
  },
  addressErrorText: {
    color: "#991B1B",
  },
  addressMetaText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  geofenceEnterNote: {
    fontSize: 11,
    fontWeight: "600",
    color: "#15803D",
    marginTop: Spacing.sm,
  },
  geofenceInfoBox: {
    backgroundColor: Colors.inputBg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    padding: Spacing.md,
    marginBottom: Spacing.sm + 2,
  },
  geofenceName: {
    fontSize: 13.5,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  geofenceDesc: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: Spacing.sm + 2,
  },
  geofenceStatsRow: {
    gap: 6,
  },
  geofenceStatItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  geofenceStatLabel: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    fontWeight: "600",
  },
  geofenceStatVal: {
    fontSize: 12,
    color: Colors.textPrimary,
    fontWeight: "700",
  },
  geofenceActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#E8F5E9",
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primaryDark,
  },
  smallOutlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.white,
  },
  smallOutlineBtnText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: Colors.primary,
  },
  pressedState: {
    opacity: 0.75,
  },
});

export default LocationScreen;
