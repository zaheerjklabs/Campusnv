import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Edit3,
  FileImage,
  FileVideo,
  Lock,
  LogOut,
  MapPin,
  Plus,
  Route as RouteIcon,
  RotateCcw,
  Satellite,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { findRouteAStar } from '../../algorithms/astar';
import { buildTurnInstructions } from '../../algorithms/directions';
import { AdminMapPicker } from '../../components/Admin/AdminMapPicker';
import {
  ADMIN_TEMPLATE_GROUPS,
  CAMPUS_LOCATION_TEMPLATES,
  CATEGORY_OPTIONS,
  type CampusLocationTemplate,
} from '../../data/adminTemplates';
import {
  getCampusCenter,
  getInitialCampusChecklist,
} from '../../data/campusBoundary';
import { UPLOADED_CAMPUS_MEDIA } from '../../data/uploadedAssets';
import {
  getSavedAdminSession,
  signInAdmin,
  signOutAdmin,
  type AdminSession,
} from '../../services/adminAuth';
import {
  addCustomPathwayEdge,
  buildCampusNavigationGraph,
  deleteCustomPathwayEdge,
  deleteStoredLocation,
  loadStoredCustomEdges,
  loadStoredLocations,
  resetStoredCampusData,
  upsertStoredLocation,
} from '../../services/campusStore';
import { getMapProviderConfig } from '../../services/mapConfig';
import { inspectCampusAssetFile, validateCampusAssetFile } from '../../services/media';
import { isSupabaseConfigured } from '../../services/supabase';
import { SUPPORTED_LANGUAGES } from '../../services/voice';
import type {
  AssetInventoryItem,
  CampusLocation,
  LanguageCode,
  LocationCategory,
  NavigationEdge,
} from '../../types/campus';

type AdminTab = 'locations' | 'pathways' | 'media';

export const AdminPage: React.FC = () => {
  const [session, setSession] = useState<AdminSession | null>(getSavedAdminSession);
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('locations');
  const [locations, setLocations] = useState<CampusLocation[]>(loadStoredLocations);
  const [customEdges, setCustomEdges] = useState<NavigationEdge[]>(loadStoredCustomEdges);

  // Location editor form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<LocationCategory>('administrative_office');
  const [buildingName, setBuildingName] = useState('Shetty Institute of Technology');
  const [floor, setFloor] = useState('Ground');
  const [roomNumber, setRoomNumber] = useState('');
  const [latInput, setLatInput] = useState('17.288260');
  const [lngInput, setLngInput] = useState('76.868920');
  const [aliasesInput, setAliasesInput] = useState('');
  const [openingHours, setOpeningHours] = useState('08:30 AM – 05:30 PM');
  const [description, setDescription] = useState('');
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [directoryFilter, setDirectoryFilter] = useState('');

  // Pathways & A* route tester state
  const [edgeFromId, setEdgeFromId] = useState(locations[0]?.id ?? '');
  const [edgeToId, setEdgeToId] = useState(locations[1]?.id ?? '');
  const [edgeHasStairs, setEdgeHasStairs] = useState(false);
  const [edgeAccessible, setEdgeAccessible] = useState(true);
  const [testFromId, setTestFromId] = useState(locations[0]?.id ?? '');
  const [testToId, setTestToId] = useState(locations[locations.length - 1]?.id ?? '');
  const [testLang, setTestLang] = useState<LanguageCode>('en');

  // Media inspector state
  const [inventory, setInventory] = useState<AssetInventoryItem[]>([]);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [inspecting, setInspecting] = useState(false);

  const mapConfig = getMapProviderConfig();
  const supabaseReady = isSupabaseConfigured();
  const checklist = getInitialCampusChecklist();
  const [centerLng, centerLat] = getCampusCenter();

  const { nodes: graphNodes, edges: graphEdges } = useMemo(
    () => buildCampusNavigationGraph(locations, customEdges),
    [locations, customEdges]
  );

  const testRouteResult = useMemo(() => {
    const startNode = graphNodes.find((n) => n.locationId === testFromId);
    const endNode = graphNodes.find((n) => n.locationId === testToId);
    if (!startNode || !endNode) return null;
    const result = findRouteAStar(graphNodes, graphEdges, startNode.id, endNode.id);
    if (!result.found) return { result, steps: [] };
    const nodeMap = new Map(graphNodes.map((n) => [n.id, n]));
    const ordered = result.nodeIds
      .map((id) => nodeMap.get(id))
      .filter((n): n is NonNullable<typeof n> => Boolean(n));
    return {
      result,
      steps: buildTurnInstructions(ordered, testLang),
    };
  }, [graphNodes, graphEdges, testFromId, testToId, testLang]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    setLoginError(null);
    const res = await signInAdmin(loginId, loginPass);
    if (res.error || !res.session) {
      setLoginError(res.error ?? 'Authentication failed.');
    } else {
      setSession(res.session);
    }
    setSigningIn(false);
  };

  const handleLogout = async () => {
    await signOutAdmin();
    setSession(null);
  };

  const applyTemplate = (tpl: CampusLocationTemplate) => {
    setEditingId(null);
    setName(tpl.name);
    setCategory(tpl.category);
    setBuildingName(tpl.buildingName);
    setFloor(tpl.floor);
    setRoomNumber(tpl.roomNumber);
    setAliasesInput(tpl.aliases.join(', '));
    setDescription(tpl.description);
    setFormNotice(
      `Template "${tpl.name}" loaded. Click on the satellite map to place its exact coordinate, then click Save Location.`
    );
  };

  const startEditingLocation = (loc: CampusLocation) => {
    setEditingId(loc.id);
    setName(loc.name);
    setCategory(loc.category);
    setBuildingName(loc.buildingName ?? 'Shetty Institute of Technology');
    setFloor(loc.floor);
    setRoomNumber(loc.roomNumber ?? '');
    setLatInput(loc.latitude.toFixed(6));
    setLngInput(loc.longitude.toFixed(6));
    setAliasesInput(loc.aliases.join(', '));
    setOpeningHours(loc.openingHours ?? '');
    setDescription(loc.description ?? '');
    setFormNotice(`Editing "${loc.name}". Update details or click map to move pin.`);
  };

  const clearForm = () => {
    setEditingId(null);
    setName('');
    setRoomNumber('');
    setAliasesInput('');
    setDescription('');
    setFormNotice(null);
  };

  const handleSaveLocation = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!name.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      setFormNotice('Provide a valid location name and numeric latitude/longitude.');
      return;
    }

    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const id = editingId ?? `custom-${slug}-${Date.now()}`;
    const aliases = aliasesInput
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const record: CampusLocation = {
      id,
      campusId: '00000000-0000-0000-0000-000000000001',
      buildingId: buildingName.toLowerCase().includes('pharmaceutical')
        ? 'sit-pharma'
        : buildingName.toLowerCase().includes('homoeopathic')
          ? 'sit-homoeo'
          : 'sit-main',
      buildingName: buildingName.trim(),
      roomNumber: roomNumber.trim() || undefined,
      name: name.trim(),
      category,
      floor: floor.trim() || 'Ground',
      latitude: lat,
      longitude: lng,
      aliases: aliases.length > 0 ? aliases : [name.trim().toLowerCase()],
      openingHours: openingHours.trim() || null,
      description: description.trim() || null,
      isVerified: true,
    };

    const updated = upsertStoredLocation(record);
    setLocations(updated);
    setFormNotice(
      editingId
        ? `Updated "${record.name}" — synced to live map & search.`
        : `Added "${record.name}" — now searchable and routable on the main map.`
    );
    setEditingId(null);
    setName('');
    setRoomNumber('');
    setAliasesInput('');
    setDescription('');
  };

  const handleDeleteLocation = (id: string) => {
    const updated = deleteStoredLocation(id);
    setLocations(updated);
    setCustomEdges(loadStoredCustomEdges());
    if (editingId === id) clearForm();
  };

  const handleResetAll = () => {
    const reset = resetStoredCampusData();
    setLocations(reset.locations);
    setCustomEdges(reset.edges);
    clearForm();
    setFormNotice('Reset campus directory to initial 4 confirmed locations.');
  };

  const handleAddEdge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!edgeFromId || !edgeToId || edgeFromId === edgeToId) return;
    const fromLoc = locations.find((l) => l.id === edgeFromId);
    const toLoc = locations.find((l) => l.id === edgeToId);
    if (!fromLoc || !toLoc) return;

    const updated = addCustomPathwayEdge({
      fromLocation: fromLoc,
      toLocation: toLoc,
      hasStairs: edgeHasStairs,
      accessibility: edgeAccessible,
    });
    setCustomEdges(updated);
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setInspecting(true);
    setUploadErrors([]);

    const errors: string[] = [];
    const inspected: AssetInventoryItem[] = [];

    for (const file of Array.from(files)) {
      const validation = validateCampusAssetFile(file);
      if (!validation.valid) {
        errors.push(`${file.name}: ${validation.reason}`);
        continue;
      }
      const item = await inspectCampusAssetFile(file);
      inspected.push(item);
    }

    setUploadErrors(errors);
    setInventory((prev) => [...inspected, ...prev]);
    setInspecting(false);
  };

  const filteredDirectory = useMemo(() => {
    const q = directoryFilter.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.buildingName?.toLowerCase().includes(q) ||
        loc.category.toLowerCase().includes(q) ||
        loc.floor.toLowerCase().includes(q)
    );
  }, [locations, directoryFilter]);

  const parsedLat = Number(latInput);
  const parsedLng = Number(lngInput);

  if (!session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-900 px-4 py-10 text-slate-900">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-white shadow-2xl">
          <div className="bg-gradient-to-r from-slate-900 to-blue-950 p-6 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-campus-blue">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-lg font-bold">CampusNav Admin Login</h1>
                  <p className="text-xs text-slate-300">
                    Shetty Institute of Technology · Kusnur
                  </p>
                </div>
              </div>
              <Link
                to="/"
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
              >
                Map
              </Link>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 p-6">
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-slate-700">
              {supabaseReady ? (
                <span>
                  <strong>Supabase Auth Active:</strong> Sign in with your registered
                  administrator email and password.
                </span>
              ) : (
                <span>
                  <strong>Local Admin Mode:</strong> Configured via{' '}
                  <code>.env</code> (<code>VITE_ADMIN_USERNAME</code> /{' '}
                  <code>VITE_ADMIN_PASSWORD</code>). Default: <code>admin</code> /{' '}
                  <code>campusnav2026</code>.
                </span>
              )}
            </div>

            {loginError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {loginError}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {supabaseReady ? 'Admin Email' : 'Admin Username'}
              </label>
              <input
                type={supabaseReady ? 'email' : 'text'}
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder={supabaseReady ? 'admin@college.edu' : 'admin'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-campus-blue focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Password
              </label>
              <input
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-campus-blue focus:outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={signingIn}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-campus-blue py-2.5 text-sm font-semibold text-white shadow transition hover:bg-campus-blueDark disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {signingIn ? 'Signing in...' : 'Sign In to Admin Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-slate-900 px-6 py-3.5 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Live Map
            </Link>
            <div>
              <h1 className="text-base font-bold">CampusNav Administrator Console</h1>
              <p className="text-xs text-slate-300">
                Customize Campus Buildings, Engineering Offices, CS / AIML / EEE / Civil / EC
                Labs, Classrooms &amp; Pathways
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-sky-300">
              Signed in as {session.emailOrUser} ({session.mode})
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200 bg-white px-6">
        <div className="mx-auto flex max-w-7xl gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('locations')}
            className={`border-b-2 py-3 text-xs font-semibold transition ${
              activeTab === 'locations'
                ? 'border-campus-blue text-campus-blue'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            1. Campus Locations &amp; Engineering Rooms ({locations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pathways')}
            className={`border-b-2 py-3 text-xs font-semibold transition ${
              activeTab === 'pathways'
                ? 'border-campus-blue text-campus-blue'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            2. Walking Pathways &amp; A* Tester ({graphEdges.length} edges)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('media')}
            className={`border-b-2 py-3 text-xs font-semibold transition ${
              activeTab === 'media'
                ? 'border-campus-blue text-campus-blue'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            3. Media Assets &amp; Checklist
          </button>
        </div>
      </div>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {activeTab === 'locations' && (
          <>
            {/* Quick-Fill Templates for All Requested Campus Institutions & Engineering Rooms */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Quick-Add Campus &amp; Engineering College Templates
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any facility below to pre-fill details, then click its spot on the
                    satellite map and save.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Defaults
                </button>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {ADMIN_TEMPLATE_GROUPS.map((group) => (
                  <div
                    key={group.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                  >
                    <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      {group.title}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CAMPUS_LOCATION_TEMPLATES.filter((t) => t.group === group.id).map(
                        (tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => applyTemplate(tpl)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-sm transition hover:border-campus-blue hover:text-campus-blue"
                          >
                            <Plus className="h-3 w-3 text-campus-blue" />
                            {tpl.name}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Map Picker + Location Customization Form */}
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    Satellite Coordinate Picker
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setLatInput('17.288260');
                      setLngInput('76.868920');
                    }}
                    className="text-xs font-medium text-campus-blue hover:underline"
                  >
                    Use Engineering Main Building Coords
                  </button>
                </div>

                <AdminMapPicker
                  locations={locations}
                  edges={graphEdges}
                  pickedLat={Number.isFinite(parsedLat) ? parsedLat : null}
                  pickedLng={Number.isFinite(parsedLng) ? parsedLng : null}
                  editingLocationId={editingId}
                  onPickCoordinate={(lat, lng) => {
                    setLatInput(lat.toFixed(6));
                    setLngInput(lng.toFixed(6));
                  }}
                  onSelectExistingLocation={startEditingLocation}
                />
              </div>

              <form
                onSubmit={handleSaveLocation}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    {editingId ? 'Edit Campus Location' : 'Add / Customize Location'}
                  </h2>
                  {editingId && (
                    <button
                      type="button"
                      onClick={clearForm}
                      className="text-xs text-slate-500 hover:text-slate-900"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                {formNotice && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                    {formNotice}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Location Name *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Principal Cabin, AIML Lab, Canteen"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-campus-blue focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Category *
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as LocationCategory)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-campus-blue focus:outline-none"
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      College / Building
                    </label>
                    <select
                      value={buildingName}
                      onChange={(e) => setBuildingName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-campus-blue focus:outline-none"
                    >
                      <option value="Shetty Institute of Technology">
                        Shetty Institute of Technology (Engineering)
                      </option>
                      <option value="Shetty Institute of Pharmaceutical Sciences">
                        Shetty Institute of Pharmaceutical Sciences
                      </option>
                      <option value="Shetty Homoeopathic Medical College & Hospital">
                        Shetty Homoeopathic Medical College &amp; Hospital
                      </option>
                      <option value="Campus Grounds">Campus Grounds / Parking / Sports</option>
                      <option value="Campus Amenities">Campus Amenities / Canteen</option>
                      <option value="Campus Perimeter">Campus Perimeter / Gate</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Floor
                    </label>
                    <input
                      type="text"
                      value={floor}
                      onChange={(e) => setFloor(e.target.value)}
                      placeholder="Ground / 1st Floor / 2nd Floor"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-campus-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Room / Block No.
                    </label>
                    <input
                      type="text"
                      value={roomNumber}
                      onChange={(e) => setRoomNumber(e.target.value)}
                      placeholder="e.g. Room 204, Lab 2"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-campus-blue focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Latitude *
                    </label>
                    <input
                      type="text"
                      value={latInput}
                      onChange={(e) => setLatInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs focus:border-campus-blue focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Longitude *
                    </label>
                    <input
                      type="text"
                      value={lngInput}
                      onChange={(e) => setLngInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs focus:border-campus-blue focus:outline-none"
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Voice &amp; Search Aliases (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={aliasesInput}
                      onChange={(e) => setAliasesInput(e.target.value)}
                      placeholder="fees office, accounts, office"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-campus-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Opening Hours
                    </label>
                    <input
                      type="text"
                      value={openingHours}
                      onChange={(e) => setOpeningHours(e.target.value)}
                      placeholder="08:30 AM – 05:30 PM"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-campus-blue focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Notes about this department, lab, office, or room..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-campus-blue focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-campus-blue py-2.5 text-xs font-semibold text-white shadow transition hover:bg-campus-blueDark"
                >
                  {editingId ? 'Update Campus Location' : 'Save Campus Location'}
                </button>
              </form>
            </section>

            {/* Saved Campus Directory Table */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Registered Campus Locations ({filteredDirectory.length})
                </h2>
                <input
                  type="text"
                  value={directoryFilter}
                  onChange={(e) => setDirectoryFilter(e.target.value)}
                  placeholder="Filter by name, building, floor, or category..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-campus-blue focus:outline-none sm:w-72"
                />
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-semibold">Name</th>
                      <th className="py-2 pr-4 font-semibold">Building / College</th>
                      <th className="py-2 pr-4 font-semibold">Floor / Room</th>
                      <th className="py-2 pr-4 font-semibold">Category</th>
                      <th className="py-2 pr-4 font-semibold">Coordinates</th>
                      <th className="py-2 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDirectory.map((loc) => (
                      <tr key={loc.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 pr-4 font-semibold text-slate-900">
                          {loc.name}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600">
                          {loc.buildingName || 'Shetty Institute of Technology'}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600">
                          {loc.floor}
                          {loc.roomNumber ? ` · ${loc.roomNumber}` : ''}
                        </td>
                        <td className="py-2.5 pr-4 capitalize text-slate-600">
                          {loc.category.replace(/_/g, ' ')}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-500">
                          {loc.latitude.toFixed(6)}, {loc.longitude.toFixed(6)}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditingLocation(loc)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              title="Edit location"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLocation(loc.id)}
                              className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                              title="Delete location"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {activeTab === 'pathways' && (
          <section className="grid gap-6 lg:grid-cols-2">
            {/* Connect Two Locations */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <RouteIcon className="h-4 w-4 text-campus-blue" />
                Connect Walkable Pathway
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Connect any two campus locations with verified walkable edges. Distances are
                calculated automatically via Turf.js.
              </p>

              <form onSubmit={handleAddEdge} className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      From Location
                    </label>
                    <select
                      value={edgeFromId}
                      onChange={(e) => setEdgeFromId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    >
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      To Location
                    </label>
                    <select
                      value={edgeToId}
                      onChange={(e) => setEdgeToId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    >
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex gap-4 text-xs text-slate-700">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={edgeAccessible}
                      onChange={(e) => setEdgeAccessible(e.target.checked)}
                      className="accent-campus-blue"
                    />
                    Wheelchair Accessible
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={edgeHasStairs}
                      onChange={(e) => setEdgeHasStairs(e.target.checked)}
                      className="accent-campus-blue"
                    />
                    Includes Stairs
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-campus-blue py-2 text-xs font-semibold text-white hover:bg-campus-blueDark"
                >
                  Add Bidirectional Walking Pathway
                </button>
              </form>

              <div className="mt-5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Admin-Added Pathways ({customEdges.length})
                </h3>
                {customEdges.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    No custom edges added yet (new pins automatically link to the nearest
                    verified campus junction until you connect custom paths).
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {customEdges.map((edge) => (
                      <li
                        key={edge.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                      >
                        <span>
                          {edge.sourceNodeId} ↔ {edge.targetNodeId} ({edge.distanceMeters} m)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomEdges(deleteCustomPathwayEdge(edge.id))
                          }
                          className="text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Live A* & Voice Guidance Tester */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900">
                Test A* Routing &amp; Spoken Instructions
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <select
                  value={testFromId}
                  onChange={(e) => setTestFromId(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      From: {loc.name}
                    </option>
                  ))}
                </select>
                <select
                  value={testToId}
                  onChange={(e) => setTestToId(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      To: {loc.name}
                    </option>
                  ))}
                </select>
                <select
                  value={testLang}
                  onChange={(e) => setTestLang(e.target.value as LanguageCode)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs">
                {testRouteResult?.result.found ? (
                  <>
                    <div className="font-semibold text-emerald-700">
                      Route Found · {testRouteResult.result.totalDistanceMeters} m (
                      {testRouteResult.result.nodeIds.length} nodes)
                    </div>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-slate-700">
                      {testRouteResult.steps.map((step, i) => (
                        <li key={i}>{step.text}</li>
                      ))}
                    </ol>
                  </>
                ) : (
                  <div className="text-amber-700">
                    {testRouteResult?.result.reason ??
                      'Select two different locations to test A* routing.'}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'media' && (
          <div className="space-y-6">
            {/* Environment Status Cards */}
            <section className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Satellite View Only
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-campus-green" />
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
                  <Satellite className="h-4 w-4 text-campus-blue" />
                  {mapConfig.mapTilerApiKey ? 'MapTiler Satellite' : 'Esri World Imagery'}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Campus-locked satellite imagery with live labels active.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Supabase Backend
                  </span>
                  {supabaseReady ? (
                    <CheckCircle2 className="h-4 w-4 text-campus-green" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                  )}
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
                  <Database className="h-4 w-4 text-campus-blue" />
                  {supabaseReady ? 'Connected' : 'Pending .env Credentials'}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {supabaseReady
                    ? 'PostgreSQL, Auth, and Storage configured.'
                    : 'Local browser persistence active until Supabase keys are added.'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Kusnur Campus Area
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-campus-green" />
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
                  <MapPin className="h-4 w-4 text-campus-blue" />
                  {locations.length} Locations Configured
                </p>
                <p className="mt-1 font-mono text-[11px] text-slate-500">
                  Center: {centerLat.toFixed(6)}, {centerLng.toFixed(6)}
                </p>
              </div>
            </section>

            {/* Attached Campus Media */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-slate-900">
                Attached Campus Media ({UPLOADED_CAMPUS_MEDIA.length} Files)
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {UPLOADED_CAMPUS_MEDIA.map((media) => (
                  <div
                    key={media.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                  >
                    <img
                      src={media.src}
                      alt={media.title}
                      className="h-14 w-14 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900">
                        {media.title}
                      </div>
                      <div className="truncate font-mono text-[11px] text-slate-500">
                        {media.filename}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Local Asset Inspector */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Inspect Additional Campus Files
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Inspect new photos, 360° panoramas, or walking videos before mapping.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-campus-blue px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-campus-blueDark">
                  <UploadCloud className="h-4 w-4" />
                  {inspecting ? 'Inspecting...' : 'Inspect Local Files'}
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                  />
                </label>
              </div>

              {uploadErrors.length > 0 && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {uploadErrors.map((err, idx) => (
                    <div key={idx}>{err}</div>
                  ))}
                </div>
              )}

              {inventory.length > 0 && (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4 font-semibold">File</th>
                        <th className="py-2 pr-4 font-semibold">Type</th>
                        <th className="py-2 pr-4 font-semibold">Dimensions / Duration</th>
                        <th className="py-2 font-semibold">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {inventory.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-4 font-medium">
                            <div className="flex items-center gap-2">
                              {item.assetType === 'video' ? (
                                <FileVideo className="h-4 w-4 text-campus-blue" />
                              ) : (
                                <FileImage className="h-4 w-4 text-campus-green" />
                              )}
                              <span>{item.filename}</span>
                            </div>
                          </td>
                          <td className="py-2.5 pr-4 capitalize">{item.assetType}</td>
                          <td className="py-2.5 pr-4 font-mono">
                            {item.width && item.height
                              ? `${item.width}×${item.height}`
                              : '—'}
                            {item.durationSeconds !== null
                              ? ` · ${item.durationSeconds}s`
                              : ''}
                          </td>
                          <td className="py-2.5 text-slate-600">{item.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Campus Data Checklist */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900">Campus Data Checklist</h2>
              <ul className="mt-3 grid gap-2 md:grid-cols-2">
                {checklist.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-slate-900">{item.label}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.description}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        item.status === 'ready'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {item.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
