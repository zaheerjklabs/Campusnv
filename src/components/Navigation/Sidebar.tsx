import React from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Flag,
  LocateFixed,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  Play,
  RefreshCw,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import { LOCATION_THUMBNAILS } from '../../data/campusLocations';
import type { RoutePathResult } from '../../algorithms/astar';
import type { LiveCampusFeed } from '../../services/liveGeo';
import type { CampusLocation, GpsPosition } from '../../types/campus';

export const LIVE_GPS_START_ID = '__live_gps__';

export type LocationPermissionState =
  | 'idle'
  | 'requesting'
  | 'granted'
  | 'denied'
  | 'unavailable';

export type MobileSheetMode = 'collapsed' | 'planner' | 'expanded';

interface SidebarProps {
  locations: CampusLocation[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  startLocationId: string;
  onChangeStartLocation: (id: string) => void;
  destinationId: string;
  onChangeDestination: (id: string) => void;
  onSwapLocations: () => void;
  previewRoute: RoutePathResult | null;
  gpsPosition: GpsPosition | null;
  gpsDistanceFromCampusMeters: number | null;
  locationPermissionState: LocationPermissionState;
  onRequestLocationAccess: () => void;
  isNavigating: boolean;
  isListening: boolean;
  lastTranscript: string | null;
  voiceFeedback: string | null;
  mobileSheetMode: MobileSheetMode;
  onChangeMobileSheetMode: (mode: MobileSheetMode) => void;
  onStartNavigation: () => void;
  onStopNavigation: () => void;
  onTriggerVoiceSearch: () => void;
  onPickLocationCard: (loc: CampusLocation) => void;
  onRemoveCustomLocation: (id: string) => void;
  liveFeed: LiveCampusFeed;
  onRefreshLiveFeed: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  locations,
  searchQuery,
  onSearchChange,
  startLocationId,
  onChangeStartLocation,
  destinationId,
  onChangeDestination,
  onSwapLocations,
  previewRoute,
  gpsPosition,
  gpsDistanceFromCampusMeters,
  locationPermissionState,
  onRequestLocationAccess,
  isNavigating,
  isListening,
  lastTranscript,
  voiceFeedback,
  mobileSheetMode,
  onChangeMobileSheetMode,
  onStartNavigation,
  onStopNavigation,
  onTriggerVoiceSearch,
  onPickLocationCard,
  onRemoveCustomLocation,
  liveFeed,
  onRefreshLiveFeed,
}) => {
  const q = searchQuery.trim().toLowerCase();
  const filteredLocations = q
    ? locations.filter(
        (loc) =>
          loc.name.toLowerCase().includes(q) ||
          loc.buildingName?.toLowerCase().includes(q) ||
          loc.roomNumber?.toLowerCase().includes(q) ||
          loc.description?.toLowerCase().includes(q) ||
          loc.aliases.some((a) => a.toLowerCase().includes(q))
      )
    : locations;

  const previewMinutes = previewRoute?.found
    ? Math.max(1, Math.round(previewRoute.totalDistanceMeters / 75))
    : null;

  const isCollapsedMobile = mobileSheetMode === 'collapsed';
  const isExpandedMobile = mobileSheetMode === 'expanded';

  const cycleSheetMode = () => {
    if (mobileSheetMode === 'collapsed') {
      onChangeMobileSheetMode('planner');
    } else if (mobileSheetMode === 'planner') {
      onChangeMobileSheetMode('expanded');
    } else {
      onChangeMobileSheetMode('collapsed');
    }
  };

  return (
    <aside className="safe-bottom flex w-full shrink-0 flex-col rounded-t-2xl border-t border-slate-200 bg-white shadow-[0_-8px_30px_rgba(15,23,42,0.16)] lg:h-full lg:w-[340px] lg:rounded-none lg:border-r lg:border-t-0 lg:shadow-none">
      {/* Mobile Bottom-Sheet Handle & Quick Voice Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 lg:hidden">
        <button
          type="button"
          onClick={cycleSheetMode}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          aria-label="Toggle route planner and locations sheet"
        >
          <span className="h-1.5 w-8 shrink-0 rounded-full bg-slate-300" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-slate-900">
              {isNavigating
                ? 'Active Navigation · Tap for Route'
                : isExpandedMobile
                  ? `Campus Places (${filteredLocations.length})`
                  : previewRoute?.found
                    ? `Route Ready · ${previewMinutes} min (${previewRoute.totalDistanceMeters} m)`
                    : 'Plan Route & Places'}
            </div>
          </div>
          {isCollapsedMobile ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onTriggerVoiceSearch}
            className={`flex h-9 w-9 items-center justify-center rounded-full text-white shadow transition ${
              isListening
                ? 'animate-pulse bg-red-600'
                : 'bg-campus-blue hover:bg-campus-blueDark'
            }`}
            title={isListening ? 'Stop voice command' : 'Voice navigation command'}
            aria-label={isListening ? 'Stop voice command' : 'Voice navigation command'}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          {!isCollapsedMobile && (
            <button
              type="button"
              onClick={() => onChangeMobileSheetMode('collapsed')}
              className="rounded-lg bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-700"
            >
              Map
            </button>
          )}
        </div>
      </div>

      {/* Compact Mobile Voice Command Status */}
      {(isListening || voiceFeedback || lastTranscript) && (
        <div className="border-b border-slate-100 bg-blue-50/70 px-3 py-1.5 text-[11px] lg:hidden">
          {isListening ? (
            <span className="font-semibold text-red-600">
              Listening... say &ldquo;Take me to Canteen&rdquo; or &ldquo;From Gate to Office&rdquo;
            </span>
          ) : voiceFeedback ? (
            <span className="font-medium text-amber-800">{voiceFeedback}</span>
          ) : (
            <span className="font-medium text-campus-blue">
              Heard: &ldquo;{lastTranscript}&rdquo;
            </span>
          )}
        </div>
      )}

      {/* Scrollable Sheet / Desktop Sidebar Content */}
      <div
        className={`campus-scroll overflow-y-auto ${
          isCollapsedMobile
            ? 'hidden lg:block lg:flex-1'
            : isExpandedMobile
              ? 'max-h-[62dvh] lg:max-h-none lg:flex-1'
              : 'max-h-[43dvh] lg:max-h-none lg:flex-1'
        }`}
      >
        <div className="space-y-3 p-3 sm:p-4">
          {/* Search Bar */}
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (e.target.value.trim() && mobileSheetMode !== 'expanded') {
                  onChangeMobileSheetMode('expanded');
                }
              }}
              placeholder="Search Canteen, Office, CS Dept..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-11 text-base text-slate-900 placeholder-slate-400 transition focus:border-campus-blue focus:bg-white focus:outline-none sm:text-sm"
            />
            <button
              type="button"
              onClick={onTriggerVoiceSearch}
              className={`absolute right-2 rounded-lg p-1.5 transition ${
                isListening
                  ? 'bg-red-50 text-red-600'
                  : 'text-slate-500 hover:bg-blue-50 hover:text-campus-blue'
              }`}
              title="Voice search"
              aria-label="Voice search"
            >
              <Mic className="h-4 w-4" />
            </button>
          </div>

          {/* Mobile 1-Tap Quick Location Chips */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
            {locations.map((loc) => {
              const active = loc.id === destinationId;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => onPickLocationCard(loc)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-campus-blue bg-blue-50 text-campus-blue'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {loc.name}
                </button>
              );
            })}
          </div>

          {/* Route Planner Card (From -> To) */}
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <label className="flex items-center gap-3 border-b border-slate-100 px-3 py-2 pr-11 sm:py-2.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-campus-blue">
                <MapPin className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-slate-400">From</div>
                <select
                  value={startLocationId}
                  onChange={(e) => onChangeStartLocation(e.target.value)}
                  className="w-full bg-transparent text-base font-semibold text-slate-900 focus:outline-none sm:text-xs"
                  aria-label="Starting location"
                >
                  <option value={LIVE_GPS_START_ID}>
                    {gpsPosition
                      ? `Your Location (Live GPS ±${gpsPosition.accuracyMeters}m)`
                      : 'Your Location (GPS)'}
                  </option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <button
              type="button"
              onClick={onSwapLocations}
              disabled={startLocationId === LIVE_GPS_START_ID}
              title={
                startLocationId === LIVE_GPS_START_ID
                  ? 'Select a campus location in From to swap'
                  : 'Swap From and Destination'
              }
              aria-label="Swap starting location and destination"
              className="absolute right-2.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-campus-blue disabled:opacity-40"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
            </button>

            <label className="flex items-center gap-3 px-3 py-2 pr-11 sm:py-2.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <Flag className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-slate-400">
                  To (Destination)
                </div>
                <select
                  value={destinationId}
                  onChange={(e) => onChangeDestination(e.target.value)}
                  className="w-full bg-transparent text-base font-semibold text-slate-900 focus:outline-none sm:text-xs"
                  aria-label="Destination location"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            {previewRoute?.found && (
              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-3 py-1.5 text-[11px]">
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <Navigation className="h-3 w-3" />
                  {previewMinutes} min walk · {previewRoute.totalDistanceMeters} m
                </span>
                <span className="text-slate-500">
                  {previewRoute.nodeIds.length} waypoints
                </span>
              </div>
            )}
          </div>

          {/* Start / Stop Navigation Button */}
          {!isNavigating ? (
            <button
              type="button"
              onClick={onStartNavigation}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-campus-blue to-blue-600 py-3 text-sm font-semibold text-white shadow-md transition hover:from-campus-blueDark hover:to-blue-700 sm:py-2.5"
            >
              <span>Start Navigation</span>
              <Play className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onStopNavigation}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-slate-800 sm:py-2.5"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop Navigation</span>
            </button>
          )}

          {/* Mobile toggle button to expand/collapse full list */}
          <button
            type="button"
            onClick={() =>
              onChangeMobileSheetMode(isExpandedMobile ? 'planner' : 'expanded')
            }
            className="flex w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 lg:hidden"
          >
            <span>
              {isExpandedMobile
                ? 'Show Compact Planner'
                : `Browse All ${filteredLocations.length} Locations & GPS Status`}
            </span>
            {isExpandedMobile ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Detailed Info & Full Directory (always shown on Desktop, shown when expanded on Mobile) */}
          <div className={isExpandedMobile ? 'space-y-3' : 'hidden space-y-3 lg:block'}>
            {/* Live GPS Access Banner */}
            <div
              className={`rounded-xl border p-2.5 text-xs ${
                locationPermissionState === 'granted' && gpsPosition
                  ? 'border-sky-200 bg-sky-50/70'
                  : locationPermissionState === 'denied'
                    ? 'border-amber-200 bg-amber-50/80'
                    : 'border-blue-200 bg-blue-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <LocateFixed className="h-3.5 w-3.5 text-campus-blue" />
                  {locationPermissionState === 'granted' && gpsPosition
                    ? `Live GPS (±${gpsPosition.accuracyMeters} m)`
                    : locationPermissionState === 'requesting'
                      ? 'Requesting Location Access...'
                      : 'Location Access'}
                </span>
                <button
                  type="button"
                  onClick={onRequestLocationAccess}
                  className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-campus-blue shadow-sm hover:bg-blue-50"
                >
                  {locationPermissionState === 'granted' ? 'Refresh GPS' : 'Allow Location'}
                </button>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-600">
                {locationPermissionState === 'granted' && gpsPosition
                  ? gpsDistanceFromCampusMeters !== null &&
                    gpsDistanceFromCampusMeters > 300
                    ? `GPS active (${(gpsDistanceFromCampusMeters / 1000).toFixed(1)} km from campus). Routing snaps to Main Gate or pick any From location.`
                    : 'GPS locked on campus — live turn-by-turn navigation ready.'
                  : locationPermissionState === 'denied'
                    ? 'Permission denied. Allow browser location for live GPS, or pick a From location above.'
                    : locationPermissionState === 'requesting'
                      ? 'Please accept the browser location prompt for live turn-by-turn navigation.'
                      : 'Allow GPS access for Google Maps-style live turn-by-turn navigation.'}
              </p>
            </div>

            {/* Live Satellite / Nominatim Feed Banner */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-emerald-900">
                  Live Satellite &amp; Geo Data
                </span>
                <button
                  type="button"
                  onClick={onRefreshLiveFeed}
                  disabled={liveFeed.status === 'loading'}
                  className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-800 shadow-sm hover:bg-emerald-100 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${liveFeed.status === 'loading' ? 'animate-spin' : ''}`}
                  />
                  {liveFeed.status === 'loading' ? 'Fetching...' : 'Fetch Live'}
                </button>
              </div>
              {liveFeed.campusSummary ? (
                <p className="mt-1 text-[11px] leading-snug text-emerald-950">
                  {liveFeed.campusSummary.road || liveFeed.campusSummary.primaryName} ·{' '}
                  {[
                    liveFeed.campusSummary.locality,
                    liveFeed.campusSummary.district,
                    liveFeed.campusSummary.postcode,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-emerald-800">
                  {liveFeed.message ??
                    'Click satellite map to inspect & pin live locations.'}
                </p>
              )}
              {liveFeed.osmFeatures.length > 0 && (
                <p className="mt-1 text-[10px] font-medium text-emerald-700">
                  Live OSM features found: {liveFeed.osmFeatures.length}
                </p>
              )}
            </div>

            {/* Campus Locations List */}
            <div className="pt-1">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Campus Locations ({filteredLocations.length})
                </h2>
                <span className="text-[10px] text-slate-400">Tap map to add pin</span>
              </div>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {filteredLocations.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    No matching locations found. Tap anywhere on the satellite map to pin one.
                  </div>
                ) : (
                  filteredLocations.map((loc) => {
                    const isSelected = loc.id === destinationId;
                    const isCustom = loc.id.startsWith('custom-');
                    return (
                      <div
                        key={loc.id}
                        className={`flex items-center gap-2 px-3 py-2.5 transition hover:bg-slate-50 ${
                          isSelected ? 'bg-blue-50/70' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onPickLocationCard(loc)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <img
                            src={
                              LOCATION_THUMBNAILS[loc.id] ??
                              '/assets/campus/campus-satellite-screenshot.jpg'
                            }
                            alt={loc.name}
                            className="h-10 w-14 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold text-slate-900">
                              {loc.name}
                            </div>
                            <div className="truncate text-[11px] text-slate-500">
                              {loc.floor} Floor
                              {loc.roomNumber ? ` · ${loc.roomNumber}` : ''}
                              {loc.buildingName &&
                              loc.buildingName !== 'Shetty Institute of Technology'
                                ? ` · ${loc.buildingName}`
                                : ''}
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => onRemoveCustomLocation(loc.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="Remove custom pin"
                            aria-label={`Remove ${loc.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
