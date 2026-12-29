import * as turf from '@turf/turf';
import type { GpsPosition, NavigationNode } from '../types/campus';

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

export function findNearestCampusNode(
  latitude: number,
  longitude: number,
  nodes: NavigationNode[]
): { node: NavigationNode; distanceMeters: number } | null {
  if (nodes.length === 0) return null;

  const userPt = turf.point([longitude, latitude]);
  let bestNode = nodes[0];
  let minDistance = Infinity;

  for (const node of nodes) {
    const d = turf.distance(userPt, turf.point([node.longitude, node.latitude]), {
      units: 'meters',
    });
    if (d < minDistance) {
      minDistance = d;
      bestNode = node;
    }
  }

  return {
    node: bestNode,
    distanceMeters: Math.round(minDistance),
  };
}

export function getDistanceFromRouteMeters(
  latitude: number,
  longitude: number,
  geometry: [number, number][]
): number {
  if (geometry.length === 0) return Infinity;
  const userPt = turf.point([longitude, latitude]);
  if (geometry.length === 1) {
    return Math.round(
      turf.distance(userPt, turf.point(geometry[0]), { units: 'meters' })
    );
  }
  const line = turf.lineString(geometry);
  return Math.round(turf.pointToLineDistance(userPt, line, { units: 'meters' }));
}
