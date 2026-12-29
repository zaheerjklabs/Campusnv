import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  AlertTriangle,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Compass,
  CornerUpLeft,
  CornerUpRight,
  Crosshair,
  Flag,
  Footprints,
  ListOrdered,
  LocateFixed,
  MapPinPlus,
  Minus,
  Navigation,
  Pause,
  Play,
  Plus,
  RotateCw,
  Satellite,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CAMPUS_OUTER_MASK_GEOJSON,
  getCampusBounds,
  getCampusCenter,
  getCampusMaxBounds,
  isPointInsideCampusBoundary,
} from '../../data/campusBoundary';
import { resolveMapStyle } from '../../services/mapConfig';
import type { LiveOsmFeature, LiveReverseGeoResult } from '../../services/liveGeo';
import type { RoutePathResult } from '../../algorithms/astar';
import type { RouteStepInstruction } from '../../algorithms/directions';
import type { TurnInstructionType } from '../../services/voice';
import type { LocationPermissionState } from '../Navigation/Sidebar';
import type { CampusLocation, GpsPosition, LocationCategory } from '../../types/campus';

interface CampusMapProps {
  locations: CampusLocation[];
  liveOsmFeatures: LiveOsmFeature[];
  liveLabelsEnabled: boolean;
  onToggleLiveLabels: () => void;
  gpsPosition: GpsPosition | null;
  gpsError: string | null;
  locationPermissionState: LocationPermissionState;
  onRequestGps: () => void;
  selectedDestinationId: string;
  destinationName: string;
  onSelectLocation: (location: CampusLocation) => void;
  isNavigating: boolean;
  activeRoute: RoutePathResult | null;
  routeSteps: RouteStepInstruction[];
  activeStepIndex: number;
  distanceToNextTurnMeters: number | null;
  remainingDistanceMeters: number | null;
  remainingEtaMinutes: number | null;
  liveAnnouncementText: string | null;
  voiceEnabled: boolean;
  onToggleVoiceEnabled: () => void;
  onStopNavigation: () => void;
  onAdvanceStep: () => void;
  onPreviousStep: () => void;
  isSimulatingWalk: boolean;
  onToggleSimulateWalk: () => void;
  simulatedPosition: {
    latitude: number;
    longitude: number;
    heading: number | null;
  } | null;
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

function renderManeuverIcon(type?: TurnInstructionType, className = 'h-7 w-7') {
  switch (type) {
    case 'turn_left':
      return <CornerUpLeft className={className} />;
    case 'turn_right':
      return <CornerUpRight className={className} />;
    case 'arrive':
      return <Flag className={className} />;
    default:
      return <ArrowUp className={className} />;
  }
}

export const CampusMap: React.FC<CampusMapProps> = ({
  locations,
  liveOsmFeatures,
  liveLabelsEnabled,
  onToggleLiveLabels,
  gpsPosition,
  gpsError,
  locationPermissionState,
  onRequestGps,
  selectedDestinationId,
  destinationName,
  onSelectLocation,
  isNavigating,
  activeRoute,
  routeSteps,
  activeStepIndex,
  distanceToNextTurnMeters,
  remainingDistanceMeters,
  remainingEtaMinutes,
  liveAnnouncementText,
  voiceEnabled,
  onToggleVoiceEnabled,
  onStopNavigation,
  onAdvanceStep,
  onPreviousStep,
  isSimulatingWalk,
  onToggleSimulateWalk,
  simulatedPosition,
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
  const [followCamera, setFollowCamera] = useState(true);
  const [stepsDrawerOpen, setStepsDrawerOpen] = useState(false);
  const [dismissedPermissionPrompt, setDismissedPermissionPrompt] = useState(false);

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

  const activeNavPosition: GpsPosition | null = simulatedPosition
    ? {
        latitude: simulatedPosition.latitude,
        longitude: simulatedPosition.longitude,
        accuracyMeters: 3,
        heading: simulatedPosition.heading,
        timestamp: Date.now(),
      }
    : gpsPosition;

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
      syncGpsLayer(map, activeNavPosition);
      map.fitBounds(bounds, {
        padding: window.innerWidth < 640 ? 22 : 44,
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
      syncGpsLayer(map, activeNavPosition);
    };

    map.on('load', handleLoad);
    map.on('style.load', handleStyleLoad);
    map.on('dragstart', () => {
      setFollowCamera(false);
    });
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
    syncGpsLayer(map, activeNavPosition);

    if (
      isNavigating &&
      followCamera &&
      activeNavPosition &&
      isPointInsideCampusBoundary(
        activeNavPosition.longitude,
        activeNavPosition.latitude
      )
    ) {
      map.easeTo({
        center: [activeNavPosition.longitude, activeNavPosition.latitude],
        zoom: Math.max(map.getZoom(), 18.4),
        bearing:
          typeof activeNavPosition.heading === 'number' &&
          Number.isFinite(activeNavPosition.heading)
            ? activeNavPosition.heading
            : map.getBearing(),
        duration: 500,
      });
    }
  }, [
    activeNavPosition?.latitude,
    activeNavPosition?.longitude,
    activeNavPosition?.heading,
    isNavigating,
    followCamera,
    mapReady,
  ]);

  useEffect(() => {
    if (isNavigating) {
      setFollowCamera(true);
    } else {
      setStepsDrawerOpen(false);
    }
  }, [isNavigating]);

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
      padding: typeof window !== 'undefined' && window.innerWidth < 640 ? 22 : 44,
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
    setFollowCamera(true);
    if (activeNavPosition && mapRef.current) {
      mapRef.current.flyTo({
        center: [activeNavPosition.longitude, activeNavPosition.latitude],
        zoom: 18.5,
        duration: 500,
      });
    }
  };

  const handleRecenterNavigation = () => {
    setFollowCamera(true);
    const map = mapRef.current;
    if (!map) return;
    if (
      activeNavPosition &&
      isPointInsideCampusBoundary(
        activeNavPosition.longitude,
        activeNavPosition.latitude
      )
    ) {
      map.flyTo({
        center: [activeNavPosition.longitude, activeNavPosition.latitude],
        zoom: 18.6,
        bearing:
          typeof activeNavPosition.heading === 'number' &&
          Number.isFinite(activeNavPosition.heading)
            ? activeNavPosition.heading
            : 90,
        duration: 450,
      });
      return;
    }
    const step = routeSteps[activeStepIndex] ?? routeSteps[0];
    if (step?.latitude !== undefined && step?.longitude !== undefined) {
      map.flyTo({
        center: [step.longitude, step.latitude],
        zoom: 18.5,
        duration: 450,
      });
    } else {
      handleFitCampus();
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

  const safeStepIndex = Math.min(
    Math.max(0, activeStepIndex),
    Math.max(0, routeSteps.length - 1)
  );
  const currentStep = routeSteps[safeStepIndex] ?? routeSteps[1] ?? routeSteps[0] ?? null;
  const nextStep =
    safeStepIndex + 1 < routeSteps.length ? routeSteps[safeStepIndex + 1] : null;
  const totalDisplayMeters =
    remainingDistanceMeters ?? activeRoute?.totalDistanceMeters ?? 0;
  const walkingMinutes =
    remainingEtaMinutes ??
    (activeRoute?.found ? Math.max(1, Math.round(totalDisplayMeters / 75)) : null);
  const showPermissionPrompt =
    !isNavigating &&
    !dismissedPermissionPrompt &&
    (locationPermissionState === 'requesting' ||
      locationPermissionState === 'denied');

  return (
    <div className="relative h-full w-full bg-slate-900">
      <div
        ref={containerRef}
        className="h-full w-full cursor-crosshair"
        aria-label="Shetty Institute of Technology satellite campus map"
      />

      {/* Location Access Prompt on Entry */}
      {showPermissionPrompt && (
        <div className="absolute left-2.5 right-2.5 top-2.5 z-20 rounded-2xl border border-blue-200 bg-white/95 p-3 shadow-xl backdrop-blur sm:left-3 sm:right-auto sm:max-w-sm">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-campus-blue">
              <LocateFixed className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900">
                {locationPermissionState === 'requesting'
                  ? 'Allow Location Access'
                  : 'Enable Location for Live Navigation'}
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                {locationPermissionState === 'requesting'
                  ? 'Accept your browser location prompt to start Google Maps-style turn-by-turn guidance from where you stand.'
                  : 'Location access was blocked. Allow GPS in your browser or choose a manual From location.'}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRequestGps}
                  className="rounded-lg bg-campus-blue px-3 py-1.5 text-xs font-semibold text-white hover:bg-campus-blueDark"
                >
                  {locationPermissionState === 'requesting'
                    ? 'Request Again'
                    : 'Allow Location'}
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedPermissionPrompt(true)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
                >
                  Manual Start
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDismissedPermissionPrompt(true)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100"
              aria-label="Dismiss location prompt"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Google Maps-Style Active Turn-by-Turn Top Banner */}
      {isNavigating && activeRoute?.found && currentStep && (
        <div className="absolute left-2.5 right-2.5 top-2.5 z-20 sm:left-3 md:right-auto md:w-[400px]">
          <div className="overflow-hidden rounded-2xl shadow-2xl ring-1 ring-black/15">
            <div className="flex items-center gap-3 bg-emerald-700 px-3.5 py-2.5 text-white sm:px-4 sm:py-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-800/80 sm:h-12 sm:w-12">
                {renderManeuverIcon(currentStep.type, 'h-6 w-6 sm:h-7 sm:w-7 text-white')}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-extrabold tracking-tight sm:text-xl">
                    {distanceToNextTurnMeters !== null
                      ? distanceToNextTurnMeters <= 12
                        ? 'Now'
                        : `${distanceToNextTurnMeters} m`
                      : currentStep.distanceMeters > 0
                        ? `${currentStep.distanceMeters} m`
                        : 'Start'}
                  </span>
                  {currentStep.targetName && (
                    <span className="truncate text-xs font-medium text-emerald-100">
                      towards {currentStep.targetName}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 line-clamp-2 text-xs font-semibold leading-snug text-white">
                  {liveAnnouncementText || currentStep.text}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={onToggleVoiceEnabled}
                  className="rounded-lg bg-emerald-800/70 p-2 text-white hover:bg-emerald-900 sm:p-1.5"
                  title={voiceEnabled ? 'Mute voice guidance' : 'Unmute voice guidance'}
                  aria-label={voiceEnabled ? 'Mute voice guidance' : 'Unmute voice guidance'}
                >
                  {voiceEnabled ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>
                {onSpeakStep && (
                  <button
                    type="button"
                    onClick={() =>
                      onSpeakStep(liveAnnouncementText || currentStep.text)
                    }
                    className="rounded-lg bg-emerald-800/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-100 hover:bg-emerald-900"
                    title="Repeat voice instruction"
                  >
                    Say
                  </button>
                )}
              </div>
            </div>

            {nextStep && (
              <div className="flex items-center justify-between gap-2 bg-emerald-900/95 px-3.5 py-1.5 text-xs text-emerald-50 sm:px-4">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    Then
                  </span>
                  {renderManeuverIcon(nextStep.type, 'h-3.5 w-3.5 shrink-0 text-emerald-200')}
                  <span className="truncate">{nextStep.text}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={onPreviousStep}
                    disabled={safeStepIndex <= 0}
                    className="rounded p-1 text-emerald-200 hover:bg-emerald-800 disabled:opacity-40"
                    title="Previous step"
                    aria-label="Previous step"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onAdvanceStep}
                    disabled={safeStepIndex >= routeSteps.length - 1}
                    className="rounded p-1 text-emerald-200 hover:bg-emerald-800 disabled:opacity-40"
                    title="Next step"
                    aria-label="Next step"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Alerts */}
      {(tileError || gpsError) && (
        <div
          className={`pointer-events-none absolute left-2.5 right-2.5 z-10 flex flex-col gap-2 sm:left-4 sm:right-20 md:max-w-md ${
            isNavigating ? 'top-36' : showPermissionPrompt ? 'top-36' : 'top-14 sm:top-4'
          }`}
        >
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

      {/* Top-Right Satellite Mode Card (hidden on narrow mobile during top banners to prevent overlap) */}
      <div
        className={`absolute right-2.5 top-2.5 z-10 flex-col items-end gap-2 sm:right-3 sm:top-3 ${
          isNavigating || showPermissionPrompt ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="overflow-hidden rounded-xl border border-white/60 bg-white/95 shadow-lg backdrop-blur">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-campus-blue sm:gap-2 sm:px-3 sm:py-2 sm:text-xs">
            <span className="h-2 w-2 rounded-full bg-campus-blue" />
            <Satellite className="h-3.5 w-3.5" />
            <span>Satellite View</span>
          </div>
          <button
            type="button"
            onClick={onToggleLiveLabels}
            className="flex w-full items-center justify-between gap-3 border-t border-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 sm:gap-4 sm:px-3"
          >
            <span>Live Labels</span>
            <span className={liveLabelsEnabled ? 'text-campus-blue' : 'text-slate-400'}>
              {liveLabelsEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </div>

      {/* Live Satellite Click Inspector & Pin Saver */}
      {inspectedPoint && (
        <div className="absolute left-2.5 right-2.5 top-2.5 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-2xl backdrop-blur sm:left-3 sm:right-auto sm:w-72">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <MapPinPlus className="h-4 w-4 text-amber-500" />
              <span>Live Satellite Location Data</span>
            </div>
            <button
              type="button"
              onClick={onClearInspectedPoint}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-base text-slate-900 focus:border-campus-blue focus:outline-none sm:text-xs"
              required
            />
            <div className="flex gap-1.5">
              <select
                value={pinCategory}
                onChange={(e) => setPinCategory(e.target.value as LocationCategory)}
                className="flex-1 rounded-lg border border-slate-200 px-2 py-1.5 text-base text-slate-700 sm:py-1 sm:text-[11px]"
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
                className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-base text-slate-700 sm:py-1 sm:text-[11px]"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-campus-blue py-2 text-xs font-semibold text-white transition hover:bg-campus-blueDark sm:py-1.5"
            >
              Save Campus Location Pin
            </button>
          </form>
        </div>
      )}

      {/* Bottom-Right Zoom & GPS Controls (automatically lifted above mobile bottom route bar) */}
      <div
        className={`absolute right-2.5 z-10 flex flex-col items-center gap-2 sm:right-3 ${
          activeRoute?.found
            ? isNavigating
              ? 'bottom-28 sm:bottom-8'
              : 'bottom-20 sm:bottom-8'
            : 'bottom-4 sm:bottom-8'
        }`}
      >
        <div className="flex flex-col overflow-hidden rounded-xl bg-white shadow-lg">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            className="flex h-10 w-10 items-center justify-center border-b border-slate-100 text-slate-700 hover:bg-slate-50 sm:h-9 sm:w-9"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            className="flex h-10 w-10 items-center justify-center text-slate-700 hover:bg-slate-50 sm:h-9 sm:w-9"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleRotate90}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-700 shadow-lg hover:bg-slate-50 sm:h-9 sm:w-9"
          title={`Rotate map 90° (current: ${bearing}°)`}
          aria-label="Rotate map 90 degrees"
        >
          <RotateCw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleFitCampus}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-700 shadow-lg hover:bg-slate-50 sm:h-9 sm:w-9"
          title="Center campus in 90° landscape view"
          aria-label="Center on campus boundary"
        >
          <Crosshair className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleCenterGps}
          className={`flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-lg hover:bg-slate-50 sm:h-9 sm:w-9 ${
            gpsPosition ? 'text-campus-blue' : 'text-slate-700'
          }`}
          title="My GPS location"
          aria-label="Center on current GPS location"
        >
          <LocateFixed className="h-4 w-4" />
        </button>
      </div>

      {/* Expandable Google Maps Step-by-Step Directions Drawer */}
      {isNavigating && activeRoute?.found && stepsDrawerOpen && (
        <div className="absolute bottom-24 left-2.5 right-2.5 z-20 max-h-[38dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-2xl backdrop-blur sm:bottom-20 sm:left-3 md:right-auto md:w-[400px]">
          <div className="flex items-center justify-between border-b border-slate-100 px-2 py-1.5">
            <span className="text-xs font-bold text-slate-900">
              Turn-by-Turn Steps to {destinationName}
            </span>
            <button
              type="button"
              onClick={() => setStepsDrawerOpen(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100"
              aria-label="Close steps drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {routeSteps.map((step, idx) => {
              const isCurrent = idx === safeStepIndex;
              return (
                <button
                  key={`${step.nodeId}-${idx}`}
                  type="button"
                  onClick={() => onSpeakStep?.(step.text)}
                  className={`flex w-full items-center gap-2.5 px-2 py-2.5 text-left text-xs transition hover:bg-slate-50 ${
                    isCurrent ? 'bg-emerald-50 font-semibold text-emerald-950' : 'text-slate-700'
                  }`}
                >
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      isCurrent
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {renderManeuverIcon(step.type, 'h-4 w-4')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{step.text}</div>
                    {step.distanceMeters > 0 && (
                      <div className="text-[10px] text-slate-400">
                        {step.distanceMeters} m segment
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Floating Navigation / Route Preview Bar */}
      {activeRoute?.found && currentStep && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/95 px-3 py-2 shadow-2xl backdrop-blur sm:bottom-3 sm:left-3 sm:right-auto sm:min-w-[390px] sm:px-3.5 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              {isNavigating ? (
                <Navigation className="h-4 w-4" />
              ) : (
                <Footprints className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                <span>{walkingMinutes} min</span>
                <span className="text-slate-300">·</span>
                <span className="text-emerald-700">{totalDisplayMeters} m</span>
              </div>
              <div className="max-w-[175px] truncate text-[11px] text-slate-500 sm:max-w-[200px]">
                {isNavigating ? `To ${destinationName}` : currentStep.text}
              </div>
            </div>
          </div>

          {isNavigating ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleSimulateWalk}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold transition sm:py-1.5 sm:text-[11px] ${
                  isSimulatingWalk
                    ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                    : 'bg-blue-50 text-campus-blue hover:bg-blue-100'
                }`}
                title="Simulate walking along the route to hear all Google Maps voice cues"
              >
                {isSimulatingWalk ? (
                  <>
                    <Pause className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                    <span>Simulate</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onAdvanceStep}
                disabled={safeStepIndex >= routeSteps.length - 1}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40 sm:px-2 sm:py-1.5 sm:text-[11px]"
                title="Advance to next turn"
              >
                <SkipForward className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                <span>Next</span>
              </button>

              <button
                type="button"
                onClick={() => setStepsDrawerOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold transition sm:px-2 sm:py-1.5 sm:text-[11px] ${
                  stepsDrawerOpen
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
                title="View all turn-by-turn steps"
              >
                <ListOrdered className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                <span>Steps</span>
              </button>

              {!followCamera && (
                <button
                  type="button"
                  onClick={handleRecenterNavigation}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-100 px-2.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-200 sm:px-2 sm:py-1.5 sm:text-[11px]"
                  title="Re-center on live route"
                >
                  <Compass className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  <span>Re-center</span>
                </button>
              )}

              <button
                type="button"
                onClick={onStopNavigation}
                className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 sm:px-2.5 sm:py-1.5 sm:text-[11px]"
              >
                Exit
              </button>
            </div>
          ) : (
            onSpeakStep && (
              <button
                type="button"
                onClick={() => onSpeakStep(currentStep.text)}
                className="rounded-lg bg-blue-50 p-2 text-campus-blue hover:bg-blue-100 sm:p-1.5"
                title="Speak route preview"
                aria-label="Speak route preview"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
};
