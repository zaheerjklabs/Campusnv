import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Globe, GraduationCap, ShieldCheck } from 'lucide-react';
import { findRouteAStar, type RoutePathResult } from '../../algorithms/astar';
import {
  buildTurnInstructions,
  type RouteStepInstruction,
} from '../../algorithms/directions';
import { CampusMap } from '../../components/Map/CampusMap';
import { Sidebar } from '../../components/Navigation/Sidebar';
import { VoiceAssistantPanel } from '../../components/Voice/VoiceAssistantPanel';
import { requestSingleGpsPosition } from '../../services/gps';
import {
  buildCampusNavigationGraph,
  deleteStoredLocation,
  getGraphNodeIdForLocation,
  loadStoredCustomEdges,
  loadStoredLocations,
  upsertStoredLocation,
} from '../../services/campusStore';
import {
  createCustomCampusLocation,
  fetchLiveOsmFeaturesInCampus,
  reverseGeocodePoint,
  type LiveCampusFeed,
  type LiveReverseGeoResult,
} from '../../services/liveGeo';
import {
  SUPPORTED_LANGUAGES,
  speakInstruction,
  startVoiceRecognition,
  stopSpeaking,
} from '../../services/voice';
import type {
  CampusLocation,
  GpsPosition,
  LanguageCode,
  LocationCategory,
  NavigationEdge,
} from '../../types/campus';

export const HomePage: React.FC = () => {
  const [locations, setLocations] = useState<CampusLocation[]>(loadStoredLocations);
  const [customEdges] = useState<NavigationEdge[]>(loadStoredCustomEdges);

  const [searchQuery, setSearchQuery] = useState('');
  const [startLocationId, setStartLocationId] = useState<string>(
    () => loadStoredLocations()[0]?.id ?? 'shetty-inst-ave'
  );
  const [destinationId, setDestinationId] = useState<string>(
    () => loadStoredLocations()[2]?.id ?? loadStoredLocations()[0]?.id ?? 'main-building'
  );
  const [isNavigating, setIsNavigating] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [liveLabelsEnabled, setLiveLabelsEnabled] = useState(true);
  const [gpsPosition, setGpsPosition] = useState<GpsPosition | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [liveFeed, setLiveFeed] = useState<LiveCampusFeed>({
    campusSummary: null,
    osmFeatures: [],
    status: 'idle',
    message: null,
  });

  const [inspectedPoint, setInspectedPoint] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [inspectedGeo, setInspectedGeo] = useState<LiveReverseGeoResult | null>(null);
  const [inspectingGeo, setInspectingGeo] = useState(false);

  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [lastTranscript, setLastTranscript] = useState<string | null>(null);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const stopListeningRef = useRef<(() => void) | null>(null);
  const inspectAbortRef = useRef<AbortController | null>(null);

  const { nodes: graphNodes, edges: graphEdges } = useMemo(
    () => buildCampusNavigationGraph(locations, customEdges),
    [locations, customEdges]
  );

  const refreshLiveGeoFeed = useCallback(async () => {
    setLiveFeed((prev) => ({
      ...prev,
      status: 'loading',
      message: 'Fetching live satellite address & OpenStreetMap features...',
    }));

    let campusSummary: LiveReverseGeoResult | null = null;
    try {
      campusSummary = await reverseGeocodePoint(17.288552, 76.867843);
    } catch {
      // Keep graceful fallback message
    }

    let osmFeatures = liveFeed.osmFeatures;
    let osmNote: string | null = null;
    try {
      osmFeatures = await fetchLiveOsmFeaturesInCampus(6000);
    } catch {
      osmNote = 'Live Overpass API timed out; showing Nominatim + Satellite labels.';
    }

    setLiveFeed({
      campusSummary,
      osmFeatures,
      status: campusSummary ? 'success' : 'error',
      message:
        osmNote ??
        (campusSummary
          ? null
          : 'Could not reach live geocoding service. Check internet connection.'),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void refreshLiveGeoFeed();
  }, [refreshLiveGeoFeed]);

  const computeRoute = useCallback(
    (startId: string, destId: string): RoutePathResult | null => {
      const startNodeId = getGraphNodeIdForLocation(startId);
      const goalNodeId = getGraphNodeIdForLocation(destId);
      return findRouteAStar(graphNodes, graphEdges, startNodeId, goalNodeId);
    },
    [graphNodes, graphEdges]
  );

  const activeRoute: RoutePathResult | null = useMemo(() => {
    if (!isNavigating) return null;
    return computeRoute(startLocationId, destinationId);
  }, [isNavigating, startLocationId, destinationId, computeRoute]);

  const routeSteps: RouteStepInstruction[] = useMemo(() => {
    if (!activeRoute?.found) return [];
    const nodeMap = new Map(graphNodes.map((n) => [n.id, n]));
    const orderedNodes = activeRoute.nodeIds
      .map((id) => nodeMap.get(id))
      .filter((n): n is NonNullable<typeof n> => Boolean(n));
    return buildTurnInstructions(orderedNodes, language);
  }, [activeRoute, graphNodes, language]);

  const speakIfEnabled = (text: string) => {
    if (!voiceEnabled || !text) return;
    speakInstruction(text, language);
  };

  const handleStartNavigation = (customDestId?: string) => {
    const targetDest = customDestId ?? destinationId;
    if (customDestId) setDestinationId(customDestId);
    setIsNavigating(true);
    setVoiceFeedback(null);

    const route = computeRoute(startLocationId, targetDest);
    if (route?.found) {
      const nodeMap = new Map(graphNodes.map((n) => [n.id, n]));
      const ordered = route.nodeIds
        .map((id) => nodeMap.get(id))
        .filter((n): n is NonNullable<typeof n> => Boolean(n));
      const steps = buildTurnInstructions(ordered, language);
      const firstGuidance = steps[1]?.text ?? steps[0]?.text ?? '';
      speakIfEnabled(firstGuidance);
    }
  };

  const handleStopNavigation = () => {
    setIsNavigating(false);
    stopSpeaking();
  };

  const handleSelectLocation = (loc: CampusLocation) => {
    setDestinationId(loc.id);
    handleStartNavigation(loc.id);
  };

  const handleInspectMapPoint = async (latitude: number, longitude: number) => {
    inspectAbortRef.current?.abort();
    const controller = new AbortController();
    inspectAbortRef.current = controller;

    setInspectedPoint({ latitude, longitude });
    setInspectedGeo(null);
    setInspectingGeo(true);

    try {
      const geo = await reverseGeocodePoint(latitude, longitude, controller.signal);
      setInspectedGeo(geo);
    } catch {
      if (!controller.signal.aborted) {
        setInspectedGeo(null);
      }
    } finally {
      if (!controller.signal.aborted) {
        setInspectingGeo(false);
      }
    }
  };

  const handleSaveInspectedLocation = (params: {
    name: string;
    category: LocationCategory;
    floor: string;
  }) => {
    if (!inspectedPoint) return;
    const newLoc = createCustomCampusLocation({
      ...params,
      latitude: inspectedPoint.latitude,
      longitude: inspectedPoint.longitude,
      description: inspectedGeo?.displayName,
    });
    const updated = upsertStoredLocation(newLoc);
    setLocations(updated);
    setDestinationId(newLoc.id);
    setInspectedPoint(null);
    setInspectedGeo(null);
  };

  const handleRemoveCustomLocation = (id: string) => {
    const updated = deleteStoredLocation(id);
    setLocations(updated);
    if (destinationId === id) {
      setDestinationId(updated[0]?.id ?? 'main-building');
      setIsNavigating(false);
    }
  };

  const handleRequestGps = async () => {
    setGpsError(null);
    try {
      const pos = await requestSingleGpsPosition();
      setGpsPosition(pos);
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Unable to retrieve GPS position.';
      setGpsError(message);
    }
  };

  const handleToggleListening = () => {
    if (isListening) {
      stopListeningRef.current?.();
      setIsListening(false);
      return;
    }

    setVoiceFeedback(null);
    setIsListening(true);
    stopListeningRef.current = startVoiceRecognition(language, {
      onTranscript: (text) => {
        setLastTranscript(text);
        const cleaned = text
          .toLowerCase()
          .replace(/^(navigate to|take me to|go to|find|show)\s+/i, '')
          .trim();

        const exact = locations.find(
          (loc) =>
            loc.name.toLowerCase() === cleaned ||
            loc.aliases.some((a) => a.toLowerCase() === cleaned)
        );
        const fuzzy =
          exact ??
          locations.find(
            (loc) =>
              loc.name.toLowerCase().includes(cleaned) ||
              cleaned.includes(loc.name.toLowerCase()) ||
              loc.aliases.some((a) => cleaned.includes(a))
          );

        if (fuzzy) {
          handleStartNavigation(fuzzy.id);
        } else if (text.toLowerCase().includes('stop')) {
          handleStopNavigation();
        } else {
          setVoiceFeedback(
            `No registered campus location matched "${text}". Add it in Admin or click the satellite map.`
          );
        }
      },
      onError: (msg) => setVoiceFeedback(msg),
      onEnd: () => setIsListening(false),
    });
  };

  const handleRepeatInstruction = () => {
    const text = routeSteps[1]?.text ?? routeSteps[0]?.text;
    if (text) {
      speakInstruction(text, language);
    } else {
      setVoiceFeedback('Start navigation first to hear turn-by-turn guidance.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-blue-50/40 to-slate-100 p-2 sm:p-4">
      <div className="mx-auto flex max-w-[1380px] flex-col gap-4">
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-4 py-2.5 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-campus-blue text-white shadow">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-bold tracking-tight">
                  <span>CampusNav</span>
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
                    Kusnur
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Shetty Institute of Technology · Live Satellite Campus Navigation
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs">
                <Globe className="h-3.5 w-3.5 text-sky-400" />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="bg-transparent text-xs font-medium text-white focus:outline-none"
                  aria-label="Select navigation language"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option
                      key={lang.code}
                      value={lang.code}
                      className="bg-slate-900 text-white"
                    >
                      {lang.nativeName} ({lang.name})
                    </option>
                  ))}
                </select>
              </div>

              <Link
                to="/explore"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
              >
                <Compass className="h-3.5 w-3.5 text-sky-400" />
                <span className="hidden sm:inline">Explore</span>
              </Link>

              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg bg-campus-blue px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-campus-blueDark"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin</span>
              </Link>
            </div>
          </header>

          <div className="flex flex-col lg:h-[580px] lg:flex-row">
            <div className="order-2 lg:order-1 lg:h-full">
              <Sidebar
                locations={locations}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                startLocationId={startLocationId}
                onChangeStartLocation={setStartLocationId}
                destinationId={destinationId}
                onChangeDestination={setDestinationId}
                isNavigating={isNavigating}
                onStartNavigation={() => handleStartNavigation()}
                onStopNavigation={handleStopNavigation}
                onTriggerVoiceSearch={handleToggleListening}
                onPickLocationCard={handleSelectLocation}
                onRemoveCustomLocation={handleRemoveCustomLocation}
                liveFeed={liveFeed}
                onRefreshLiveFeed={() => void refreshLiveGeoFeed()}
              />
            </div>

            <div className="order-1 aspect-[16/9] w-full lg:order-2 lg:aspect-auto lg:h-full lg:flex-1">
              <CampusMap
                locations={locations}
                liveOsmFeatures={liveFeed.osmFeatures}
                liveLabelsEnabled={liveLabelsEnabled}
                onToggleLiveLabels={() => setLiveLabelsEnabled((prev) => !prev)}
                gpsPosition={gpsPosition}
                gpsError={gpsError}
                onRequestGps={handleRequestGps}
                selectedDestinationId={destinationId}
                onSelectLocation={handleSelectLocation}
                activeRoute={activeRoute}
                routeSteps={routeSteps}
                onSpeakStep={speakIfEnabled}
                inspectedPoint={inspectedPoint}
                inspectedGeo={inspectedGeo}
                inspectingGeo={inspectingGeo}
                onInspectMapPoint={(lat, lng) => void handleInspectMapPoint(lat, lng)}
                onClearInspectedPoint={() => {
                  setInspectedPoint(null);
                  setInspectedGeo(null);
                }}
                onSaveInspectedLocation={handleSaveInspectedLocation}
              />
            </div>
          </div>
        </div>

        <div>
          <VoiceAssistantPanel
            activeRoute={activeRoute}
            routeSteps={routeSteps}
            isListening={isListening}
            voiceEnabled={voiceEnabled}
            lastTranscript={lastTranscript}
            voiceFeedback={voiceFeedback}
            onToggleListening={handleToggleListening}
            onToggleVoiceEnabled={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next) stopSpeaking();
            }}
            onRepeatInstruction={handleRepeatInstruction}
          />
        </div>
      </div>
    </div>
  );
};
