export interface LocationCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
}

export interface GeofenceTarget {
  id: string;
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export interface GeocodedAddressInput {
  name?: string | null;
  street?: string | null;
  streetNumber?: string | null;
  district?: string | null;
  subregion?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
  formattedAddress?: string | null;
}

export interface NominatimAddressFields {
  amenity?: string;
  building?: string;
  shop?: string;
  office?: string;
  tourism?: string;
  leisure?: string;
  house_number?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  path?: string;
  residential?: string;
  neighbourhood?: string;
  quarter?: string;
  hamlet?: string;
  village?: string;
  suburb?: string;
  city_district?: string;
  district?: string;
  city?: string;
  town?: string;
  municipality?: string;
  county?: string;
  regency?: string;
  state?: string;
  province?: string;
  region?: string;
  postcode?: string;
  country?: string;
}

export interface NominatimReverseResponse {
  name?: string;
  display_name?: string;
  error?: string;
  address?: NominatimAddressFields;
}

/**
 * Area target default untuk Geofencing (Task 03)
 * Titik pusat area kampus/kantor VORFÍNE dengan radius 200 meter.
 */
export const DEFAULT_GEOFENCE_TARGET: GeofenceTarget = {
  id: "campus-vorfine",
  name: "Area Kampus VORFÍNE",
  description: "Zona target pemantauan geofence utama (radius 200 meter)",
  latitude: -6.200000,
  longitude: 106.816666,
  radiusMeters: 200,
};

/**
 * Konversi derajat ke radian.
 */
function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Menghitung jarak antara dua titik koordinat di permukaan bumi
 * menggunakan rumus Haversine (hasil dalam meter).
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const EARTH_RADIUS_METERS = 6371000;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Memformat jarak meter agar mudah dibaca di UI.
 */
export function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "-";
  if (meters < 1000) {
    return `${meters.toFixed(1)} meter`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

/**
 * Membersihkan dan menghapus duplikasi bagian alamat (case-insensitive).
 */
function dedupeAddressParts(parts: Array<string | null | undefined>): string[] {
  const uniqueParts: string[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    const cleaned = part?.trim();
    if (!cleaned) continue;
    const normalized = cleaned.toLowerCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      uniqueParts.push(cleaned);
    }
  }

  return uniqueParts;
}

/**
 * Mengubah hasil reverseGeocodeAsync menjadi string alamat, atau null jika kosong.
 */
export function tryFormatGeocodedAddress(
  placemark?: GeocodedAddressInput | null,
): string | null {
  if (!placemark) {
    return null;
  }

  if (placemark.formattedAddress && placemark.formattedAddress.trim().length > 0) {
    return placemark.formattedAddress.trim();
  }

  const streetPart = [placemark.street, placemark.streetNumber]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(" ");

  const rawParts = [
    placemark.name && placemark.name !== streetPart ? placemark.name : null,
    streetPart || null,
    placemark.district,
    placemark.city || placemark.subregion,
    placemark.region,
    placemark.postalCode,
    placemark.country,
  ];

  const uniqueParts = dedupeAddressParts(rawParts);
  return uniqueParts.length > 0 ? uniqueParts.join(", ") : null;
}

/**
 * Mengubah hasil reverseGeocodeAsync menjadi string alamat yang rapi dan mudah dibaca.
 */
export function formatGeocodedAddress(
  placemark?: GeocodedAddressInput | null,
): string {
  if (!placemark) {
    return "Alamat tidak tersedia";
  }

  return (
    tryFormatGeocodedAddress(placemark) ??
    "Alamat detail tidak ditemukan untuk koordinat ini"
  );
}

/**
 * Memformat respon reverse geocoding dari OpenStreetMap Nominatim (jsonv2)
 * menjadi alamat terbaca: jalan/nama tempat, kelurahan/kecamatan, kota/kabupaten, provinsi, kode pos.
 */
export function formatNominatimAddress(
  data?: NominatimReverseResponse | null,
): string | null {
  if (!data || data.error) {
    return null;
  }

  const addr = data.address;
  if (addr) {
    const roadBase =
      addr.road ||
      addr.pedestrian ||
      addr.footway ||
      addr.path ||
      addr.residential ||
      "";
    const streetPart = [roadBase, addr.house_number]
      .filter((v): v is string => Boolean(v && v.trim()))
      .join(" ")
      .trim();

    const placeName = (
      data.name ||
      addr.amenity ||
      addr.building ||
      addr.shop ||
      addr.office ||
      addr.tourism ||
      addr.leisure ||
      ""
    ).trim();

    const subDistrictPart =
      addr.village || addr.neighbourhood || addr.quarter || addr.hamlet;
    const districtPart = addr.suburb || addr.city_district || addr.district;
    const cityPart =
      addr.city || addr.town || addr.municipality || addr.county || addr.regency;
    const regionPart = addr.state || addr.province || addr.region;
    const postalPart = addr.postcode;

    const uniqueParts = dedupeAddressParts([
      placeName || null,
      streetPart || null,
      subDistrictPart,
      districtPart,
      cityPart,
      regionPart,
      postalPart,
    ]);

    if (uniqueParts.length > 0) {
      return uniqueParts.join(", ");
    }
  }

  if (data.display_name && data.display_name.trim().length > 0) {
    return data.display_name.trim();
  }

  return null;
}
