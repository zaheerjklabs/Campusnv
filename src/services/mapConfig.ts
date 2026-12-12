import type { StyleSpecification } from 'maplibre-gl';
import type { MapStyleId } from '../types/campus';

export interface MapProviderConfig {
  provider: 'maptiler' | 'mapbox' | 'esri';
  mapTilerApiKey: string;
  mapboxAccessToken: string;
  customSatelliteTileUrl: string;
  customSatelliteAttribution: string;
}

export interface ResolvedMapStyle {
  styleId: MapStyleId;
  style: string | StyleSpecification;
  isLicensedSatelliteActive: boolean;
  attributionText: string;
  fallbackNotice: string | null;
}

const ESRI_WORLD_IMAGERY_TILES =
  'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABELS_TILES =
  'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const ESRI_ROADS_TILES =
  'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}';

const ESRI_ATTRIBUTION =
  'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community';

export function getMapProviderConfig(
  env: Record<string, string | undefined> = import.meta.env
): MapProviderConfig {
  const rawProvider = (env.VITE_MAP_PROVIDER ?? 'maptiler').toLowerCase();
  const provider =
    rawProvider === 'mapbox' || rawProvider === 'esri' ? rawProvider : 'maptiler';

  return {
    provider,
    mapTilerApiKey: (env.VITE_MAPTILER_API_KEY ?? '').trim(),
    mapboxAccessToken: (env.VITE_MAPBOX_ACCESS_TOKEN ?? '').trim(),
    customSatelliteTileUrl: (env.VITE_SATELLITE_TILE_URL ?? '').trim(),
    customSatelliteAttribution: (env.VITE_SATELLITE_ATTRIBUTION ?? '').trim(),
  };
}

export function createSatelliteRasterStyle(
  tileUrl = ESRI_WORLD_IMAGERY_TILES,
  attribution = ESRI_ATTRIBUTION,
  includeLiveLabels = true
): StyleSpecification {
  const sources: StyleSpecification['sources'] = {
    'satellite-raster': {
      type: 'raster',
      tiles: [tileUrl],
      tileSize: 256,
      attribution,
      maxzoom: 19,
    },
  };

  const layers: StyleSpecification['layers'] = [
    {
      id: 'satellite-raster-layer',
      type: 'raster',
      source: 'satellite-raster',
      minzoom: 0,
      maxzoom: 22,
    },
  ];

  if (includeLiveLabels) {
    sources['esri-roads-overlay'] = {
      type: 'raster',
      tiles: [ESRI_ROADS_TILES],
      tileSize: 256,
      maxzoom: 19,
    };
    sources['esri-labels-overlay'] = {
      type: 'raster',
      tiles: [ESRI_LABELS_TILES],
      tileSize: 256,
      maxzoom: 19,
    };
    layers.push(
      {
        id: 'esri-roads-overlay-layer',
        type: 'raster',
        source: 'esri-roads-overlay',
        minzoom: 0,
        maxzoom: 22,
        paint: { 'raster-opacity': 0.85 },
      },
      {
        id: 'esri-labels-overlay-layer',
        type: 'raster',
        source: 'esri-labels-overlay',
        minzoom: 0,
        maxzoom: 22,
      }
    );
  }

  return {
    version: 8,
    sources,
    layers,
  };
}

/**
 * Resolves Satellite-only map style (with live labels/roads overlay when enabled).
 */
export function resolveMapStyle(
  _styleId: MapStyleId = 'satellite',
  config: MapProviderConfig = getMapProviderConfig(),
  includeLiveLabels = true
): ResolvedMapStyle {
  if (config.provider === 'maptiler' && config.mapTilerApiKey) {
    const mapPath = includeLiveLabels ? 'hybrid' : 'satellite';
    return {
      styleId: 'satellite',
      style: `https://api.maptiler.com/maps/${mapPath}/style.json?key=${encodeURIComponent(config.mapTilerApiKey)}`,
      isLicensedSatelliteActive: true,
      attributionText: '© MapTiler © OpenStreetMap contributors',
      fallbackNotice: null,
    };
  }

  if (config.customSatelliteTileUrl) {
    const attribution =
      config.customSatelliteAttribution || '© Licensed Satellite Imagery Provider';
    return {
      styleId: 'satellite',
      style: createSatelliteRasterStyle(
        config.customSatelliteTileUrl,
        attribution,
        includeLiveLabels
      ),
      isLicensedSatelliteActive: true,
      attributionText: attribution,
      fallbackNotice: null,
    };
  }

  if (config.provider === 'mapbox' && config.mapboxAccessToken) {
    const styleName = includeLiveLabels ? 'satellite-streets-v12' : 'satellite-v9';
    return {
      styleId: 'satellite',
      style: `https://api.mapbox.com/styles/v1/mapbox/${styleName}?access_token=${encodeURIComponent(config.mapboxAccessToken)}`,
      isLicensedSatelliteActive: true,
      attributionText: '© Mapbox © Maxar',
      fallbackNotice: null,
    };
  }

  return {
    styleId: 'satellite',
    style: createSatelliteRasterStyle(
      ESRI_WORLD_IMAGERY_TILES,
      ESRI_ATTRIBUTION,
      includeLiveLabels
    ),
    isLicensedSatelliteActive: true,
    attributionText: ESRI_ATTRIBUTION,
    fallbackNotice: null,
  };
}
