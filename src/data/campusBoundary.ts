import * as turf from '@turf/turf';
import type {
  BoundaryCorner,
  CampusBoundaryFeature,
  CampusChecklistItem,
} from '../types/campus';

/**
 * Exact 8 perimeter coordinates supplied for Shetty Institute of Technology,
 * Kusnur, Karnataka 585105, ordered clockwise around the campus boundary.
 */
export const CAMPUS_BOUNDARY_CORNERS: BoundaryCorner[] = [
  {
    id: 'P1',
    label: 'Northwest',
    address: 'Kusnur, Karnataka',
    latitude: 17.289885,
    longitude: 76.867461,
  },
  {
    id: 'P2',
    label: 'North Center',
    address: 'Kusnur, Karnataka',
    latitude: 17.289941,
    longitude: 76.868486,
  },
  {
    id: 'P3',
    label: 'Northeast',
    address: 'Kusnur, Karnataka',
    latitude: 17.289884,
    longitude: 76.869445,
  },
  {
    id: 'P4',
    label: 'East Boundary',
    address: 'Kusnur, Karnataka 585105',
    latitude: 17.288638,
    longitude: 76.869735,
  },
  {
    id: 'P5',
    label: 'Southeast',
    address: 'Kusnur, Karnataka',
    latitude: 17.287889,
    longitude: 76.86964,
  },
  {
    id: 'P6',
    label: 'South Center',
    address: 'Kusnur, Karnataka',
    latitude: 17.287823,
    longitude: 76.868921,
  },
  {
    id: 'P7',
    label: 'Southwest',
    address: 'Kusnur, Karnataka',
    latitude: 17.287761,
    longitude: 76.868213,
  },
  {
    id: 'P8',
    label: 'Shetty Inst Ave (West)',
    address: 'Shetty Inst Ave, Kusnur, Karnataka 585105',
    latitude: 17.288552,
    longitude: 76.867843,
  },
];

export const CAMPUS_INFO = {
  name: 'Shetty Institute of Technology',
  location: 'Shetty Inst Ave, Kusnur, Karnataka 585105, India',
  note: '8 campus boundary points supplied by user — campus-only satellite view.',
} as const;

const POLYGON_RING: [number, number][] = [
  ...CAMPUS_BOUNDARY_CORNERS.map(
    (pt) => [pt.longitude, pt.latitude] as [number, number]
  ),
  [CAMPUS_BOUNDARY_CORNERS[0].longitude, CAMPUS_BOUNDARY_CORNERS[0].latitude],
];

/**
 * GeoJSON Polygon using longitude first and latitude second.
 */
export const CAMPUS_BOUNDARY_GEOJSON: CampusBoundaryFeature = {
  type: 'Feature',
  properties: {
    name: CAMPUS_INFO.name,
    location: CAMPUS_INFO.location,
    note: CAMPUS_INFO.note,
  },
  geometry: {
    type: 'Polygon',
    coordinates: [POLYGON_RING],
  },
};

/**
 * Inverted outer mask polygon covering the surrounding area outside the 8 campus points,
 * so the satellite map visually isolates ONLY the Shetty Institute of Technology campus.
 */
export const CAMPUS_OUTER_MASK_GEOJSON = {
  type: 'Feature' as const,
  properties: {},
  geometry: {
    type: 'Polygon' as const,
    coordinates: [
      [
        [76.8, 17.22],
        [76.8, 17.36],
        [76.94, 17.36],
        [76.94, 17.22],
        [76.8, 17.22],
      ],
      [...POLYGON_RING].reverse(),
    ],
  },
};

export const CAMPUS_BOUNDARY_CORNERS_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: CAMPUS_BOUNDARY_CORNERS.map((corner) => ({
    type: 'Feature' as const,
    properties: {
      id: corner.id,
      label: corner.label,
      address: corner.address,
      latitude: corner.latitude,
      longitude: corner.longitude,
    },
    geometry: {
      type: 'Point' as const,
      coordinates: [corner.longitude, corner.latitude] as [number, number],
    },
  })),
};

export function getCampusBounds(): [[number, number], [number, number]] {
  const [minLng, minLat, maxLng, maxLat] = turf.bbox(CAMPUS_BOUNDARY_GEOJSON);
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

/**
 * Tight maxBounds restricting MapLibre strictly to the campus + small margin (~60 m),
 * preventing panning across the entire city or world map.
 */
export function getCampusMaxBounds(): [[number, number], [number, number]] {
  const [[minLng, minLat], [maxLng, maxLat]] = getCampusBounds();
  const padLng = 0.001;
  const padLat = 0.001;
  return [
    [minLng - padLng, minLat - padLat],
    [maxLng + padLng, maxLat + padLat],
  ];
}

export function getCampusCenter(): [number, number] {
  const centerPoint = turf.center(CAMPUS_BOUNDARY_GEOJSON);
  const [lng, lat] = centerPoint.geometry.coordinates;
  return [lng, lat];
}

export function getCampusAreaSqMeters(): number {
  return Math.round(turf.area(CAMPUS_BOUNDARY_GEOJSON));
}

export function isPointInsideCampusBoundary(longitude: number, latitude: number): boolean {
  return turf.booleanPointInPolygon(
    turf.point([longitude, latitude]),
    CAMPUS_BOUNDARY_GEOJSON
  );
}

export function getInitialCampusChecklist(): CampusChecklistItem[] {
  return [
    {
      id: 'boundary',
      label: '8 campus boundary coordinates',
      description: 'Shetty Institute of Technology (Kusnur) 8-point perimeter loaded.',
      status: 'ready',
    },
    {
      id: 'satellite_screenshot',
      label: 'Full-campus satellite screenshot',
      description: 'Uploaded satellite overview added (campus-satellite-screenshot.jpg).',
      status: 'ready',
    },
    {
      id: 'building_photos',
      label: 'Main building & courtyard photographs',
      description: '5 real campus photographs uploaded and attached.',
      status: 'ready',
    },
    {
      id: 'campus_map',
      label: 'College campus layout or floor plan',
      description: 'Upload floor layout or detailed room map if available.',
      status: 'missing',
    },
    {
      id: 'walking_videos',
      label: 'Walking videos between buildings',
      description: 'Prerecorded pathway videos not yet uploaded.',
      status: 'missing',
    },
    {
      id: 'panoramas',
      label: '360° panoramic photographs',
      description: 'Equirectangular 360° scenes for Street View mode not yet uploaded.',
      status: 'missing',
    },
    {
      id: 'verified_gps',
      label: 'GPS coordinates of entrances & departments',
      description: 'Awaiting exact entrance/department waypoints inside the boundary.',
      status: 'missing',
    },
    {
      id: 'classroom_floor_info',
      label: 'Classroom and floor directory',
      description: 'Awaiting verified department, lab, and floor numbers.',
      status: 'missing',
    },
  ];
}
