import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  AlertTriangle,
  CornerUpRight,
  Crosshair,
  Footprints,
  LocateFixed,
  MapPinPlus,
  Minus,
  Plus,
  RotateCw,
  Satellite,
  Volume2,
  X,
} from 'lucide-react';
import {
  CAMPUS_OUTER_MASK_GEOJSON,
  getCampusBounds,
  getCampusCenter,
  getCampusMaxBounds,
} from '../../data/campusBoundary';
import { resolveMapStyle } from '../../services/mapConfig';
import type { LiveOsmFeature, LiveReverseGeoResult } from '../../services/liveGeo';
import type { RoutePathResult } from '../../algorithms/astar';
import type { RouteStepInstruction } from '../../algorithms/directions';
import type { CampusLocation, GpsPosition, LocationCategory } from '../../types/campus';

interface CampusMapProps {
  locations: CampusLocation[];
  liveOsmFeatures: LiveOsmFeature[];
  liveLabelsEnabled: boolean;
  onToggleLiveLabels: () => void;
  gpsPosition: GpsPosition | null;
  gpsError: string | null;
  onRequestGps: () => void;
  selectedDestinationId: string;
  onSelectLocation: (location: CampusLocation) => void;
  activeRoute: RoutePathResult | null;
  routeSteps: RouteStepInstruction[];
  onSpeakStep?: (text: string) => void;
  inspectedPoint: { latitude: number; longitude: number } | null;
  inspectedGeo: LiveReverseGeoResult | null;
  inspectingGeo: boolean;
  onInspectMapPoint: (latitude: number, longitude: number) => void;
  onClearInspectedPoint: () => void;
  onSaveInspectedLocation: (params: {
    name: string;
    category: LocationCategory;
    floor: string;
  }) => void;
}

const OUTER_MASK_SOURCE_ID = 'campus-outer-mask-source';
const ROUTE_SOURCE_ID = 'active-route-source';
const GPS_SOURCE_ID = 'user-gps-source';

function getPinBadgeIcon(category: CampusLocation['category']): string {
  switch (category) {
    case 'college_entrance':
      return '⛩';
    case 'parking':
      return 'P';
    case 'main_building':
      return '🏛';
    case 'library':
      return '📚';
    case 'laboratory':
    case 'computer_lab':
      return '🔬';
    case 'academic_department':
      return '💻';
    case 'administrative_office':
      return '🏢';
    case 'principal_office':
      return '🎓';
    case 'auditorium':
      return '🎭';
    case 'canteen':
      return '🍽';
    default:
      return '📍';
  }
}

export const CampusMap: React.FC<CampusMapProps> = ({
  locations,
  liveOsmFeatures,
  liveLabelsEnabled,
  onToggleLiveLabels,
  gpsPosition,
  gpsError,
  onRequestGps,
  selectedDestinationId,
  onSelectLocation,
  activeRoute,
  routeSteps,
  onSpeakStep,
  inspectedPoint,
  inspectedGeo,
  inspectingGeo,
  onInspectMapPoint,
  onClearInspectedPoint,
  onSaveInspectedLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const locationMarkersRef = useRef<maplibregl.Marker[]>([]);
  const osmMarkersRef = useRef<maplibregl.Marker[]>([]);
  const inspectedMarkerRef = useRef<maplibregl.Marker | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [tileError, setTileError] = useState<string | null>(null);
  const [bearing, setBearing] = useState(90);
  const [pinName, setPinName] = useState('');
  const [pinCategory, setPinCategory] = useState<LocationCategory>('academic_department');
  const [pinFloor, setPinFloor] = useState('Ground');

  const resolvedStyle = resolveMapStyle('satellite', undefined, liveLabelsEnabled);

  const ensureCampusLayers = (map: maplibregl.Map) => {
    if (!map.getSource(OUTER_MASK_SOURCE_ID)) {
      map.addSource(OUTER_MASK_SOURCE_ID, {
        type: 'geojson',
        data: CAMPUS_OUTER_MASK_GEOJSON as GeoJSON.Feature,
      });
    }

    if (!map.getLayer('campus-outer-mask-fill')) {
      map.addLayer({
        id: 'campus-outer-mask-fill',
        type: 'fill',
        source: OUTER_MASK_SOURCE_ID,
        paint: {
          'fill-color': '#0b1324',
          'fill-opacity': 0.78,
        },
      });
    }
  };

  const syncRouteLayer = (map: maplibregl.Map, route: RoutePathResult | null) => {
    const data: GeoJSON.FeatureCollection =
      route && route.found && route.geometry.length >= 2
        ? {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {},
                geometry: {
                  type: 'LineString',
                  coordinates: route.geometry,
                },
              },
            ],
          }
        : { type: 'FeatureCollection', features: [] };

    const existing = map.getSource(ROUTE_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (existing) {
      existing.setData(data);
    } else {
      map.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data });
    }

    if (!map.getLayer('route-glow-layer')) {
      map.addLayer({
        id: 'route-glow-layer',
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#38bdf8',
          'line-width': 11,
          'line-opacity': 0.55,
        },
      });
    }

    if (!map.getLayer('route-core-layer')) {
      map.addLayer({
        id: 'route-core-layer',
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#e0f2fe',
          'line-width': 4,
        },
      });
    }
  };

  const syncLocationPins = (
    map: maplibregl.Map,
    list: CampusLocation[],
    activeDestId: string
  ) => {
    locationMarkersRef.current.forEach((m) => m.remove());
    locationMarkersRef.current = [];

    for (const loc of list) {
      const isSelected = loc.id === activeDestId;
      const wrapper = document.createElement('button');
      wrapper.type = 'button';
      wrapper.className =
        'group flex items-center gap-1.5 rounded-full bg-slate-900/90 py-1 pl-1 pr-2.5 text-white shadow-lg ring-1 ring-white/25 backdrop-blur transition hover:scale-105 focus:outline-none';
      if (isSelected) {
        wrapper.className += ' ring-2 ring-sky-400 bg-campus-blue/95';
      }

      const circle = document.createElement('span');
      circle.className =
        'flex h-6 w-6 items-center justify-center rounded-full bg-campus-blue text-xs font-bold text-white shadow-sm';
      circle.textContent = getPinBadgeIcon(loc.category);

      const label = document.createElement('span');
      label.className = 'whitespace-nowrap text-xs font-semibold tracking-tight';
      label.textContent = loc.name;

      wrapper.appendChild(circle);
      wrapper.appendChild(label);
      wrapper.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectLocation(loc);
      });

      const marker = new maplibregl.Marker({ element: wrapper, anchor: 'center' })
        .setLngLat([loc.longitude, loc.latitude])
        .addTo(map);
      locationMarkersRef.current.push(marker);
    }
  };

  const syncOsmMarkers = (map: maplibregl.Map, features: LiveOsmFeature[]) => {
    osmMarkersRef.current.forEach((m) => m.remove());
    osmMarkersRef.current = [];

    for (const feat of features) {
      const el = document.createElement('div');
      el.className =
        'rounded-md bg-emerald-900/90 px-2 py-0.5 text-[10px] font-medium text-emerald-100 shadow ring-1 ring-emerald-400/50';
      el.textContent = `OSM: ${feat.name}`;

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([feat.longitude, feat.latitude])
        .addTo(map);
      osmMarkersRef.current.push(marker);
    }
  };

  const syncGpsLayer = (map: maplibregl.Map, pos: GpsPosition | null) => {
    const data: GeoJSON.FeatureCollection = pos
      ? {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: { accuracy: pos.accuracyMeters },
              geometry: {
                type: 'Point',
                coordinates: [pos.longitude, pos.latitude],
              },
            },
          ],
        }
      : { type: 'FeatureCollection', features: [] };

    const existingSource = map.getSource(GPS_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (existingSource) {
      existingSource.setData(data);
    } else {
      map.addSource(GPS_SOURCE_ID, { type: 'geojson', data });
    }

    if (!map.getLayer('user-gps-halo')) {
      map.addLayer({
        id: 'user-gps-halo',
        type: 'circle',
        source: GPS_SOURCE_ID,
        paint: {
          'circle-radius': 18,
          'circle-color': '#38bdf8',
          'circle-opacity': 0.28,
        },
      });
    }

    if (!map.getLayer('user-gps-dot')) {
      map.addLayer({
        id: 'user-gps-dot',
        type: 'circle',
        source: GPS_SOURCE_ID,
        paint: {
          'circle-radius': 7,
          'circle-color': '#1a73e8',
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2.5,
        },
      });
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const bounds = getCampusBounds();
    const maxBounds = getCampusMaxBounds();
    const center = getCampusCenter();

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: resolvedStyle.style,
      center,
      zoom: 17.6,
      bearing: 90,
      minZoom: 16.5,
      maxZoom: 20,
      maxBounds,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-right'
    );

    const handleLoad = () => {
      setMapReady(true);
      setTileError(null);
      ensureCampusLayers(map);
      syncRouteLayer(map, activeRoute);
      syncLocationPins(map, locations, selectedDestinationId);
      syncOsmMarkers(map, liveOsmFeatures);
      syncGpsLayer(map, gpsPosition);
      map.fitBounds(bounds, {
        padding: 44,
        duration: 0,
        maxZoom: 18.2,
        bearing: 90,
      });
    };

    const handleStyleLoad = () => {
      ensureCampusLayers(map);
      syncRouteLayer(map, activeRoute);
      syncLocationPins(map, locations, selectedDestinationId);
      syncOsmMarkers(map, liveOsmFeatures);
      syncGpsLayer(map, gpsPosition);
    };

    map.on('load', handleLoad);
    map.on('style.load', handleStyleLoad);
    map.on('click', (e) => {
      onInspectMapPoint(e.lngLat.lat, e.lngLat.lng);
    });
    map.on('sourcedata', (e) => {
      if (e.sourceId === 'satellite-raster' && e.isSourceLoaded) {
        setTileError(null);
      }
    });
    map.on('error', (err) => {
      const msg = err?.error?.message ?? '';
      if (!msg || msg.toLowerCase().includes('abort')) return;
      setTileError(`Satellite imagery error: ${msg}`);
    });

    mapRef.current = map;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.resize();
          })
        : null;
    resizeObserver?.observe(containerRef.current);

    return () => {
      resizeObserver?.disconnect();
      locationMarkersRef.current.forEach((m) => m.remove());
      osmMarkersRef.current.forEach((m) => m.remove());
      inspectedMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.setStyle(resolvedStyle.style);
  }, [liveLabelsEnabled, resolvedStyle.style, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    syncLocationPins(map, locations, selectedDestinationId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations, selectedDestinationId, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    syncOsmMarkers(map, liveOsmFeatures);
  }, [liveOsmFeatures, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    syncRouteLayer(map, activeRoute);
  }, [activeRoute, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    syncGpsLayer(map, gpsPosition);
  }, [gpsPosition, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    inspectedMarkerRef.current?.remove();
    inspectedMarkerRef.current = null;

    if (inspectedPoint) {
      const el = document.createElement('div');
      el.className =
        'h-5 w-5 rounded-full border-2 border-white bg-amber-500 shadow-lg ring-4 ring-amber-400/40';
      inspectedMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([inspectedPoint.longitude, inspectedPoint.latitude])
        .addTo(map);
    }
  }, [inspectedPoint, mapReady]);

  const handleFitCampus = () => {
    setBearing(90);
    mapRef.current?.fitBounds(getCampusBounds(), {
      padding: 44,
      duration: 500,
      maxZoom: 18.2,
      bearing: 90,
    });
  };

  const handleRotate90 = () => {
    const nextBearing = (bearing + 90) % 360;
    setBearing(nextBearing);
    mapRef.current?.easeTo({ bearing: nextBearing, duration: 350 });
  };

  const handleCenterGps = () => {
    onRequestGps();
    if (gpsPosition && mapRef.current) {
      mapRef.current.flyTo({
        center: [gpsPosition.longitude, gpsPosition.latitude],
        zoom: 18.5,
        duration: 500,
      });
    }
  };

  const handleSavePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinName.trim()) return;
    onSaveInspectedLocation({
      name: pinName,
      category: pinCategory,
      floor: pinFloor,
    });
    setPinName('');
  };

  const walkingMinutes = activeRoute?.found
    ? Math.max(1, Math.round(activeRoute.totalDistanceMeters / 75))
    : null;
  const primaryStep = routeSteps[1] ?? routeSteps[0] ?? null;

  return (
    <div className="relative h-full w-full bg-slate-900">
      <div
        ref={containerRef}
        className="h-full w-full cursor-crosshair"
        aria-label="Shetty Institute of Technology satellite campus map"
      />

      {/* Alerts */}
      {(tileError || gpsError) && (
        <div className="pointer-events-none absolute left-4 right-20 top-4 z-10 flex flex-col gap-2 md:max-w-md">
          {tileError && (
            <div className="pointer-events-auto flex items-start gap-2 rounded-xl border border-red-200 bg-white/95 px-3 py-2 text-xs text-red-700 shadow-lg">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{tileError}</span>
            </div>
          )}
          {gpsError && (
            <div className="pointer-events-auto flex items-start gap-2 rounded-xl border border-amber-200 bg-white/95 px-3 py-2 text-xs text-slate-700 shadow-lg">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{gpsError}</span>
            </div>
          )}
        </div>
      )}

      {/* Top-Right Satellite Mode Card */}
      <div className="absolute right-3 top-3 z-10 flex flex-col items-end gap-2">
        <div className="overflow-hidden rounded-xl border border-white/60 bg-white/95 shadow-lg backdrop-blur">
          <div className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-campus-blue">
            <span className="h-2 w-2 rounded-full bg-campus-blue" />
            <Satellite className="h-3.5 w-3.5" />
            <span>Satellite View Only</span>
          </div>
          <button
            type="button"
            onClick={onToggleLiveLabels}
            className="flex w-full items-center justify-between gap-4 border-t border-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
          >
            <span>Live Satellite Labels</span>
            <span className={liveLabelsEnabled ? 'text-campus-blue' : 'text-slate-400'}>
              {liveLabelsEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </div>

      {/* Live Satellite Click Inspector & Pin Saver */}
      {inspectedPoint && (
        <div className="absolute left-3 top-3 z-20 w-72 rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-2xl backdrop-blur">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <MapPinPlus className="h-4 w-4 text-amber-500" />
              <span>Live Satellite Location Data</span>
            </div>
            <button
              type="button"
              onClick={onClearInspectedPoint}
              className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close point inspector"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-1.5 font-mono text-[11px] text-slate-600">
            {inspectedPoint.latitude.toFixed(6)}, {inspectedPoint.longitude.toFixed(6)}
          </div>

          <div className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-700">
            {inspectingGeo ? (
              <span className="text-campus-blue">Fetching live location name...</span>
            ) : inspectedGeo ? (
              <>
                <div className="font-semibold text-slate-900">
                  {inspectedGeo.primaryName}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-500">
                  {inspectedGeo.displayName}
                </div>
              </>
            ) : (
              <span className="text-slate-500">
                Ready to name and pin this campus spot.
              </span>
            )}
          </div>

          <form onSubmit={handleSavePinSubmit} className="mt-2.5 space-y-2">
            <input
              type="text"
              value={pinName}
              onChange={(e) => setPinName(e.target.value)}
              placeholder="Name this spot (e.g. Library, AIML Lab)"
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-campus-blue focus:outline-none"
              required
            />
            <div className="flex gap-1.5">
              <select
                value={pinCategory}
                onChange={(e) => setPinCategory(e.target.value as LocationCategory)}
                className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-700"
              >
                <option value="academic_department">Department</option>
                <option value="library">Library</option>
                <option value="computer_lab">Computer Lab</option>
                <option value="canteen">Canteen</option>
                <option value="administrative_office">Office</option>
                <option value="building_entrance">Entrance</option>
              </select>
              <input
                type="text"
                value={pinFloor}
                onChange={(e) => setPinFloor(e.target.value)}
                placeholder="Floor"
                className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-700"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-campus-blue py-1.5 text-xs font-semibold text-white transition hover:bg-campus-blueDark"
            >
              Save Campus Location Pin
            </button>
          </form>
        </div>
      )}

      {/* Bottom-Right Zoom & GPS Controls */}
      <div className="absolute bottom-8 right-3 z-10 flex flex-col items-center gap-2">
        <div className="flex flex-col overflow-hidden rounded-xl bg-white shadow-lg">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            className="flex h-9 w-9 items-center justify-center border-b border-slate-100 text-slate-700 hover:bg-slate-50"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-50"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleRotate90}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-700 shadow-lg hover:bg-slate-50"
          title={`Rotate map 90° (current: ${bearing}°)`}
          aria-label="Rotate map 90 degrees"
        >
          <RotateCw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleFitCampus}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-700 shadow-lg hover:bg-slate-50"
          title="Center campus in 90° landscape view"
          aria-label="Center on campus boundary"
        >
          <Crosshair className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleCenterGps}
          className={`flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-lg hover:bg-slate-50 ${
            gpsPosition ? 'text-campus-blue' : 'text-slate-700'
          }`}
          title="My GPS location"
          aria-label="Center on current GPS location"
        >
          <LocateFixed className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom-Left Floating Route Summary Card */}
      {activeRoute?.found && primaryStep && (
        <div className="absolute bottom-4 left-4 z-10 flex items-center gap-3 rounded-xl bg-white/95 px-4 py-2.5 shadow-xl backdrop-blur">
          <div className="flex items-center gap-2 border-r border-slate-200 pr-3">
            <Footprints className="h-5 w-5 text-slate-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">{walkingMinutes} min</div>
              <div className="text-xs text-slate-500">
                {activeRoute.totalDistanceMeters} m
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <CornerUpRight className="h-5 w-5 shrink-0 text-campus-blue" />
            <div>
              <div className="max-w-[220px] truncate text-xs font-semibold text-slate-900">
                {primaryStep.text}
              </div>
              <div className="text-[11px] text-slate-500">
                Verified campus avenue route
              </div>
            </div>
            {onSpeakStep && (
              <button
                type="button"
                onClick={() => onSpeakStep(primaryStep.text)}
                className="rounded-lg bg-blue-50 p-1.5 text-campus-blue hover:bg-blue-100"
                title="Speak instruction"
                aria-label="Speak instruction"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
