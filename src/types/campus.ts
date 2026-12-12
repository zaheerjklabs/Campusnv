export type LanguageCode = 'en' | 'kn' | 'hi' | 'ur';

export type MapStyleId = 'satellite';

export type NavigationMode = 'live_gps' | 'virtual_explore';

export type LocationCategory =
  | 'college_entrance'
  | 'main_building'
  | 'academic_department'
  | 'aiml_department'
  | 'computer_lab'
  | 'classroom'
  | 'library'
  | 'administrative_office'
  | 'principal_office'
  | 'seminar_hall'
  | 'auditorium'
  | 'canteen'
  | 'parking'
  | 'washroom'
  | 'playground'
  | 'sports_facility'
  | 'laboratory'
  | 'staircase'
  | 'lift'
  | 'corridor'
  | 'building_entrance'
  | 'faculty_office'
  | 'other';

export interface BoundaryCorner {
  id: string;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface CampusBoundaryFeature {
  type: 'Feature';
  properties: {
    name: string;
    location: string;
    note: string;
  };
  geometry: {
    type: 'Polygon';
    coordinates: [number, number][][];
  };
}

export interface UploadedCampusMedia {
  id: string;
  title: string;
  category: 'exterior' | 'courtyard' | 'satellite_reference';
  src: string;
  filename: string;
  description: string;
}

export interface CampusBuilding {
  id: string;
  campusId: string;
  name: string;
  category: string;
  description: string | null;
  latitude: number;
  longitude: number;
  floors: number;
  isVerified: boolean;
}

export interface CampusLocation {
  id: string;
  campusId: string;
  buildingId: string | null;
  buildingName?: string;
  roomNumber?: string;
  name: string;
  category: LocationCategory;
  floor: string;
  latitude: number;
  longitude: number;
  aliases: string[];
  openingHours: string | null;
  description: string | null;
  isVerified: boolean;
}

export interface NavigationNode {
  id: string;
  locationId: string | null;
  name: string;
  latitude: number;
  longitude: number;
  nodeType:
    | 'main_entrance'
    | 'road_junction'
    | 'building_entrance'
    | 'pathway_intersection'
    | 'department_entrance'
    | 'staircase'
    | 'lift'
    | 'corridor_junction'
    | 'checkpoint';
  floor: string;
  isVerified: boolean;
}

export interface NavigationEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  distanceMeters: number;
  geometry: [number, number][];
  walkingDirection: 'bidirectional' | 'forward';
  accessibility: boolean;
  restrictions: string | null;
  hasStairs: boolean;
  isVerified: boolean;
}

export type VisualAssetType =
  | 'photo'
  | 'panorama'
  | 'video'
  | 'satellite_screenshot'
  | 'campus_map';

export interface AssetInventoryItem {
  id: string;
  filename: string;
  assetType: VisualAssetType;
  mimeType: string;
  fileSizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  hasGpsMetadata: boolean;
  latitude: number | null;
  longitude: number | null;
  heading: number | null;
  assignedLocationId: string | null;
  processingStatus: 'pending_assignment' | 'assigned' | 'verified' | 'rejected';
  previewUrl?: string;
  notes: string;
}

export interface GpsPosition {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  heading: number | null;
  timestamp: number;
}

export interface CampusChecklistItem {
  id: string;
  label: string;
  description: string;
  status: 'ready' | 'missing';
}
