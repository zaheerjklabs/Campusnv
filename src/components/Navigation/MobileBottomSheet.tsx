import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronUp, ChevronDown, Search, ShieldCheck, Navigation } from 'lucide-react';
import type { NavigationMode } from '../../types/campus';

interface MobileBottomSheetProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  navigationMode: NavigationMode;
  onChangeMode: (mode: NavigationMode) => void;
  verifiedLocationsCount: number;
}

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  searchQuery,
  onSearchChange,
  navigationMode,
  onChangeMode,
  verifiedLocationsCount,
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl md:hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-2.5"
        aria-label="Toggle campus panel"
      >
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-campus-blue" />
          <span className="text-sm font-semibold text-slate-900">CampusNav · Kusnur</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
            {verifiedLocationsCount} locations
          </span>
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          )}
        </div>
      </button>

      <div className="px-4 pb-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search campus departments or labs..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-campus-blue focus:bg-white focus:outline-none"
          />
        </div>

        {expanded && (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onChangeMode('live_gps')}
                className={`rounded-lg py-1.5 text-xs font-medium ${
                  navigationMode === 'live_gps'
                    ? 'bg-white text-campus-blue shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Live GPS Mode
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('virtual_explore')}
                className={`rounded-lg py-1.5 text-xs font-medium ${
                  navigationMode === 'virtual_explore'
                    ? 'bg-white text-campus-blue shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Virtual Explore
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Boundary polygon loaded. Upload campus photos, videos, and verified building
              coordinates in Admin to enable turn-by-turn walking routes.
            </p>

            <div className="flex gap-2">
              <Link
                to="/explore"
                className="flex-1 rounded-lg border border-slate-200 py-2 text-center text-xs font-medium text-slate-700"
              >
                Explore Media
              </Link>
              <Link
                to="/admin"
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-campus-blue py-2 text-xs font-medium text-white"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Upload
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
