import React from 'react';
import {
  ChevronRight,
  Flag,
  MapPin,
  Mic,
  Play,
  RefreshCw,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import { LOCATION_THUMBNAILS } from '../../data/campusLocations';
import type { LiveCampusFeed } from '../../services/liveGeo';
import type { CampusLocation } from '../../types/campus';

interface SidebarProps {
  locations: CampusLocation[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  startLocationId: string;
  onChangeStartLocation: (id: string) => void;
  destinationId: string;
  onChangeDestination: (id: string) => void;
  isNavigating: boolean;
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
  isNavigating,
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

  return (
    <aside className="campus-scroll flex h-full w-full shrink-0 flex-col overflow-y-auto border-t border-slate-200 bg-white lg:w-[330px] lg:border-r lg:border-t-0">
      <div className="space-y-3 p-4">
        {/* Search Bar */}
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search for a location..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 placeholder-slate-400 transition focus:border-campus-blue focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={onTriggerVoiceSearch}
            className="absolute right-2 rounded-lg p-1.5 text-slate-500 transition hover:bg-blue-50 hover:text-campus-blue"
            title="Voice search"
            aria-label="Voice search"
          >
            <Mic className="h-4 w-4" />
          </button>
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
              {liveFeed.message ?? 'Click satellite map to inspect & pin live locations.'}
            </p>
          )}
          {liveFeed.osmFeatures.length > 0 && (
            <p className="mt-1 text-[10px] font-medium text-emerald-700">
              Live OSM features found: {liveFeed.osmFeatures.length}
            </p>
          )}
        </div>

        {/* Route Planner Card */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <label className="flex items-center gap-3 border-b border-slate-100 px-3 py-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-campus-blue">
              <MapPin className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-slate-400">Your Location</div>
              <select
                value={startLocationId}
                onChange={(e) => onChangeStartLocation(e.target.value)}
                className="w-full bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
                aria-label="Starting location"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className="flex items-center gap-3 px-3 py-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              <Flag className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-slate-400">Destination</div>
              <select
                value={destinationId}
                onChange={(e) => onChangeDestination(e.target.value)}
                className="w-full bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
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
        </div>

        {/* Start / Stop Navigation Button */}
        {!isNavigating ? (
          <button
            type="button"
            onClick={onStartNavigation}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-campus-blue to-blue-600 py-2.5 text-sm font-semibold text-white shadow-md transition hover:from-campus-blueDark hover:to-blue-700"
          >
            <span>Start Navigation</span>
            <Play className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onStopNavigation}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-slate-800"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>Stop Navigation</span>
          </button>
        )}

        {/* Campus Locations List */}
        <div className="pt-1">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Campus Locations ({filteredLocations.length})
            </h2>
            <span className="text-[10px] text-slate-400">Click map to add pin</span>
          </div>
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {filteredLocations.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                No matching locations found. Click anywhere on the satellite map to pin one.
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
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Remove custom pin"
                        aria-label={`Remove ${loc.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
