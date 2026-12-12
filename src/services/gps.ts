import type { GpsPosition } from '../types/campus';

export type GpsErrorCode =
  | 'unsupported'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'unknown';

export interface GpsWatchCallbacks {
  onUpdate: (position: GpsPosition) => void;
  onError: (code: GpsErrorCode, message: string) => void;
}

export function isGeolocationSupported(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

function mapGeolocationError(error: GeolocationPositionError): {
  code: GpsErrorCode;
  message: string;
} {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return {
        code: 'permission_denied',
        message: 'Location permission was denied. Enable GPS access in browser settings or choose a starting point manually.',
      };
    case error.POSITION_UNAVAILABLE:
      return {
        code: 'position_unavailable',
        message: 'GPS signal unavailable. Accuracy may drop near or inside campus buildings.',
      };
    case error.TIMEOUT:
      return {
        code: 'timeout',
        message: 'GPS location request timed out. Retrying or select a manual starting point.',
      };
    default:
      return {
        code: 'unknown',
        message: error.message || 'Unable to determine current location.',
      };
  }
}

export function requestSingleGpsPosition(): Promise<GpsPosition> {
  return new Promise((resolve, reject) => {
    if (!isGeolocationSupported()) {
      reject({
        code: 'unsupported' as GpsErrorCode,
        message: 'Geolocation API is not supported by this browser.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
          heading: pos.coords.heading,
          timestamp: pos.timestamp,
        });
      },
      (err) => {
        reject(mapGeolocationError(err));
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 5000,
      }
    );
  });
}

export function watchGpsPosition(callbacks: GpsWatchCallbacks): () => void {
  if (!isGeolocationSupported()) {
    callbacks.onError('unsupported', 'Geolocation API is not supported by this browser.');
    return () => {};
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      callbacks.onUpdate({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracyMeters: Math.round(pos.coords.accuracy),
        heading: pos.coords.heading,
        timestamp: pos.timestamp,
      });
    },
    (err) => {
      const mapped = mapGeolocationError(err);
      callbacks.onError(mapped.code, mapped.message);
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 3000,
    }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
}
