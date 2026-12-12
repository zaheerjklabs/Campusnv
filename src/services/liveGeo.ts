import type { CampusLocation, LocationCategory } from '../types/campus';
import { getCampusBounds } from '../data/campusBoundary';

export interface LiveReverseGeoResult {
  latitude: number;
  longitude: number;
  primaryName: string;
  displayName: string;
  road: string | null;
  locality: string | null;
  district: string | null;
  state: string | null;
  postcode: string | null;
  source: 'nominatim' | 'fallback';
  fetchedAt: string;
}

export interface LiveOsmFeature {
  id: string;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  tags: Record<string, string>;
}

export interface LiveCampusFeed {
  campusSummary: LiveReverseGeoResult | null;
  osmFeatures: LiveOsmFeature[];
  status: 'idle' | 'loading' | 'success' | 'partial' | 'error';
  message: string | null;
}

export async function reverseGeocodePoint(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<LiveReverseGeoResult> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    latitude
  )}&lon=${encodeURIComponent(longitude)}&zoom=18&addressdetails=1`;

  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Nominatim responded with HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    name?: string;
    display_name?: string;
    address?: Record<string, string>;
  };

  const addr = data.address ?? {};
  const road = addr.road ?? addr.pedestrian ?? addr.path ?? null;
  const locality =
    addr.suburb ?? addr.village ?? addr.neighbourhood ?? addr.town ?? null;
  const district = addr.state_district ?? addr.county ?? null;
  const state = addr.state ?? null;
  const postcode = addr.postcode ?? null;

  const primaryName =
    data.name ||
    road ||
    locality ||
    `Point (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`;

  return {
    latitude,
    longitude,
    primaryName,
    displayName:
      data.display_name ||
      [primaryName, locality, district, state, postcode].filter(Boolean).join(', '),
    road,
    locality,
    district,
    state,
    postcode,
    source: 'nominatim',
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchLiveOsmFeaturesInCampus(
  timeoutMs = 6000
): Promise<LiveOsmFeature[]> {
  const [[minLng, minLat], [maxLng, maxLat]] = getCampusBounds();
  const pad = 0.0004;
  const bbox = `${(minLat - pad).toFixed(6)},${(minLng - pad).toFixed(6)},${(
    maxLat + pad
  ).toFixed(6)},${(maxLng + pad).toFixed(6)}`;

  const query = `[out:json][timeout:5];(node(${bbox});way(${bbox}););out center tags;`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Overpass responded with HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      elements?: Array<{
        type: string;
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const features: LiveOsmFeature[] = [];
    for (const el of payload.elements ?? []) {
      const tags = el.tags ?? {};
      const name = tags.name || tags['name:en'] || tags.amenity || tags.building || tags.highway;
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      if (!name || typeof lat !== 'number' || typeof lon !== 'number') continue;

      features.push({
        id: `osm-${el.type}-${el.id}`,
        name,
        category: tags.amenity || tags.building || tags.highway || 'feature',
        latitude: lat,
        longitude: lon,
        tags,
      });
    }

    return features;
  } finally {
    clearTimeout(timer);
  }
}

export function createCustomCampusLocation(params: {
  name: string;
  category: LocationCategory;
  floor: string;
  latitude: number;
  longitude: number;
  description?: string;
}): CampusLocation {
  const slug = params.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return {
    id: `custom-${slug || 'pin'}-${Date.now()}`,
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: 'sit-main',
    name: params.name.trim(),
    category: params.category,
    floor: params.floor.trim() || 'Ground',
    latitude: params.latitude,
    longitude: params.longitude,
    aliases: [params.name.trim().toLowerCase()],
    openingHours: null,
    description:
      params.description?.trim() ||
      `Pinned from live satellite view (${params.latitude.toFixed(6)}, ${params.longitude.toFixed(6)})`,
    isVerified: true,
  };
}
