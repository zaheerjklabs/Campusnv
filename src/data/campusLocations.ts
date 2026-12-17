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
    aliases: ['shetty institute', 'sit', 'main block', 'rotunda'],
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
  {
    id: 'canteen',
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: null,
    name: 'Canteen',
    category: 'canteen',
    floor: 'Ground',
    latitude: 17.288988,
    longitude: 76.867661,
    aliases: ['canteen', 'cafeteria', 'food', 'snacks', 'kusnur canteen'],
    openingHours: '08:00 AM – 06:00 PM',
    description: 'Campus student canteen and refreshments center, Kusnur, Karnataka.',
    isVerified: true,
  },
  {
    id: 'office',
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: 'sit-main',
    buildingName: 'Shetty Institute of Technology',
    name: 'Office',
    category: 'administrative_office',
    floor: 'Ground',
    latitude: 17.288119,
    longitude: 76.868727,
    aliases: ['office', 'college office', 'admin office', 'fees office', 'accounts'],
    openingHours: '08:30 AM – 05:30 PM',
    description:
      'College administrative office (7VQ9+6G4, Kalaburagi, Kusnur, Karnataka 585105).',
    isVerified: true,
  },
  {
    id: 'principal-cabin',
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: 'sit-main',
    buildingName: 'Shetty Institute of Technology',
    name: 'Principal Cabin',
    category: 'principal_office',
    floor: 'Ground',
    latitude: 17.288247,
    longitude: 76.868845,
    aliases: ['principal cabin', 'principal', 'principal office'],
    openingHours: '09:00 AM – 05:00 PM',
    description: 'Office of the Principal, Kusnur, Karnataka.',
    isVerified: true,
  },
  {
    id: 'computer-science-department',
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: 'sit-main',
    buildingName: 'Shetty Institute of Technology',
    name: 'Computer Science Department',
    category: 'academic_department',
    floor: 'Ground',
    latitude: 17.288086,
    longitude: 76.868748,
    aliases: [
      'computer science department',
      'computer science',
      'cs',
      'cse',
      'cs department',
      'cse department',
    ],
    openingHours: '08:30 AM – 05:30 PM',
    description:
      'Department of Computer Science & Engineering, Shetty Institute of Technology.',
    isVerified: true,
  },
  {
    id: 'auditorium',
    campusId: '00000000-0000-0000-0000-000000000001',
    buildingId: 'sit-main',
    buildingName: 'Shetty Institute of Technology',
    name: 'Auditorium',
    category: 'auditorium',
    floor: 'Ground',
    latitude: 17.288378,
    longitude: 76.868848,
    aliases: ['auditorium', 'main auditorium', 'seminar hall', 'hall'],
    openingHours: '08:30 AM – 06:00 PM',
    description: 'Campus auditorium for events, seminars, and assemblies.',
    isVerified: true,
  },
];

export const LOCATION_THUMBNAILS: Record<string, string> = {
  'shetty-inst-ave': '/assets/campus/campus-satellite-screenshot.jpg',
  'parking-area': '/assets/campus/main-building-parking.jpg',
  'main-building': '/assets/campus/main-building-front.jpg',
  'central-courtyard': '/assets/campus/courtyard-overview.webp',
  canteen: '/assets/campus/campus-satellite-screenshot.jpg',
  office: '/assets/campus/main-building-front.jpg',
  'principal-cabin': '/assets/campus/main-building-front.jpg',
  'computer-science-department': '/assets/campus/main-building-front.jpg',
  auditorium: '/assets/campus/main-building-front.jpg',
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
  {
    id: 'node-canteen',
    locationId: 'canteen',
    name: 'Canteen',
    latitude: 17.288988,
    longitude: 76.867661,
    nodeType: 'checkpoint',
    floor: 'Ground',
    isVerified: true,
  },
  {
    id: 'node-office',
    locationId: 'office',
    name: 'Office',
    latitude: 17.288119,
    longitude: 76.868727,
    nodeType: 'department_entrance',
    floor: 'Ground',
    isVerified: true,
  },
  {
    id: 'node-principal-cabin',
    locationId: 'principal-cabin',
    name: 'Principal Cabin',
    latitude: 17.288247,
    longitude: 76.868845,
    nodeType: 'department_entrance',
    floor: 'Ground',
    isVerified: true,
  },
  {
    id: 'node-cs-dept',
    locationId: 'computer-science-department',
    name: 'Computer Science Department',
    latitude: 17.288086,
    longitude: 76.868748,
    nodeType: 'department_entrance',
    floor: 'Ground',
    isVerified: true,
  },
  {
    id: 'node-auditorium',
    locationId: 'auditorium',
    name: 'Auditorium',
    latitude: 17.288378,
    longitude: 76.868848,
    nodeType: 'department_entrance',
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
  {
    id: 'edge-gate-canteen',
    sourceNodeId: 'node-gate',
    targetNodeId: 'node-canteen',
    distanceMeters: 52,
    geometry: [
      [76.867843, 17.288552],
      [76.867661, 17.288988],
    ],
    walkingDirection: 'bidirectional',
    accessibility: true,
    restrictions: null,
    hasStairs: false,
    isVerified: true,
  },
  {
    id: 'edge-main-office',
    sourceNodeId: 'node-main-entrance',
    targetNodeId: 'node-office',
    distanceMeters: 26,
    geometry: [
      [76.86892, 17.28826],
      [76.868727, 17.288119],
    ],
    walkingDirection: 'bidirectional',
    accessibility: true,
    restrictions: null,
    hasStairs: false,
    isVerified: true,
  },
  {
    id: 'edge-main-principal',
    sourceNodeId: 'node-main-entrance',
    targetNodeId: 'node-principal-cabin',
    distanceMeters: 8,
    geometry: [
      [76.86892, 17.28826],
      [76.868845, 17.288247],
    ],
    walkingDirection: 'bidirectional',
    accessibility: true,
    restrictions: null,
    hasStairs: false,
    isVerified: true,
  },
  {
    id: 'edge-main-cs-dept',
    sourceNodeId: 'node-main-entrance',
    targetNodeId: 'node-cs-dept',
    distanceMeters: 27,
    geometry: [
      [76.86892, 17.28826],
      [76.868748, 17.288086],
    ],
    walkingDirection: 'bidirectional',
    accessibility: true,
    restrictions: null,
    hasStairs: false,
    isVerified: true,
  },
  {
    id: 'edge-main-auditorium',
    sourceNodeId: 'node-main-entrance',
    targetNodeId: 'node-auditorium',
    distanceMeters: 15,
    geometry: [
      [76.86892, 17.28826],
      [76.868848, 17.288378],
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
