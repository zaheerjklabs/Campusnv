import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as turf from '@turf/turf';
import { Compass, Globe, GraduationCap, ShieldCheck } from 'lucide-react';
import { findRouteAStar, type RoutePathResult } from '../../algorithms/astar';
import {
  buildTurnInstructions,
  evaluateNavigationProgress,
  type RouteStepInstruction,
} from '../../algorithms/directions';
import { CampusMap } from '../../components/Map/CampusMap';
import {
  LIVE_GPS_START_ID,
  Sidebar,
  type LocationPermissionState,
  type MobileSheetMode,
} from '../../components/Navigation/Sidebar';
import { VoiceAssistantPanel } from '../../components/Voice/VoiceAssistantPanel';
import {
  findNearestCampusNode,
  isGeolocationSupported,
  requestSingleGpsPosition,
  watchGpsPosition,
} from '../../services/gps';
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
  formatLiveNavigationCallout,
  parseVoiceCommand,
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
  const [mobileSheetMode, setMobileSheetMode] =
    useState<MobileSheetMode>('planner');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [liveLabelsEnabled, setLiveLabelsEnabled] = useState(true);
  const [gpsPosition, setGpsPosition] = useState<GpsPosition | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locationPermissionState, setLocationPermissionState] =
    useState<LocationPermissionState>('idle');

  const [activeStepIndex, setActiveStepIndex] = useState(1);
  const [distanceToNextTurnMeters, setDistanceToNextTurnMeters] = useState<
    number | null
  >(null);
  const [remainingDistanceMeters, setRemainingDistanceMeters] = useState<
    number | null
  >(null);
  const [remainingEtaMinutes, setRemainingEtaMinutes] = useState<number | null>(
    null
  );
  const [liveAnnouncementText, setLiveAnnouncementText] = useState<string | null>(
    null
  );
  const [isSimulatingWalk, setIsSimulatingWalk] = useState(false);
  const [simulatedPosition, setSimulatedPosition] = useState<{
    latitude: number;
    longitude: number;
    heading: number | null;
  } | null>(null);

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
  const gpsWatchStopRef = useRef<(() => void) | null>(null);
  const userPickedStartRef = useRef(false);
  const announcedKeysRef = useRef<Set<string>>(new Set());
  const simDistanceRef = useRef(0);

  const { nodes: graphNodes, edges: graphEdges } = useMemo(
    () => buildCampusNavigationGraph(locations, customEdges),
    [locations, customEdges]
  );

  const gpsNearest = useMemo(() => {
    if (!gpsPosition) return null;
    return findNearestCampusNode(
      gpsPosition.latitude,
      gpsPosition.longitude,
      graphNodes
    );
  }, [gpsPosition, graphNodes]);

  const gpsDistanceFromCampusMeters = gpsNearest?.distanceMeters ?? null;

  const startLiveGpsWatch = useCallback(() => {
    gpsWatchStopRef.current?.();
    gpsWatchStopRef.current = watchGpsPosition({
      onUpdate: (pos) => {
        setGpsPosition(pos);
        setGpsError(null);
        setLocationPermissionState('granted');
        if (!userPickedStartRef.current) {
          setStartLocationId(LIVE_GPS_START_ID);
        }
      },
      onError: (code, message) => {
        if (code === 'permission_denied') {
          setLocationPermissionState('denied');
        } else if (code === 'unsupported') {
          setLocationPermissionState('unavailable');
        }
        setGpsError(message);
      },
    });
  }, []);

  const handleRequestGps = useCallback(async () => {
    if (!isGeolocationSupported()) {
      setLocationPermissionState('unavailable');
      setGpsError('Geolocation is not supported by this browser. Select a From location manually.');
      return;
    }

    setGpsError(null);
    setLocationPermissionState((prev) => (prev === 'granted' ? 'granted' : 'requesting'));

    try {
      const pos = await requestSingleGpsPosition();
      setGpsPosition(pos);
      setLocationPermissionState('granted');
      if (!userPickedStartRef.current) {
        setStartLocationId(LIVE_GPS_START_ID);
      }
      startLiveGpsWatch();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : 'unknown';
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Unable to retrieve GPS position.';
      if (code === 'permission_denied') {
        setLocationPermissionState('denied');
      } else if (code === 'unsupported') {
        setLocationPermissionState('unavailable');
      } else {
        setLocationPermissionState((prev) => (prev === 'granted' ? 'granted' : 'denied'));
      }
      setGpsError(message);
    }
  }, [startLiveGpsWatch]);

  // Ask for location access automatically as the user enters the website
  useEffect(() => {
    void handleRequestGps();
    return () => {
      gpsWatchStopRef.current?.();
    };
  }, [handleRequestGps]);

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

  const resolveStartNodeId = useCallback(
    (startId: string): string => {
      if (startId === LIVE_GPS_START_ID) {
        if (gpsNearest && gpsNearest.distanceMeters <= 300) {
          return gpsNearest.node.id;
        }
        return getGraphNodeIdForLocation('shetty-inst-ave');
      }
      return getGraphNodeIdForLocation(startId);
    },
    [gpsNearest]
  );

  const computeRoute = useCallback(
    (startId: string, destId: string): RoutePathResult | null => {
      const startNodeId = resolveStartNodeId(startId);
      const goalNodeId = getGraphNodeIdForLocation(destId);
      const result = findRouteAStar(graphNodes, graphEdges, startNodeId, goalNodeId);

      if (
        result.found &&
        startId === LIVE_GPS_START_ID &&
        gpsPosition &&
        gpsNearest &&
        gpsNearest.distanceMeters <= 300 &&
        gpsNearest.distanceMeters > 4
      ) {
        return {
          ...result,
          totalDistanceMeters: result.totalDistanceMeters + gpsNearest.distanceMeters,
          geometry: [
            [gpsPosition.longitude, gpsPosition.latitude],
            ...result.geometry,
          ],
        };
      }
      return result;
    },
    [graphNodes, graphEdges, resolveStartNodeId, gpsPosition, gpsNearest]
  );

  const activeRoute: RoutePathResult | null = useMemo(
    () => computeRoute(startLocationId, destinationId),
    [startLocationId, destinationId, computeRoute]
  );

  const routeSteps: RouteStepInstruction[] = useMemo(() => {
    if (!activeRoute?.found) return [];
    const nodeMap = new Map(graphNodes.map((n) => [n.id, n]));
    const orderedNodes = activeRoute.nodeIds
      .map((id) => nodeMap.get(id))
      .filter((n): n is NonNullable<typeof n> => Boolean(n));
    return buildTurnInstructions(orderedNodes, language);
  }, [activeRoute, graphNodes, language]);

  const destinationLocation = useMemo(
    () => locations.find((l) => l.id === destinationId) ?? null,
    [locations, destinationId]
  );

  const speakIfEnabled = useCallback(
    (text: string) => {
      if (!voiceEnabled || !text) return;
      speakInstruction(text, language);
    },
    [voiceEnabled, language]
  );

  const handleStartNavigation = useCallback(
    (customDestId?: string, customStartId?: string) => {
      const targetStart = customStartId ?? startLocationId;
      const targetDest = customDestId ?? destinationId;
      if (customStartId) {
        userPickedStartRef.current = customStartId !== LIVE_GPS_START_ID;
        setStartLocationId(customStartId);
      }
      if (customDestId) setDestinationId(customDestId);

      announcedKeysRef.current.clear();
      simDistanceRef.current = 0;
      setIsSimulatingWalk(false);
      setSimulatedPosition(null);
      setIsNavigating(true);
      setMobileSheetMode('collapsed');
      setVoiceFeedback(null);

      const route = computeRoute(targetStart, targetDest);
      if (route?.found) {
        const nodeMap = new Map(graphNodes.map((n) => [n.id, n]));
        const ordered = route.nodeIds
          .map((id) => nodeMap.get(id))
          .filter((n): n is NonNullable<typeof n> => Boolean(n));
        const steps = buildTurnInstructions(ordered, language);
        const initialIdx = steps.length > 1 ? 1 : 0;
        setActiveStepIndex(initialIdx);
        setRemainingDistanceMeters(route.totalDistanceMeters);
        setRemainingEtaMinutes(Math.max(1, Math.round(route.totalDistanceMeters / 75)));

        const nextTurn = steps[initialIdx];
        setDistanceToNextTurnMeters(nextTurn?.distanceMeters ?? 0);

        const destName =
          locations.find((l) => l.id === targetDest)?.name ??
          ordered[ordered.length - 1]?.name ??
          'Destination';
        const overview = formatLiveNavigationCallout({
          type: 'start',
          phase: 'overview',
          language,
          targetLabel: destName,
          totalDistanceMeters: route.totalDistanceMeters,
        });

        let firstCue = '';
        if (nextTurn) {
          const dist = nextTurn.distanceMeters;
          if (nextTurn.type === 'arrive' && dist === 0) {
            firstCue = formatLiveNavigationCallout({
              type: 'arrive',
              phase: 'arrive',
              language,
              targetLabel: destName,
            });
          } else {
            const phase = dist >= 65 ? 'ahead' : dist > 12 ? 'approach' : 'now';
            firstCue = formatLiveNavigationCallout({
              type: nextTurn.type,
              phase,
              language,
              distanceMeters: dist,
              targetLabel: nextTurn.targetName,
            });
          }
        }

        const fullAnnouncement = [overview, firstCue].filter(Boolean).join(' ');
        setLiveAnnouncementText(fullAnnouncement);
        speakIfEnabled(fullAnnouncement);
      }
    },
    [
      startLocationId,
      destinationId,
      computeRoute,
      graphNodes,
      language,
      locations,
      speakIfEnabled,
    ]
  );

  const handleStopNavigation = useCallback(() => {
    setIsNavigating(false);
    setMobileSheetMode('planner');
    setIsSimulatingWalk(false);
    setSimulatedPosition(null);
    setLiveAnnouncementText(null);
    setDistanceToNextTurnMeters(null);
    setRemainingDistanceMeters(null);
    setRemainingEtaMinutes(null);
    announcedKeysRef.current.clear();
    stopSpeaking();
  }, []);

  // Evaluate live GPS or simulated walk progress for Google Maps-style callouts
  useEffect(() => {
    if (!isNavigating || !activeRoute?.found || routeSteps.length === 0) return;

    const trackedPos = simulatedPosition
      ? simulatedPosition
      : gpsPosition &&
          gpsDistanceFromCampusMeters !== null &&
          gpsDistanceFromCampusMeters <= 300
        ? gpsPosition
        : null;

    if (!trackedPos) return;

    const progress = evaluateNavigationProgress({
      steps: routeSteps,
      routeGeometry: activeRoute.geometry,
      latitude: trackedPos.latitude,
      longitude: trackedPos.longitude,
      currentStepIndex: activeStepIndex,
      announcedKeys: announcedKeysRef.current,
      language,
    });

    if (progress.activeStepIndex !== activeStepIndex) {
      setActiveStepIndex(progress.activeStepIndex);
    }
    setDistanceToNextTurnMeters(progress.distanceToNextTurnMeters);
    setRemainingDistanceMeters(progress.remainingDistanceMeters);
    setRemainingEtaMinutes(progress.etaMinutes);

    if (progress.announcement) {
      announcedKeysRef.current.add(progress.announcement.key);
      setLiveAnnouncementText(progress.announcement.text);
      speakIfEnabled(progress.announcement.text);
    }

    // Automatic off-route rerouting when using real live GPS on campus
    if (progress.shouldReroute && !isSimulatingWalk && gpsNearest) {
      const rerouted = findRouteAStar(
        graphNodes,
        graphEdges,
        gpsNearest.node.id,
        getGraphNodeIdForLocation(destinationId)
      );
      if (rerouted.found) {
        announcedKeysRef.current.clear();
        setActiveStepIndex(rerouted.nodeIds.length > 1 ? 1 : 0);
      }
    }

    if (progress.arrived && isSimulatingWalk) {
      setIsSimulatingWalk(false);
    }
  }, [
    isNavigating,
    activeRoute,
    routeSteps,
    simulatedPosition,
    gpsPosition,
    gpsDistanceFromCampusMeters,
    activeStepIndex,
    language,
    speakIfEnabled,
    isSimulatingWalk,
    gpsNearest,
    graphNodes,
    graphEdges,
    destinationId,
  ]);

  // Smooth simulated walking timer along route polyline
  useEffect(() => {
    if (!isNavigating || !isSimulatingWalk || !activeRoute?.found) return;
    if (activeRoute.geometry.length < 2) return;

    const line = turf.lineString(activeRoute.geometry);
    const totalLenMeters = turf.length(line, { units: 'meters' });
    if (totalLenMeters <= 0) return;

    const intervalId = window.setInterval(() => {
      const nextDist = Math.min(totalLenMeters, simDistanceRef.current + 3);
      simDistanceRef.current = nextDist;

      const pt = turf.along(line, nextDist, { units: 'meters' });
      const aheadPt = turf.along(
        line,
        Math.min(totalLenMeters, nextDist + 4),
        { units: 'meters' }
      );
      const heading =
        nextDist < totalLenMeters
          ? turf.bearing(pt, aheadPt)
          : null;

      setSimulatedPosition({
        longitude: pt.geometry.coordinates[0],
        latitude: pt.geometry.coordinates[1],
        heading,
      });

      if (nextDist >= totalLenMeters) {
        window.clearInterval(intervalId);
      }
    }, 450);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isNavigating, isSimulatingWalk, activeRoute]);

  const handleToggleSimulateWalk = () => {
    if (!activeRoute?.found || activeRoute.geometry.length < 2) return;
    if (isSimulatingWalk) {
      setIsSimulatingWalk(false);
      return;
    }

    announcedKeysRef.current.clear();
    simDistanceRef.current = 0;
    const [startLng, startLat] = activeRoute.geometry[0];
    setActiveStepIndex(routeSteps.length > 1 ? 1 : 0);
    setSimulatedPosition({
      latitude: startLat,
      longitude: startLng,
      heading: routeSteps[0]?.bearing ?? 90,
    });
    setIsSimulatingWalk(true);
  };

  const announceStepAtIndex = (idx: number) => {
    const step = routeSteps[idx];
    if (!step) return;

    let remMeters = 0;
    for (let i = idx; i < routeSteps.length; i++) {
      remMeters += routeSteps[i].distanceMeters;
    }
    setActiveStepIndex(idx);
    setDistanceToNextTurnMeters(step.distanceMeters);
    setRemainingDistanceMeters(step.type === 'arrive' ? 0 : remMeters);
    setRemainingEtaMinutes(
      step.type === 'arrive' ? 0 : Math.max(1, Math.round(remMeters / 75))
    );

    const phase =
      step.type === 'arrive'
        ? 'arrive'
        : step.distanceMeters >= 65
          ? 'ahead'
          : step.distanceMeters > 12
            ? 'approach'
            : 'now';
    const text = formatLiveNavigationCallout({
      type: step.type,
      phase,
      language,
      distanceMeters: step.distanceMeters,
      targetLabel: step.targetName,
    });
    setLiveAnnouncementText(text);
    speakIfEnabled(text);
  };

  const handleAdvanceStep = () => {
    const nextIdx = Math.min(routeSteps.length - 1, activeStepIndex + 1);
    announceStepAtIndex(nextIdx);
  };

  const handlePreviousStep = () => {
    const prevIdx = Math.max(0, activeStepIndex - 1);
    announceStepAtIndex(prevIdx);
  };

  const handleChangeStartLocation = (id: string) => {
    userPickedStartRef.current = id !== LIVE_GPS_START_ID;
    setStartLocationId(id);
    if (isNavigating) {
      handleStartNavigation(destinationId, id);
    }
  };

  const handleChangeDestination = (id: string) => {
    setDestinationId(id);
    if (isNavigating) {
      handleStartNavigation(id, startLocationId);
    }
  };

  const handleSwapLocations = () => {
    if (startLocationId === LIVE_GPS_START_ID) return;
    userPickedStartRef.current = true;
    const prevStart = startLocationId;
    const prevDest = destinationId;
    setStartLocationId(prevDest);
    setDestinationId(prevStart);
    if (isNavigating) {
      handleStartNavigation(prevStart, prevDest);
    }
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
        const command = parseVoiceCommand(text, locations);
        switch (command.kind) {
          case 'route_from_to':
            handleStartNavigation(command.toLocation.id, command.fromLocation.id);
            break;
          case 'navigate_to':
            handleStartNavigation(command.location.id);
            break;
          case 'stop':
            handleStopNavigation();
            break;
          case 'next_step':
            if (isNavigating) {
              handleAdvanceStep();
            } else {
              handleStartNavigation();
            }
            break;
          case 'repeat': {
            const msg =
              liveAnnouncementText ??
              routeSteps[activeStepIndex]?.text ??
              routeSteps[1]?.text ??
              routeSteps[0]?.text;
            if (msg) speakInstruction(msg, language);
            break;
          }
          case 'mute':
            setVoiceEnabled(false);
            stopSpeaking();
            break;
          case 'unmute':
            setVoiceEnabled(true);
            break;
          case 'recenter':
            void handleRequestGps();
            break;
          default:
            setVoiceFeedback(
              `No registered campus location matched "${text}". Try "Take me to Canteen" or "From Gate to Office".`
            );
            break;
        }
      },
      onError: (msg) => setVoiceFeedback(msg),
      onEnd: () => setIsListening(false),
    });
  };

  const handleRepeatInstruction = () => {
    const text =
      liveAnnouncementText ??
      routeSteps[activeStepIndex]?.text ??
      routeSteps[1]?.text ??
      routeSteps[0]?.text;
    if (text) {
      speakInstruction(text, language);
    } else {
      setVoiceFeedback('Start navigation first to hear turn-by-turn guidance.');
    }
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-900 lg:block lg:h-auto lg:min-h-screen lg:bg-gradient-to-b lg:from-slate-100 lg:via-blue-50/40 lg:to-slate-100 lg:p-4">
      <div className="flex min-h-0 flex-1 flex-col lg:mx-auto lg:max-w-[1380px] lg:gap-4">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white lg:rounded-2xl lg:border lg:border-slate-200/90 lg:shadow-2xl">
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-3 py-2 text-white sm:px-4 sm:py-2.5">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-campus-blue text-white shadow">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-bold tracking-tight">
                  <span className="truncate">CampusNav</span>
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
                    Kusnur
                  </span>
                </div>
                <p className="hidden truncate text-[11px] text-slate-400 sm:block">
                  Shetty Institute of Technology · Live Satellite Campus Navigation
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-xs sm:gap-1.5 sm:px-2.5">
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
                      {lang.nativeName}
                    </option>
                  ))}
                </select>
              </div>

              <Link
                to="/explore"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 sm:px-2.5"
                title="Explore campus photos"
              >
                <Compass className="h-3.5 w-3.5 text-sky-400" />
                <span className="hidden sm:inline">Explore</span>
              </Link>

              <Link
                to="/admin"
                className="inline-flex items-center gap-1 rounded-lg bg-campus-blue px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-campus-blueDark"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin</span>
              </Link>
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col lg:h-[610px] lg:flex-none lg:flex-row">
            <div className="order-2 shrink-0 lg:order-1 lg:h-full">
              <Sidebar
                locations={locations}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                startLocationId={startLocationId}
                onChangeStartLocation={handleChangeStartLocation}
                destinationId={destinationId}
                onChangeDestination={handleChangeDestination}
                onSwapLocations={handleSwapLocations}
                previewRoute={activeRoute}
                gpsPosition={gpsPosition}
                gpsDistanceFromCampusMeters={gpsDistanceFromCampusMeters}
                locationPermissionState={locationPermissionState}
                onRequestLocationAccess={() => void handleRequestGps()}
                isNavigating={isNavigating}
                isListening={isListening}
                lastTranscript={lastTranscript}
                voiceFeedback={voiceFeedback}
                mobileSheetMode={mobileSheetMode}
                onChangeMobileSheetMode={setMobileSheetMode}
                onStartNavigation={() => handleStartNavigation()}
                onStopNavigation={handleStopNavigation}
                onTriggerVoiceSearch={handleToggleListening}
                onPickLocationCard={handleSelectLocation}
                onRemoveCustomLocation={handleRemoveCustomLocation}
                liveFeed={liveFeed}
                onRefreshLiveFeed={() => void refreshLiveGeoFeed()}
              />
            </div>

            <div className="order-1 min-h-0 flex-1 w-full lg:order-2 lg:h-full">
              <CampusMap
                locations={locations}
                liveOsmFeatures={liveFeed.osmFeatures}
                liveLabelsEnabled={liveLabelsEnabled}
                onToggleLiveLabels={() => setLiveLabelsEnabled((prev) => !prev)}
                gpsPosition={gpsPosition}
                gpsError={gpsError}
                locationPermissionState={locationPermissionState}
                onRequestGps={() => void handleRequestGps()}
                selectedDestinationId={destinationId}
                destinationName={destinationLocation?.name ?? 'Destination'}
                onSelectLocation={handleSelectLocation}
                isNavigating={isNavigating}
                activeRoute={activeRoute}
                routeSteps={routeSteps}
                activeStepIndex={activeStepIndex}
                distanceToNextTurnMeters={distanceToNextTurnMeters}
                remainingDistanceMeters={remainingDistanceMeters}
                remainingEtaMinutes={remainingEtaMinutes}
                liveAnnouncementText={liveAnnouncementText}
                voiceEnabled={voiceEnabled}
                onToggleVoiceEnabled={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next) stopSpeaking();
                }}
                onStopNavigation={handleStopNavigation}
                onAdvanceStep={handleAdvanceStep}
                onPreviousStep={handlePreviousStep}
                isSimulatingWalk={isSimulatingWalk}
                onToggleSimulateWalk={handleToggleSimulateWalk}
                simulatedPosition={simulatedPosition}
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

        <div className="hidden lg:block">
          <VoiceAssistantPanel
            activeRoute={activeRoute}
            routeSteps={routeSteps}
            activeStepIndex={activeStepIndex}
            liveAnnouncementText={liveAnnouncementText}
            distanceToNextTurnMeters={distanceToNextTurnMeters}
            remainingDistanceMeters={remainingDistanceMeters}
            remainingEtaMinutes={remainingEtaMinutes}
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
