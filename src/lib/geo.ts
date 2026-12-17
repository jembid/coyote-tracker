import {
  ATTACK_TARGET_OPTIONS,
  INCIDENT_META,
  INJURY_SEVERITY_OPTIONS,
  PET_CONTEXT_OPTIONS,
  type CategoryFilter,
  type FreshnessTier,
  type LatLngPoint,
  type NeighborhoodAlertSummary,
  type Sighting,
  type TimeFilter,
  type WatchZone,
} from '../types/sighting';

const EARTH_RADIUS_METERS = 6371000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const SEASONAL_DEN_MAX_AGE_MS = 120 * DAY_MS;

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '';
  const feet = meters * 3.28084;
  if (feet < 950) {
    const roundedFeet = Math.max(25, Math.round(feet / 25) * 25);
    return `${roundedFeet} ft`;
  }
  const miles = meters / 1609.344;
  if (miles < 10) {
    return `${miles.toFixed(1)} mi`;
  }
  return `${Math.round(miles)} mi`;
}

export function getFreshnessTier(spottedAtIso: string, nowMs = Date.now()): FreshnessTier {
  const spottedMs = new Date(spottedAtIso).getTime();
  if (!Number.isFinite(spottedMs)) return 'older';
  const ageMs = Math.max(0, nowMs - spottedMs);
  if (ageMs < 6 * HOUR_MS) return 'active';
  if (ageMs < 24 * HOUR_MS) return 'recent';
  if (ageMs < 7 * DAY_MS) return 'week';
  return 'older';
}

export function getFreshnessLabel(tier: FreshnessTier): string {
  switch (tier) {
    case 'active':
      return 'Active <6h';
    case 'recent':
      return 'Recent <24h';
    case 'week':
      return 'Past 7d';
    case 'older':
      return 'Earlier';
  }
}

export function formatRelativeTime(isoString: string, nowMs = Date.now()): string {
  const ts = new Date(isoString).getTime();
  if (!Number.isFinite(ts)) return 'Unknown time';
  const diffMs = Math.max(0, nowMs - ts);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatExactDateTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function filterSightingsByTime(
  sightings: Sighting[],
  filter: TimeFilter,
  nowMs = Date.now(),
  includeSeasonalDens = false
): Sighting[] {
  if (filter === 'all') return sightings;
  const maxAgeMs: Record<Exclude<TimeFilter, 'all'>, number> = {
    '6h': 6 * HOUR_MS,
    '24h': 24 * HOUR_MS,
    '7d': 7 * DAY_MS,
    '30d': 30 * DAY_MS,
  };
  const cutoff = nowMs - maxAgeMs[filter];
  const denCutoff = nowMs - SEASONAL_DEN_MAX_AGE_MS;

  return sightings.filter((item) => {
    const ts = new Date(item.spottedAt).getTime();
    if (!Number.isFinite(ts)) return false;
    if (ts >= cutoff) return true;
    const isDen = item.incidentType === 'den' || item.behavior === 'den_pups';
    if (isDen && (filter === '30d' || includeSeasonalDens)) {
      return ts >= denCutoff;
    }
    return false;
  });
}

export function filterSightingsByCategory(
  sightings: Sighting[],
  category: CategoryFilter
): Sighting[] {
  if (category === 'all') return sightings;
  return sightings.filter((item) => item.incidentType === category);
}

export function summarizeNeighborhoodAlert(
  sightings: Sighting[],
  userPos: LatLngPoint | null,
  nowMs = Date.now()
): NeighborhoodAlertSummary {
  let activeCount = 0;
  let recentCount = 0;
  let attackCount = 0;
  let denCount = 0;
  let hasElevatedActive = false;
  let hasRecentAttack = false;
  let nearestActiveMeters: number | null = null;
  let nearestSighting: Sighting | null = null;

  for (const s of sightings) {
    if (s.incidentType === 'attack') {
      attackCount += 1;
      const ts = new Date(s.spottedAt).getTime();
      if (Number.isFinite(ts) && nowMs - ts <= 7 * DAY_MS) {
        hasRecentAttack = true;
      }
    } else if (s.incidentType === 'den' || s.behavior === 'den_pups') {
      denCount += 1;
    }

    const tier = getFreshnessTier(s.spottedAt, nowMs);
    if (tier === 'active') {
      activeCount += 1;
      if (s.incidentType === 'attack' || s.behavior === 'approached' || s.behavior === 'den_pups') {
        hasElevatedActive = true;
      }
      if (userPos) {
        const dist = haversineMeters(userPos.lat, userPos.lng, s.lat, s.lng);
        if (nearestActiveMeters === null || dist < nearestActiveMeters) {
          nearestActiveMeters = dist;
          nearestSighting = s;
        }
      }
    } else if (tier === 'recent') {
      recentCount += 1;
    }
  }

  let level: NeighborhoodAlertSummary['level'] = 'clear';
  if (
    hasElevatedActive ||
    hasRecentAttack ||
    activeCount >= 3 ||
    (nearestActiveMeters !== null && nearestActiveMeters <= 400)
  ) {
    level = 'high';
  } else if (activeCount > 0) {
    level = 'active';
  } else if (recentCount > 0) {
    level = 'recent';
  }

  return {
    level,
    activeCount,
    recentCount,
    attackCount,
    denCount,
    totalInWindow: sightings.length,
    nearestActiveMeters,
    nearestSighting,
  };
}

export interface TimeOfDaySlot {
  key: 'dawn' | 'day' | 'dusk' | 'night';
  label: string;
  count: number;
  percent: number;
}

export function computeTimeOfDayBreakdown(sightings: Sighting[]): TimeOfDaySlot[] {
  const counts = { dawn: 0, day: 0, dusk: 0, night: 0 };
  for (const s of sightings) {
    const d = new Date(s.spottedAt);
    if (Number.isNaN(d.getTime())) continue;
    const hr = d.getHours();
    if (hr >= 5 && hr < 8) counts.dawn += 1;
    else if (hr >= 8 && hr < 17) counts.day += 1;
    else if (hr >= 17 && hr < 21) counts.dusk += 1;
    else counts.night += 1;
  }
  const total = sightings.length || 1;
  return [
    { key: 'dawn', label: 'Dawn (5–8a)', count: counts.dawn, percent: Math.round((counts.dawn / total) * 100) },
    { key: 'day', label: 'Day (8a–5p)', count: counts.day, percent: Math.round((counts.day / total) * 100) },
    { key: 'dusk', label: 'Dusk (5–9p)', count: counts.dusk, percent: Math.round((counts.dusk / total) * 100) },
    { key: 'night', label: 'Night (9p–5a)', count: counts.night, percent: Math.round((counts.night / total) * 100) },
  ];
}

export interface TerritoryCluster {
  id: string;
  centerLat: number;
  centerLng: number;
  pointCount: number;
  denCount: number;
  polygon: Array<[number, number]>;
}

function cross(o: [number, number], a: [number, number], b: [number, number]): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function buildPaddedPolygon(points: Array<[number, number]>, padDeg = 0.0014): Array<[number, number]> {
  let sumLat = 0;
  let sumLng = 0;
  for (const [lat, lng] of points) {
    sumLat += lat;
    sumLng += lng;
  }
  const cLat = sumLat / points.length;
  const cLng = sumLng / points.length;

  let hull: Array<[number, number]> = [];
  if (points.length >= 3) {
    const sorted = [...points].sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
    const lower: Array<[number, number]> = [];
    for (const p of sorted) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
        lower.pop();
      }
      lower.push(p);
    }
    const upper: Array<[number, number]> = [];
    for (let i = sorted.length - 1; i >= 0; i--) {
      const p = sorted[i];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
        upper.pop();
      }
      upper.push(p);
    }
    lower.pop();
    upper.pop();
    hull = [...lower, ...upper];
  }

  if (hull.length < 3) {
    // Fallback diamond around center for collinear or 2-point clusters
    const maxOffsetLat = Math.max(...points.map((p) => Math.abs(p[0] - cLat)), 0) + padDeg;
    const maxOffsetLng = Math.max(...points.map((p) => Math.abs(p[1] - cLng)), 0) + padDeg;
    return [
      [cLat + maxOffsetLat, cLng],
      [cLat, cLng + maxOffsetLng],
      [cLat - maxOffsetLat, cLng],
      [cLat, cLng - maxOffsetLng],
    ];
  }

  return hull.map(([lat, lng]) => {
    const dLat = lat - cLat;
    const dLng = lng - cLng;
    const len = Math.hypot(dLat, dLng) || 1;
    return [lat + (dLat / len) * padDeg, lng + (dLng / len) * padDeg];
  });
}

export function computeTerritoryClusters(sightings: Sighting[]): TerritoryCluster[] {
  const n = sightings.length;
  if (n < 2) return [];

  const visited = new Uint8Array(n);
  const clusters: TerritoryCluster[] = [];
  const LINK_RADIUS_METERS = 700;

  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    const queue = [i];
    visited[i] = 1;
    const group: Sighting[] = [];

    while (queue.length > 0) {
      const idx = queue.pop()!;
      const cur = sightings[idx];
      group.push(cur);
      for (let j = 0; j < n; j++) {
        if (visited[j]) continue;
        if (haversineMeters(cur.lat, cur.lng, sightings[j].lat, sightings[j].lng) <= LINK_RADIUS_METERS) {
          visited[j] = 1;
          queue.push(j);
        }
      }
    }

    const denCount = group.filter((s) => s.incidentType === 'den' || s.behavior === 'den_pups').length;
    if (group.length >= 3 || (denCount >= 1 && group.length >= 2)) {
      const centerLat = group.reduce((acc, s) => acc + s.lat, 0) / group.length;
      const centerLng = group.reduce((acc, s) => acc + s.lng, 0) / group.length;
      const polygon = buildPaddedPolygon(group.map((s) => [s.lat, s.lng]));
      clusters.push({
        id: `cluster_${group[0].id}`,
        centerLat,
        centerLng,
        pointCount: group.length,
        denCount,
        polygon,
      });
    }
  }

  return clusters;
}

export function computeWatchZoneAlerts(
  sightings: Sighting[],
  watchZone: WatchZone | null
): { matching: Sighting[]; unreadCount: number } {
  if (!watchZone || !watchZone.enabled) {
    return { matching: [], unreadCount: 0 };
  }

  const lastCheckedMs = Date.parse(watchZone.lastCheckedAt || '') || 0;
  const matching = sightings.filter((s) => {
    if (s.isDemo) return false;
    const dist = haversineMeters(watchZone.lat, watchZone.lng, s.lat, s.lng);
    if (dist > watchZone.radiusMeters) return false;
    if (watchZone.alertTypes === 'attacks') {
      return s.incidentType === 'attack';
    }
    if (watchZone.alertTypes === 'elevated') {
      return (
        s.incidentType === 'attack' ||
        s.incidentType === 'den' ||
        s.behavior === 'approached' ||
        s.behavior === 'den_pups'
      );
    }
    return true;
  });

  const unreadCount = matching.filter((s) => {
    const ts = Date.parse(s.createdAt || s.spottedAt);
    return Number.isFinite(ts) && ts > lastCheckedMs;
  }).length;

  return { matching, unreadCount };
}

function findOptionLabel<T extends string>(options: Array<{ value: T; label: string }>, val?: T): string {
  if (!val) return '';
  return options.find((o) => o.value === val)?.label || val;
}

export function buildFwcSummaryText(sighting: Sighting): string {
  const typeLabel = INCIDENT_META[sighting.incidentType].label;
  const lines = [
    `CoyoteTracker Incident Report (${typeLabel})`,
    `Date/Time: ${formatExactDateTime(sighting.spottedAt)} (${sighting.spottedAt})`,
    `Location: ${sighting.landmark || 'Unspecified'} (${sighting.lat.toFixed(4)}, ${sighting.lng.toFixed(4)})`,
    `Coyotes: ${sighting.count >= 5 ? '5+' : sighting.count} · Behavior: ${sighting.behavior}`,
  ];
  if (sighting.incidentType === 'attack') {
    const target = findOptionLabel(ATTACK_TARGET_OPTIONS, sighting.attackTarget);
    const injury = findOptionLabel(INJURY_SEVERITY_OPTIONS, sighting.injurySeverity);
    const context = findOptionLabel(PET_CONTEXT_OPTIONS, sighting.petContext);
    lines.push(
      `Attack Details: Target=${target || 'Unspecified'}, Injury=${injury || 'Unspecified'}, Context=${
        context || 'Unspecified'
      }, Authorities Notified=${sighting.authoritiesNotified || 'unknown'}`
    );
  }
  if (sighting.caseNumber) {
    lines.push(`Case #: ${sighting.caseNumber}`);
  }
  if (sighting.notes) {
    lines.push(`Notes: ${sighting.notes}`);
  }
  return lines.join('\n');
}

function escapeCsvCell(value: unknown): string {
  let str = String(value == null ? '' : value).replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRegistryCsv(sightings: Sighting[]): string {
  const headers = [
    'id',
    'incidentType',
    'verificationStatus',
    'caseNumber',
    'spottedAt',
    'landmark',
    'lat',
    'lng',
    'count',
    'behavior',
    'attackTarget',
    'injurySeverity',
    'petContext',
    'confirmations',
    'notes',
    'verificationNote',
  ];

  const rows = sightings.map((s) =>
    [
      s.id,
      s.incidentType,
      s.verificationStatus,
      s.caseNumber || '',
      s.spottedAt,
      s.landmark,
      s.lat.toFixed(4),
      s.lng.toFixed(4),
      s.count,
      s.behavior,
      s.attackTarget || '',
      s.injurySeverity || '',
      s.petContext || '',
      s.confirmations,
      s.notes,
      s.verificationNote || '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}

export function buildCompassBearing(fromLat: number, fromLng: number, toLat: number, toLng: number): string {
  const dLng = ((toLng - fromLng) * Math.PI) / 180;
  const lat1 = (fromLat * Math.PI) / 180;
  const lat2 = (toLat * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export async function reverseGeocodeLandmark(lat: number, lng: number): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3800);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat.toFixed(6)
      )}&lon=${encodeURIComponent(lng.toFixed(6))}&zoom=17`,
      {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      }
    );
    if (!res.ok) return '';
    const data = (await res.json()) as {
      address?: {
        road?: string;
        neighbourhood?: string;
        suburb?: string;
        park?: string;
        pedestrian?: string;
      };
      name?: string;
    };
    const addr = data.address;
    if (!addr) return data.name || '';
    const primary = addr.park || addr.road || addr.pedestrian || data.name || '';
    const area = addr.neighbourhood || addr.suburb || '';
    if (primary && area && primary !== area) return `${primary}, ${area}`;
    return primary || area || '';
  } catch {
    return '';
  } finally {
    window.clearTimeout(timer);
  }
}
