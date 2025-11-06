/**
 * Geolocation utility functions for attendance validation
 */

export interface GPSLocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export interface DistanceResult {
  distance: number; // distance in meters
  isWithinRadius: boolean;
}

/**
 * Calculate distance between two GPS coordinates using Haversine formula
 * @param loc1 First location
 * @param loc2 Second location
 * @returns Distance in meters
 */
export function calculateDistance(loc1: GPSLocation, loc2: GPSLocation): number {
  const R = 6371000; // Earth's radius in meters
  const φ1 = (loc1.latitude * Math.PI) / 180;
  const φ2 = (loc2.latitude * Math.PI) / 180;
  const Δφ = ((loc2.latitude - loc1.latitude) * Math.PI) / 180;
  const Δλ = ((loc2.longitude - loc1.longitude) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

/**
 * Check if a location is within a specified radius from a reference point
 * @param currentLocation Current GPS location
 * @param referenceLocation Reference location (e.g., office)
 * @param radius Radius in meters
 * @returns Distance result with boolean indicating if within radius
 */
export function isWithinRadius(
  currentLocation: GPSLocation,
  referenceLocation: GPSLocation,
  radius: number
): DistanceResult {
  const distance = calculateDistance(currentLocation, referenceLocation);
  return {
    distance,
    isWithinRadius: distance <= radius
  };
}

/**
 * Validate GPS coordinates
 * @param latitude Latitude coordinate
 * @param longitude Longitude coordinate
 * @returns True if coordinates are valid
 */
export function isValidCoordinates(latitude: number, longitude: number): boolean {
  return (
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180 &&
    !isNaN(latitude) &&
    !isNaN(longitude)
  );
}

/**
 * Get current GPS position
 * @param options Geolocation options
 * @returns Promise that resolves to GPS location
 */
export function getCurrentLocation(
  options: PositionOptions = {}
): Promise<GPSLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser'));
      return;
    }

    const defaultOptions: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 60000, // Accept cached position up to 1 minute old
      ...options
    };

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
      },
      (error) => {
        let errorMessage = 'Failed to get location';
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location permission denied. Please enable location access.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information is unavailable.';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out.';
            break;
          default:
            errorMessage = `Unknown error: ${error.message}`;
        }
        reject(new Error(errorMessage));
      },
      defaultOptions
    );
  });
}

/**
 * Watch GPS position changes
 * @param callback Function called when position changes
 * @param options Geolocation options
 * @returns Watch ID that can be used to stop watching
 */
export function watchLocation(
  callback: (location: GPSLocation) => void,
  options: PositionOptions = {}
): number {
  if (!navigator.geolocation) {
    throw new Error('Geolocation is not supported by this browser');
  }

  const defaultOptions: PositionOptions = {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 60000,
    ...options
  };

  return navigator.geolocation.watchPosition(
    (position) => {
      callback({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy
      });
    },
    (error) => {
      console.error('Location watch error:', error);
    },
    defaultOptions
  );
}

/**
 * Stop watching location changes
 * @param watchId Watch ID returned by watchLocation
 */
export function stopWatchingLocation(watchId: number): void {
  if (navigator.geolocation) {
    navigator.geolocation.clearWatch(watchId);
  }
}

/**
 * Reverse geocoding (convert coordinates to address)
 * This uses Nominatim OpenStreetMap API
 * @param latitude Latitude
 * @param longitude Longitude
 * @returns Promise that resolves to formatted address
 */
export async function reverseGeocode(latitude: number, longitude: number): Promise<string> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
      {
        headers: {
          'User-Agent': 'HRIS-System/1.0'
        }
      }
    );

    if (!response.ok) {
      throw new Error('Failed to reverse geocode');
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error);
    }

    // Format address components
    const addressParts = [];
    if (data.address?.house_number) addressParts.push(data.address.house_number);
    if (data.address?.road) addressParts.push(data.address.road);
    if (data.address?.suburb) addressParts.push(data.address.suburb);
    if (data.address?.city || data.address?.town || data.address?.village) {
      addressParts.push(data.address.city || data.address.town || data.address.village);
    }
    if (data.address?.state || data.address?.county) {
      addressParts.push(data.address.state || data.address.county);
    }
    if (data.address?.postcode) addressParts.push(data.address.postcode);
    if (data.address?.country) addressParts.push(data.address.country);

    return addressParts.join(', ') || 'Unknown location';
  } catch (error) {
    console.error('Reverse geocoding failed:', error);
    return 'Unknown location';
  }
}

/**
 * Get address from location object
 * @param location GPS location
 * @returns Promise that resolves to formatted address
 */
export async function getLocationAddress(location: GPSLocation): Promise<string> {
  return reverseGeocode(location.latitude, location.longitude);
}

/**
 * Validate GPS accuracy
 * @param accuracy GPS accuracy in meters
 * @param threshold Maximum acceptable accuracy in meters
 * @returns True if accuracy is acceptable
 */
export function isValidAccuracy(accuracy: number, threshold: number = 100): boolean {
  return accuracy <= threshold && accuracy >= 0;
}