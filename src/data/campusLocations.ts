import type { CampusLocation, NavigationEdge, NavigationNode } from '../types/campus';

/**
 * Real locations confirmed from the user's uploaded Shetty Institute of Technology
 * satellite image, 8 boundary coordinates, and 6 campus photographs.
 */
export const CAMPUS_LOCATIONS: CampusLocation[] = [
  {
    id: 'shetty-inst-ave',
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: null,
    name: 'Shetty Inst Ave Gate',
    category: 'college_entrance',
    floor: 'Ground',
    latitude: 17.288552,
    longitude: 76.867843,
    aliases: ['main gate', 'entrance', 'shetty inst ave', 'gate'],
    openingHours: '07:00 AM – 07:00 PM',
    description:
      'Main campus approach road at Shetty Inst Ave, Kusnur, Karnataka 585105 (user coordinate P8).',
    isVerified: true,
  },
  {
    id: 'parking-area',
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: 'sit-main',
    name: 'Main Building Parking',
    category: 'parking',
    floor: 'Ground',
    latitude: 17.28848,
    longitude: 76.86858,
    aliases: ['parking', 'bike parking', 'portico', 'roundabout'],
    openingHours: '07:00 AM – 07:00 PM',
    description:
      'Campus approach roundabout and parking zone in front of the main building portico.',
    isVerified: true,
  },
  {
    id: 'main-building',
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: 'sit-main',
    name: 'Main Building',
    category: 'main_building',
    floor: 'Ground',
    latitude: 17.28826,
    longitude: 76.86892,
    aliases: ['shetty institute', 'sit', 'main block', 'rotunda', 'office'],
    openingHours: '08:30 AM – 05:30 PM',
    description:
      'Shetty Institute of Technology primary academic & administrative building featuring the curved entrance facade.',
    isVerified: true,
  },
  {
    id: 'central-courtyard',
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: 'sit-main',
    name: 'Central Courtyard',
    category: 'other',
    floor: 'Ground',
    latitude: 17.28818,
    longitude: 76.86924,
    aliases: ['courtyard', 'lawn', 'stage', 'quad', 'flag'],
    openingHours: '08:00 AM – 06:00 PM',
    description:
      'Inner academic courtyard with stone walkway, stage, lawn, and staircase access to upper floors.',
    isVerified: true,
  },
];

export const LOCATION_THUMBNAILS: Record<string, string> = {
  'shetty-inst-ave': '/assets/campus/campus-satellite-screenshot.jpg',
  'parking-area': '/assets/campus/main-building-parking.jpg',
  'main-building': '/assets/campus/main-building-front.jpg',
  'central-courtyard': '/assets/campus/courtyard-overview.webp',
};

/**
 * Walkable pathway network along Shetty Inst Ave -> Campus Junction -> Main Building -> Courtyard.
 */
export const CAMPUS_NAV_NODES: NavigationNode[] = [
  {
    id: 'node-gate',
    locationId: 'shetty-inst-ave',
    name: 'Shetty Inst Ave Gate',
    latitude: 17.288552,
    longitude: 76.867843,
    nodeType: 'main_entrance',
    floor: 'Ground',
    isVerified: true,
  },
  {
    id: 'node-junction',
    locationId: null,
    name: 'Campus Avenue Junction',
    latitude: 17.28852,
    longitude: 76.86852,
    nodeType: 'road_junction',
    floor: 'Ground',
    isVerified: true,
  },
  {
    id: 'node-parking',
    locationId: 'parking-area',
    name: 'Main Building Parking',
    latitude: 17.28848,
    longitude: 76.86858,
    nodeType: 'pathway_intersection',
    floor: 'Ground',
    isVerified: true,
  },
  {
    id: 'node-main-entrance',
    locationId: 'main-building',
    name: 'Main Building Entrance',
    latitude: 17.28826,
    longitude: 76.86892,
    nodeType: 'building_entrance',
    floor: 'Ground',
    isVerified: true,
  },
  {
    id: 'node-courtyard',
    locationId: 'central-courtyard',
    name: 'Central Courtyard',
    latitude: 17.28818,
    longitude: 76.86924,
    nodeType: 'checkpoint',
    floor: 'Ground',
    isVerified: true,
  },
];

export const CAMPUS_NAV_EDGES: NavigationEdge[] = [
  {
    id: 'edge-gate-junction',
    sourceNodeId: 'node-gate',
    targetNodeId: 'node-junction',
    distanceMeters: 72,
    geometry: [
      [76.867843, 17.288552],
      [76.8682, 17.28853],
      [76.86852, 17.28852],
    ],
    walkingDirection: 'bidirectional',
    accessibility: true,
    restrictions: null,
    hasStairs: false,
    isVerified: true,
  },
  {
    id: 'edge-junction-parking',
    sourceNodeId: 'node-junction',
    targetNodeId: 'node-parking',
    distanceMeters: 10,
    geometry: [
      [76.86852, 17.28852],
      [76.86858, 17.28848],
    ],
    walkingDirection: 'bidirectional',
    accessibility: true,
    restrictions: null,
    hasStairs: false,
    isVerified: true,
  },
  {
    id: 'edge-parking-main',
    sourceNodeId: 'node-parking',
    targetNodeId: 'node-main-entrance',
    distanceMeters: 44,
    geometry: [
      [76.86858, 17.28848],
      [76.86875, 17.28836],
      [76.86892, 17.28826],
    ],
    walkingDirection: 'bidirectional',
    accessibility: true,
    restrictions: null,
    hasStairs: false,
    isVerified: true,
  },
  {
    id: 'edge-main-courtyard',
    sourceNodeId: 'node-main-entrance',
    targetNodeId: 'node-courtyard',
    distanceMeters: 35,
    geometry: [
      [76.86892, 17.28826],
      [76.86908, 17.28822],
      [76.86924, 17.28818],
    ],
    walkingDirection: 'bidirectional',
    accessibility: true,
    restrictions: null,
    hasStairs: false,
    isVerified: true,
  },
];

export function getNodeForLocation(locationId: string): NavigationNode | undefined {
  return CAMPUS_NAV_NODES.find((node) => node.locationId === locationId);
}

export function searchCampusLocations(query: string): CampusLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) return CAMPUS_LOCATIONS;
  return CAMPUS_LOCATIONS.filter(
    (loc) =>
      loc.name.toLowerCase().includes(q) ||
      loc.description?.toLowerCase().includes(q) ||
      loc.aliases.some((alias) => alias.toLowerCase().includes(q))
  );
}

export function matchLocationFromVoice(transcript: string): CampusLocation | null {
  const cleaned = transcript
    .toLowerCase()
    .replace(/^(navigate to|take me to|go to|find|show)\s+/i, '')
    .trim();
  if (!cleaned) return null;

  const exactMatch = CAMPUS_LOCATIONS.find(
    (loc) =>
      loc.name.toLowerCase() === cleaned ||
      loc.aliases.some((alias) => alias.toLowerCase() === cleaned)
  );
  if (exactMatch) return exactMatch;

  return (
    CAMPUS_LOCATIONS.find(
      (loc) =>
        loc.name.toLowerCase().includes(cleaned) ||
        cleaned.includes(loc.name.toLowerCase()) ||
        loc.aliases.some((alias) => cleaned.includes(alias))
    ) ?? null
  );
}
