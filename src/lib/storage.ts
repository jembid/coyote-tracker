import {
  DEFAULT_CONTACTS,
  type AlertSubscriptionInput,
  type AttackTarget,
  type AuthoritiesStatus,
  type BehaviorType,
  type DirectoryContacts,
  type IncidentType,
  type InjurySeverity,
  type NewSightingInput,
  type PetContext,
  type Sighting,
  type TravelDirection,
  type VerificationStatus,
} from '../types/sighting';

const ALLOWED_BEHAVIORS = new Set<BehaviorType>(['passing', 'lingering', 'approached', 'den_pups']);
const ALLOWED_INCIDENTS = new Set<IncidentType>(['sighting', 'attack', 'den']);
const ALLOWED_ATTACK_TARGETS = new Set<AttackTarget>(['pet_dog', 'pet_cat', 'human', 'livestock', 'other']);
const ALLOWED_INJURY = new Set<InjurySeverity>(['none', 'minor', 'severe', 'fatal']);
const ALLOWED_PET_CONTEXT = new Set<PetContext>(['leashed', 'unleashed', 'fenced_yard', 'open_yard', 'other']);
const ALLOWED_AUTHORITIES = new Set<AuthoritiesStatus>(['yes', 'no', 'unknown']);
const ALLOWED_DIRECTIONS = new Set<TravelDirection>([
  'unknown',
  'stationary',
  'N',
  'NE',
  'E',
  'SE',
  'S',
  'SW',
  'W',
  'NW',
]);

function roundPrivacyCoord(value: number): number {
  // 4 decimal places (~11m) keeps block-level accuracy without exposing exact house coordinates
  return Number(value.toFixed(4));
}

function sanitizeContacts(raw: unknown): DirectoryContacts {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CONTACTS };
  const c = raw as Record<string, unknown>;
  return {
    animalControlName: typeof c.animalControlName === 'string' ? c.animalControlName.trim().slice(0, 80) : '',
    animalControlPhone: typeof c.animalControlPhone === 'string' ? c.animalControlPhone.trim().slice(0, 32) : '',
    emergencyVetName: typeof c.emergencyVetName === 'string' ? c.emergencyVetName.trim().slice(0, 80) : '',
    emergencyVetPhone: typeof c.emergencyVetPhone === 'string' ? c.emergencyVetPhone.trim().slice(0, 32) : '',
  };
}

export function sanitizeRemoteSighting(raw: unknown): Sighting | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id.trim().slice(0, 64) : '';
  const lat = Number(r.lat);
  const lng = Number(r.lng);
  if (!id || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  const createdMs = Date.parse(String(r.createdAt || ''));
  const spottedMs = Date.parse(String(r.spottedAt || ''));
  const nowIso = new Date().toISOString();
  const createdAt = Number.isFinite(createdMs) ? new Date(createdMs).toISOString() : nowIso;
  const spottedAt = Number.isFinite(spottedMs) ? new Date(spottedMs).toISOString() : createdAt;

  const rawBehavior = String(r.behavior || 'passing') as BehaviorType;
  const behavior = ALLOWED_BEHAVIORS.has(rawBehavior) ? rawBehavior : 'passing';
  const rawDirection = String(r.direction || 'unknown') as TravelDirection;
  const confirmations = Math.max(0, Math.min(10000, Math.round(Number(r.confirmations)) || 0));

  const rawIncident = String(r.incidentType || '') as IncidentType;
  const incidentType: IncidentType = ALLOWED_INCIDENTS.has(rawIncident)
    ? rawIncident
    : behavior === 'den_pups'
    ? 'den'
    : 'sighting';

  const rawTarget = String(r.attackTarget || '') as AttackTarget;
  const rawInjury = String(r.injurySeverity || '') as InjurySeverity;
  const rawContext = String(r.petContext || '') as PetContext;
  const rawAuth = String(r.authoritiesNotified || '') as AuthoritiesStatus;

  const rawVerify = String(r.verificationStatus || '');
  const verificationStatus: VerificationStatus =
    rawVerify === 'verified' ? 'verified' : confirmations >= 2 ? 'community' : 'unverified';

  return {
    id,
    createdAt,
    spottedAt,
    lat: roundPrivacyCoord(lat),
    lng: roundPrivacyCoord(lng),
    count: Math.max(1, Math.min(20, Math.round(Number(r.count)) || 1)),
    behavior,
    direction: ALLOWED_DIRECTIONS.has(rawDirection) ? rawDirection : 'unknown',
    landmark: typeof r.landmark === 'string' ? r.landmark.trim().slice(0, 120) : '',
    notes: typeof r.notes === 'string' ? r.notes.trim().slice(0, 320) : '',
    reporter: typeof r.reporter === 'string' ? r.reporter.trim().slice(0, 40) : '',
    confirmations,
    incidentType,
    attackTarget:
      incidentType === 'attack' && ALLOWED_ATTACK_TARGETS.has(rawTarget) ? rawTarget : undefined,
    injurySeverity:
      incidentType === 'attack' && ALLOWED_INJURY.has(rawInjury) ? rawInjury : undefined,
    petContext:
      incidentType === 'attack' && ALLOWED_PET_CONTEXT.has(rawContext) ? rawContext : undefined,
    authoritiesNotified:
      incidentType === 'attack' && ALLOWED_AUTHORITIES.has(rawAuth) ? rawAuth : undefined,
    verificationStatus,
    caseNumber: typeof r.caseNumber === 'string' ? r.caseNumber.trim().slice(0, 40) : undefined,
    verificationNote:
      typeof r.verificationNote === 'string' ? r.verificationNote.trim().slice(0, 160) : undefined,
    isDemo: Boolean(r.isDemo),
  };
}

const LOCAL_SIGHTINGS_KEY = 'coyotetracker_sightings_v1';
const CLOUD_CACHE_KEY = 'coyotetracker_cloud_cache_v1';
const OWN_IDS_KEY = 'coyotetracker_own_ids_v1';
const CONFIRMED_IDS_KEY = 'coyotetracker_confirmed_ids_v1';
const FLAGGED_IDS_KEY = 'coyotetracker_flagged_ids_v1';

export interface CloudFetchResult {
  sightings: Sighting[];
  pinRequired: boolean;
  neighborhoodName: string;
  adminPinEnabled: boolean;
  emailAlertsEnabled: boolean;
  ntfyTopic: string;
  contacts: DirectoryContacts;
}

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function generateSightingId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ct_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `ct_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function readOwnIds(): Set<string> {
  return new Set(readJsonArray<string>(OWN_IDS_KEY));
}

export function markOwnId(id: string): void {
  const ids = readJsonArray<string>(OWN_IDS_KEY);
  if (!ids.includes(id)) {
    ids.push(id);
    writeJsonArray(OWN_IDS_KEY, ids.slice(-100));
  }
}

export function readConfirmedIds(): Set<string> {
  return new Set(readJsonArray<string>(CONFIRMED_IDS_KEY));
}

export function markConfirmedId(id: string): void {
  const ids = readJsonArray<string>(CONFIRMED_IDS_KEY);
  if (!ids.includes(id)) {
    ids.push(id);
    writeJsonArray(CONFIRMED_IDS_KEY, ids.slice(-200));
  }
}

export function readFlaggedIds(): Set<string> {
  return new Set(readJsonArray<string>(FLAGGED_IDS_KEY));
}

export function markFlaggedId(id: string): void {
  const ids = readJsonArray<string>(FLAGGED_IDS_KEY);
  if (!ids.includes(id)) {
    ids.push(id);
    writeJsonArray(FLAGGED_IDS_KEY, ids.slice(-200));
  }
}

export function readLocalSightings(): Sighting[] {
  const raw = readJsonArray<unknown>(LOCAL_SIGHTINGS_KEY);
  const normalized = raw
    .map((item) => sanitizeRemoteSighting(item))
    .filter((item): item is Sighting => item !== null);
  return sortSightingsNewest(normalized);
}

export function writeLocalSightings(sightings: Sighting[]): void {
  writeJsonArray(LOCAL_SIGHTINGS_KEY, sortSightingsNewest(sightings));
}

export function readCachedCloudSightings(): Sighting[] {
  const raw = readJsonArray<unknown>(CLOUD_CACHE_KEY);
  const normalized = raw
    .map((item) => sanitizeRemoteSighting(item))
    .filter((item): item is Sighting => item !== null);
  return sortSightingsNewest(normalized);
}

export function sortSightingsNewest(sightings: Sighting[]): Sighting[] {
  return [...sightings].sort(
    (a, b) => new Date(b.spottedAt).getTime() - new Date(a.spottedAt).getTime()
  );
}

export function createSampleNeighborhoodSightings(centerLat: number, centerLng: number): Sighting[] {
  const now = Date.now();
  const min = 60 * 1000;
  const hr = 60 * min;

  return [
    {
      id: generateSightingId(),
      createdAt: new Date(now - 35 * min).toISOString(),
      spottedAt: new Date(now - 35 * min).toISOString(),
      lat: Number((centerLat + 0.0024).toFixed(6)),
      lng: Number((centerLng - 0.0028).toFixed(6)),
      count: 2,
      behavior: 'lingering',
      direction: 'NE',
      landmark: 'Oak Creek Trailhead (Sample)',
      notes: 'Pair trotting along the greenbelt edge near dusk. Keep small dogs leashed.',
      reporter: 'Demo Neighbor',
      confirmations: 3,
      incidentType: 'sighting',
      verificationStatus: 'community',
      isDemo: true,
    },
    {
      id: generateSightingId(),
      createdAt: new Date(now - 3.5 * hr).toISOString(),
      spottedAt: new Date(now - 3.5 * hr).toISOString(),
      lat: Number((centerLat - 0.0019).toFixed(6)),
      lng: Number((centerLng + 0.0022).toFixed(6)),
      count: 1,
      behavior: 'approached',
      direction: 'W',
      landmark: 'Maple & 4th Park (Sample)',
      notes: 'Followed a leashed terrier briefly before waving arms scared it off.',
      reporter: 'Demo Walker',
      confirmations: 2,
      incidentType: 'sighting',
      verificationStatus: 'community',
      isDemo: true,
    },
    {
      id: generateSightingId(),
      createdAt: new Date(now - 14 * hr).toISOString(),
      spottedAt: new Date(now - 14 * hr).toISOString(),
      lat: Number((centerLat + 0.0038).toFixed(6)),
      lng: Number((centerLng + 0.0031).toFixed(6)),
      count: 1,
      behavior: 'den_pups',
      direction: 'stationary',
      landmark: 'Cedar Culvert & Woods (Sample)',
      notes: 'Adult spotted guarding dry culvert opening; pups heard nearby.',
      reporter: 'Demo Resident',
      confirmations: 1,
      incidentType: 'den',
      verificationStatus: 'unverified',
      isDemo: true,
    },
  ];
}

export function createLocalSighting(input: NewSightingInput): Sighting {
  const nowIso = new Date().toISOString();
  const incidentType: IncidentType = input.incidentType
    ? input.incidentType
    : input.behavior === 'den_pups'
    ? 'den'
    : 'sighting';

  const sighting: Sighting = {
    id: generateSightingId(),
    createdAt: nowIso,
    spottedAt: input.spottedAt || nowIso,
    lat: roundPrivacyCoord(input.lat),
    lng: roundPrivacyCoord(input.lng),
    count: Math.max(1, Math.min(20, Math.round(input.count) || 1)),
    behavior: input.behavior,
    direction: input.direction,
    landmark: input.landmark.trim(),
    notes: input.notes.trim(),
    reporter: input.reporter.trim(),
    confirmations: 1,
    incidentType,
    attackTarget: incidentType === 'attack' ? input.attackTarget : undefined,
    injurySeverity: incidentType === 'attack' ? input.injurySeverity : undefined,
    petContext: incidentType === 'attack' ? input.petContext : undefined,
    authoritiesNotified: incidentType === 'attack' ? input.authoritiesNotified : undefined,
    verificationStatus: 'unverified',
  };
  const existing = readLocalSightings();
  writeLocalSightings([sighting, ...existing]);
  markOwnId(sighting.id);
  markConfirmedId(sighting.id);
  return sighting;
}

export function deleteLocalSighting(id: string): Sighting[] {
  const next = readLocalSightings().filter((item) => item.id !== id);
  writeLocalSightings(next);
  return next;
}

export function confirmLocalSighting(id: string): Sighting[] {
  const next = readLocalSightings().map((item) => {
    if (item.id !== id) return item;
    const confirmations = item.confirmations + 1;
    const verificationStatus: VerificationStatus =
      item.verificationStatus === 'verified'
        ? 'verified'
        : confirmations >= 2
        ? 'community'
        : 'unverified';
    return { ...item, confirmations, verificationStatus };
  });
  writeLocalSightings(next);
  markConfirmedId(id);
  return next;
}

export function verifyLocalSighting(
  id: string,
  status: VerificationStatus,
  caseNumber = '',
  verificationNote = ''
): Sighting[] {
  const next = readLocalSightings().map((item) => {
    if (item.id !== id) return item;
    const resolvedStatus: VerificationStatus =
      status === 'verified' ? 'verified' : item.confirmations >= 2 ? 'community' : 'unverified';
    return {
      ...item,
      verificationStatus: resolvedStatus,
      caseNumber: caseNumber.trim() || undefined,
      verificationNote: verificationNote.trim() || undefined,
    };
  });
  writeLocalSightings(next);
  return next;
}

export async function fetchCloudSightings(apiUrl: string): Promise<CloudFetchResult> {
  const separator = apiUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${apiUrl}${separator}action=list`, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!res.ok) {
    throw new Error(`Sync request failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    sightings?: Sighting[];
    pinRequired?: boolean;
    neighborhoodName?: string;
    adminPinEnabled?: boolean;
    emailAlertsEnabled?: boolean;
    ntfyTopic?: string;
    contacts?: DirectoryContacts;
  };
  if (!data.ok || !Array.isArray(data.sightings)) {
    throw new Error(data.error || 'Unexpected response from Google Apps Script');
  }
  const validSightings = data.sightings
    .map((item) => sanitizeRemoteSighting(item))
    .filter((item): item is Sighting => item !== null);
  const sorted = sortSightingsNewest(validSightings);
  writeJsonArray(CLOUD_CACHE_KEY, sorted);
  return {
    sightings: sorted,
    pinRequired: Boolean(data.pinRequired),
    neighborhoodName: data.neighborhoodName || 'Neighborhood Watch',
    adminPinEnabled: Boolean(data.adminPinEnabled),
    emailAlertsEnabled: Boolean(data.emailAlertsEnabled),
    ntfyTopic: typeof data.ntfyTopic === 'string' ? data.ntfyTopic.trim() : '',
    contacts: sanitizeContacts(data.contacts),
  };
}

export async function testCloudConnection(
  apiUrl: string
): Promise<{ pinRequired: boolean; neighborhoodName: string }> {
  const separator = apiUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${apiUrl}${separator}action=ping`, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!res.ok) {
    throw new Error(`Endpoint returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    pinRequired?: boolean;
    neighborhoodName?: string;
  };
  if (!data.ok) {
    throw new Error(data.error || 'Endpoint did not return ok: true');
  }
  return {
    pinRequired: Boolean(data.pinRequired),
    neighborhoodName: data.neighborhoodName || 'Neighborhood Watch',
  };
}

export async function createCloudSighting(
  apiUrl: string,
  input: NewSightingInput,
  pin: string
): Promise<Sighting> {
  const id = generateSightingId();
  // Use text/plain to keep Google Apps Script requests CORS-simple (no preflight OPTIONS).
  const res = await fetch(apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'create',
      pin,
      sighting: {
        id,
        ...input,
        confirmations: 1,
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Failed to save sighting (HTTP ${res.status})`);
  }
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    sighting?: Sighting;
  };
  const sanitized = sanitizeRemoteSighting(data.sighting);
  if (!data.ok || !sanitized) {
    throw new Error(data.error || 'Could not save sighting to Google Sheet');
  }
  markOwnId(sanitized.id);
  markConfirmedId(sanitized.id);
  return sanitized;
}

export async function confirmCloudSighting(apiUrl: string, id: string): Promise<number> {
  const res = await fetch(apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'confirm', id }),
  });
  if (!res.ok) {
    throw new Error(`Confirmation failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { ok?: boolean; error?: string; confirmations?: number };
  if (!data.ok || typeof data.confirmations !== 'number') {
    throw new Error(data.error || 'Could not confirm sighting');
  }
  markConfirmedId(id);
  return data.confirmations;
}

export async function flagCloudSighting(
  apiUrl: string,
  id: string,
  pin = ''
): Promise<{ hidden: boolean }> {
  const res = await fetch(apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'flag', id, pin }),
  });
  if (!res.ok) {
    throw new Error(`Flag request failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { ok?: boolean; error?: string; hidden?: boolean };
  if (!data.ok) {
    throw new Error(data.error || 'Could not flag sighting');
  }
  markFlaggedId(id);
  return { hidden: Boolean(data.hidden) };
}

export async function verifyCloudSighting(
  apiUrl: string,
  id: string,
  adminPin: string,
  verificationStatus: VerificationStatus,
  caseNumber = '',
  verificationNote = ''
): Promise<{ verificationStatus: VerificationStatus; caseNumber: string; verificationNote: string }> {
  const res = await fetch(apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'verify',
      id,
      adminPin,
      verificationStatus,
      caseNumber,
      verificationNote,
    }),
  });
  if (!res.ok) {
    throw new Error(`Verification request failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    verificationStatus?: VerificationStatus;
    caseNumber?: string;
    verificationNote?: string;
  };
  if (!data.ok) {
    throw new Error(data.error || 'Could not update verification status');
  }
  return {
    verificationStatus: data.verificationStatus === 'verified' ? 'verified' : 'unverified',
    caseNumber: data.caseNumber || '',
    verificationNote: data.verificationNote || '',
  };
}

export async function subscribeCloudAlerts(
  apiUrl: string,
  input: AlertSubscriptionInput
): Promise<{ message: string }> {
  const res = await fetch(apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'subscribe',
      ...input,
    }),
  });
  if (!res.ok) {
    throw new Error(`Subscription request failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
  if (!data.ok) {
    throw new Error(data.error || 'Could not save alert subscription');
  }
  return { message: data.message || 'Subscribed to neighborhood alerts' };
}

export async function unsubscribeCloudAlerts(
  apiUrl: string,
  email: string
): Promise<{ message: string }> {
  const res = await fetch(apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'unsubscribe',
      email,
    }),
  });
  if (!res.ok) {
    throw new Error(`Unsubscribe request failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
  if (!data.ok) {
    throw new Error(data.error || 'Could not unsubscribe');
  }
  return { message: data.message || 'Unsubscribed from email alerts' };
}
