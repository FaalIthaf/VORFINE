import { GeofenceTarget, LocationCoordinates } from "../utils/locationUtils";

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface LocationMapViewProps {
  userLocation: LocationCoordinates | null;
  geofenceTarget: GeofenceTarget;
  isInsideGeofence: boolean;
  distanceMeters: number | null;
  focusTrigger: number;
  onCenterPress: () => void;
}
