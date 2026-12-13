export type BehaviorType = 'passing' | 'lingering' | 'approached' | 'den_pups';

export type TravelDirection =
  | 'unknown'
  | 'stationary'
  | 'N'
  | 'NE'
  | 'E'
  | 'SE'
  | 'S'
  | 'SW'
  | 'W'
  | 'NW';

export type FreshnessTier = 'active' | 'recent' | 'week' | 'older';

export type TimeFilter = '6h' | '24h' | '7d' | '30d' | 'all';

export type MapLayerMode = 'street' | 'satellite';

export type SortMode = 'newest' | 'nearest';

export interface LatLngPoint {
  lat: number;
  lng: number;
  accuracyMeters?: number;
}

export interface Sighting {
  id: string;
  createdAt: string;
  spottedAt: string;
  lat: number;
  lng: number;
  count: number;
  behavior: BehaviorType;
  direction: TravelDirection;
  landmark: string;
  notes: string;
  reporter: string;
  confirmations: number;
  isDemo?: boolean;
}

export interface NewSightingInput {
  lat: number;
  lng: number;
  spottedAt: string;
  count: number;
  behavior: BehaviorType;
  direction: TravelDirection;
  landmark: string;
  notes: string;
  reporter: string;
}

export interface SyncStatus {
  mode: 'local' | 'cloud';
  state: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt?: string;
  error?: string;
  pinRequired: boolean;
  neighborhoodName: string;
}

export interface NeighborhoodAlertSummary {
  level: 'clear' | 'recent' | 'active' | 'high';
  activeCount: number;
  recentCount: number;
  totalInWindow: number;
  nearestActiveMeters: number | null;
  nearestSighting: Sighting | null;
}

export const BEHAVIOR_META: Record<
  BehaviorType,
  { label: string; shortLabel: string; cautionHint: string; elevated: boolean }
> = {
  passing: {
    label: 'Passing through',
    shortLabel: 'Passing',
    cautionHint: 'Moving along street, trail, or greenbelt',
    elevated: false,
  },
  lingering: {
    label: 'Lingering / Watching',
    shortLabel: 'Lingering',
    cautionHint: 'Staying near yards, parks, or sidewalks',
    elevated: false,
  },
  approached: {
    label: 'Approached pet / person',
    shortLabel: 'Approached',
    cautionHint: 'Bold behavior — keep pets indoors or on tight leash',
    elevated: true,
  },
  den_pups: {
    label: 'Den / Pups nearby',
    shortLabel: 'Den / Pups',
    cautionHint: 'Protective territory — avoid area with dogs',
    elevated: true,
  },
};

export const DIRECTION_OPTIONS: Array<{ value: TravelDirection; label: string; angle: number | null }> = [
  { value: 'unknown', label: 'Unsure', angle: null },
  { value: 'stationary', label: 'Staying put', angle: null },
  { value: 'N', label: 'North', angle: 0 },
  { value: 'NE', label: 'NE', angle: 45 },
  { value: 'E', label: 'East', angle: 90 },
  { value: 'SE', label: 'SE', angle: 135 },
  { value: 'S', label: 'South', angle: 180 },
  { value: 'SW', label: 'SW', angle: 225 },
  { value: 'W', label: 'West', angle: 270 },
  { value: 'NW', label: 'NW', angle: 315 },
];
