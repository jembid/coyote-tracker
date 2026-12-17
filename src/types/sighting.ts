export type BehaviorType = 'passing' | 'lingering' | 'approached' | 'den_pups';

export type IncidentType = 'sighting' | 'attack' | 'den';

export type AttackTarget = 'pet_dog' | 'pet_cat' | 'human' | 'livestock' | 'other';

export type InjurySeverity = 'none' | 'minor' | 'severe' | 'fatal';

export type PetContext = 'leashed' | 'unleashed' | 'fenced_yard' | 'open_yard' | 'other';

export type AuthoritiesStatus = 'yes' | 'no' | 'unknown';

export type VerificationStatus = 'unverified' | 'community' | 'verified';

export type CategoryFilter = 'all' | 'sighting' | 'attack' | 'den';

export type HubModalId =
  | null
  | 'hub'
  | 'safety'
  | 'education'
  | 'fwc'
  | 'registry'
  | 'alerts'
  | 'heatmap'
  | 'dens'
  | 'sync';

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

export interface DirectoryContacts {
  animalControlName: string;
  animalControlPhone: string;
  emergencyVetName: string;
  emergencyVetPhone: string;
}

export interface WatchZone {
  enabled: boolean;
  lat: number;
  lng: number;
  radiusMeters: number;
  label: string;
  alertTypes: 'all' | 'elevated' | 'attacks';
  lastCheckedAt: string;
}

export interface AlertSubscriptionInput {
  email: string;
  label: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  alertTypes: 'all' | 'elevated' | 'attacks';
  frequency: 'instant' | 'daily';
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
  incidentType: IncidentType;
  attackTarget?: AttackTarget;
  injurySeverity?: InjurySeverity;
  petContext?: PetContext;
  authoritiesNotified?: AuthoritiesStatus;
  verificationStatus: VerificationStatus;
  caseNumber?: string;
  verificationNote?: string;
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
  incidentType?: IncidentType;
  attackTarget?: AttackTarget;
  injurySeverity?: InjurySeverity;
  petContext?: PetContext;
  authoritiesNotified?: AuthoritiesStatus;
}

export interface SyncStatus {
  mode: 'local' | 'cloud';
  state: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt?: string;
  error?: string;
  pinRequired: boolean;
  neighborhoodName: string;
  adminPinEnabled: boolean;
  emailAlertsEnabled: boolean;
  ntfyTopic: string;
  contacts: DirectoryContacts;
}

export interface NeighborhoodAlertSummary {
  level: 'clear' | 'recent' | 'active' | 'high';
  activeCount: number;
  recentCount: number;
  attackCount: number;
  denCount: number;
  totalInWindow: number;
  nearestActiveMeters: number | null;
  nearestSighting: Sighting | null;
}

export const DEFAULT_CONTACTS: DirectoryContacts = {
  animalControlName: '',
  animalControlPhone: '',
  emergencyVetName: '',
  emergencyVetPhone: '',
};

export const INCIDENT_META: Record<
  IncidentType,
  { label: string; shortLabel: string; description: string }
> = {
  sighting: {
    label: 'Coyote Sighting',
    shortLabel: 'Sighting',
    description: 'Spotted coyote passing, lingering, or approaching',
  },
  attack: {
    label: 'Attack / Encounter',
    shortLabel: 'Attack',
    description: 'Physical contact, chase, or injury to a pet, person, or livestock',
  },
  den: {
    label: 'Den / Territory',
    shortLabel: 'Den',
    description: 'Suspected den site, pups, or repeated territorial guarding',
  },
};

export const ATTACK_TARGET_OPTIONS: Array<{ value: AttackTarget; label: string }> = [
  { value: 'pet_dog', label: 'Dog' },
  { value: 'pet_cat', label: 'Cat' },
  { value: 'human', label: 'Person' },
  { value: 'livestock', label: 'Livestock' },
  { value: 'other', label: 'Other' },
];

export const INJURY_SEVERITY_OPTIONS: Array<{ value: InjurySeverity; label: string }> = [
  { value: 'none', label: 'Close call / None' },
  { value: 'minor', label: 'Minor injury' },
  { value: 'severe', label: 'Severe injury' },
  { value: 'fatal', label: 'Fatal' },
];

export const PET_CONTEXT_OPTIONS: Array<{ value: PetContext; label: string }> = [
  { value: 'leashed', label: 'On leash' },
  { value: 'unleashed', label: 'Off leash' },
  { value: 'fenced_yard', label: 'Fenced yard' },
  { value: 'open_yard', label: 'Open yard' },
  { value: 'other', label: 'Other' },
];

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
