import React from "react";
import { LocationMapViewProps, MapRegion } from "./LocationMapView.types";
import { MapFallbackCanvas } from "./MapFallbackCanvas";

/**
 * Fallback & base TypeScript entry untuk LocationMapView.
 * Platform resolution Metro otomatis memilih:
 * - Android/iOS -> LocationMapView.native.tsx (menggunakan react-native-maps secara aman)
 * - Web         -> LocationMapView.web.tsx (Leaflet HTML map tanpa native dependency)
 */
export const LocationMapView: React.FC<LocationMapViewProps> = ({
  userLocation,
  geofenceTarget,
  isInsideGeofence,
  distanceMeters,
  onCenterPress,
}) => {
  const cameraRegion: MapRegion = {
    latitude: userLocation?.latitude ?? geofenceTarget.latitude,
    longitude: userLocation?.longitude ?? geofenceTarget.longitude,
    latitudeDelta: 0.005,
    longitudeDelta: 0.005,
  };

  return (
    <MapFallbackCanvas
      modeLabel="Mode Peta Fallback"
      modeIcon="compass-outline"
      externalLinkLabel="Buka Peta"
      userLocation={userLocation}
      geofenceTarget={geofenceTarget}
      isInsideGeofence={isInsideGeofence}
      distanceMeters={distanceMeters}
      cameraRegion={cameraRegion}
      lastCenteredAt={null}
      onCenterPress={onCenterPress}
    />
  );
};
