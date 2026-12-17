import * as turf from '@turf/turf';
import {
  CAMPUS_LOCATIONS,
  CAMPUS_NAV_EDGES,
  CAMPUS_NAV_NODES,
} from '../data/campusLocations';
import type {
  CampusLocation,
  NavigationEdge,
  NavigationNode,
} from '../types/campus';

const LOCATIONS_STORAGE_KEY = 'campusnav_locations_v3';
const LEGACY_LOCATIONS_STORAGE_KEY = 'campusnav_locations_v2';
const EDGES_STORAGE_KEY = 'campusnav_custom_edges_v2';
const memoryFallback = new Map<string, string>();

function readJson<T>(key: string): T | null {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw) as T;
    }
  } catch {
    // Fall back to in-memory map when localStorage is unavailable (e.g. Node test env)
  }

  const memRaw = memoryFallback.get(key);
  if (!memRaw) return null;
  try {
    return JSON.parse(memRaw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  const serialized = JSON.stringify(value);
  memoryFallback.set(key, serialized);
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(key, serialized);
    }
  } catch {
    // Ignore storage quota / Node localStorage stub errors
  }
}

export function loadStoredLocations(): CampusLocation[] {
  const stored = readJson<CampusLocation[]>(LOCATIONS_STORAGE_KEY);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }

  const legacy = readJson<CampusLocation[]>(LEGACY_LOCATIONS_STORAGE_KEY);
  if (Array.isArray(legacy) && legacy.length > 0) {
    const builtInIds = new Set(CAMPUS_LOCATIONS.map((loc) => loc.id));
    const customLegacy = legacy.filter((loc) => !builtInIds.has(loc.id) && loc.id.startsWith('custom-'));
    const migrated = [...CAMPUS_LOCATIONS, ...customLegacy];
    saveStoredLocations(migrated);
    return migrated;
  }

  return CAMPUS_LOCATIONS;
}

export function saveStoredLocations(locations: CampusLocation[]): void {
  writeJson(LOCATIONS_STORAGE_KEY, locations);
}

export function upsertStoredLocation(location: CampusLocation): CampusLocation[] {
  const current = loadStoredLocations();
  const idx = current.findIndex((item) => item.id === location.id);
  const updated =
    idx >= 0
      ? current.map((item, i) => (i === idx ? location : item))
      : [...current, location];
  saveStoredLocations(updated);
  return updated;
}

export function deleteStoredLocation(locationId: string): CampusLocation[] {
  const updated = loadStoredLocations().filter((item) => item.id !== locationId);
  saveStoredLocations(updated);
  const remainingEdges = loadStoredCustomEdges().filter(
    (e) =>
      e.sourceNodeId !== `node-${locationId}` &&
      e.targetNodeId !== `node-${locationId}`
  );
  saveStoredCustomEdges(remainingEdges);
  return updated;
}

export function resetStoredCampusData(): {
  locations: CampusLocation[];
  edges: NavigationEdge[];
} {
  saveStoredLocations(CAMPUS_LOCATIONS);
  saveStoredCustomEdges([]);
  return { locations: CAMPUS_LOCATIONS, edges: [] };
}

export function loadStoredCustomEdges(): NavigationEdge[] {
  const stored = readJson<NavigationEdge[]>(EDGES_STORAGE_KEY);
  return Array.isArray(stored) ? stored : [];
}

export function saveStoredCustomEdges(edges: NavigationEdge[]): void {
  writeJson(EDGES_STORAGE_KEY, edges);
}

export function addCustomPathwayEdge(params: {
  fromLocation: CampusLocation;
  toLocation: CampusLocation;
  hasStairs: boolean;
  accessibility: boolean;
}): NavigationEdge[] {
  const distanceMeters = Math.max(
    1,
    Math.round(
      turf.distance(
        turf.point([params.fromLocation.longitude, params.fromLocation.latitude]),
        turf.point([params.toLocation.longitude, params.toLocation.latitude]),
        { units: 'meters' }
      )
    )
  );

  const edge: NavigationEdge = {
    id: `edge-admin-${Date.now()}`,
    sourceNodeId: getGraphNodeIdForLocation(params.fromLocation.id),
    targetNodeId: getGraphNodeIdForLocation(params.toLocation.id),
    distanceMeters,
    geometry: [
      [params.fromLocation.longitude, params.fromLocation.latitude],
      [params.toLocation.longitude, params.toLocation.latitude],
    ],
    walkingDirection: 'bidirectional',
    accessibility: params.accessibility,
    restrictions: null,
    hasStairs: params.hasStairs,
    isVerified: true,
  };

  const updated = [...loadStoredCustomEdges(), edge];
  saveStoredCustomEdges(updated);
  return updated;
}

export function deleteCustomPathwayEdge(edgeId: string): NavigationEdge[] {
  const updated = loadStoredCustomEdges().filter((e) => e.id !== edgeId);
  saveStoredCustomEdges(updated);
  return updated;
}

export function getGraphNodeIdForLocation(locationId: string): string {
  const builtIn = CAMPUS_NAV_NODES.find((n) => n.locationId === locationId);
  return builtIn ? builtIn.id : `node-${locationId}`;
}

/**
 * Builds the complete walkable navigation graph combining verified core pathways,
 * admin-created pathway edges, and nearest-junction links for newly added pins.
 */
export function buildCampusNavigationGraph(
  locations: CampusLocation[],
  customEdges: NavigationEdge[]
): { nodes: NavigationNode[]; edges: NavigationEdge[] } {
  const nodes: NavigationNode[] = [...CAMPUS_NAV_NODES];
  const edges: NavigationEdge[] = [...CAMPUS_NAV_EDGES, ...customEdges];

  const existingNodeIds = new Set(nodes.map((n) => n.id));

  for (const loc of locations) {
    const nodeId = getGraphNodeIdForLocation(loc.id);
    if (existingNodeIds.has(nodeId)) continue;

    nodes.push({
      id: nodeId,
      locationId: loc.id,
      name: loc.name,
      latitude: loc.latitude,
      longitude: loc.longitude,
      nodeType: 'checkpoint',
      floor: loc.floor,
      isVerified: loc.isVerified,
    });
    existingNodeIds.add(nodeId);

    const hasExplicitEdge = customEdges.some(
      (e) => e.sourceNodeId === nodeId || e.targetNodeId === nodeId
    );
    if (!hasExplicitEdge && CAMPUS_NAV_NODES.length > 0) {
      let nearest = CAMPUS_NAV_NODES[0];
      let minDist = Infinity;
      for (const candidate of CAMPUS_NAV_NODES) {
        const d = turf.distance(
          turf.point([loc.longitude, loc.latitude]),
          turf.point([candidate.longitude, candidate.latitude]),
          { units: 'meters' }
        );
        if (d < minDist) {
          minDist = d;
          nearest = candidate;
        }
      }

      edges.push({
        id: `auto-link-${loc.id}`,
        sourceNodeId: nearest.id,
        targetNodeId: nodeId,
        distanceMeters: Math.max(1, Math.round(minDist)),
        geometry: [
          [nearest.longitude, nearest.latitude],
          [loc.longitude, loc.latitude],
        ],
        walkingDirection: 'bidirectional',
        accessibility: true,
        restrictions: null,
        hasStairs: false,
        isVerified: true,
      });
    }
  }

  return { nodes, edges };
}
