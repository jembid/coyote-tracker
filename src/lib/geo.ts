import type {
  FreshnessTier,
  LatLngPoint,
  NeighborhoodAlertSummary,
  Sighting,
  TimeFilter,
} from '../types/sighting';

const EARTH_RADIUS_METERS = 6371000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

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
  nowMs = Date.now()
): Sighting[] {
  if (filter === 'all') return sightings;
  const maxAgeMs: Record<Exclude<TimeFilter, 'all'>, number> = {
    '6h': 6 * HOUR_MS,
    '24h': 24 * HOUR_MS,
    '7d': 7 * DAY_MS,
    '30d': 30 * DAY_MS,
  };
  const cutoff = nowMs - maxAgeMs[filter];
  return sightings.filter((item) => {
    const ts = new Date(item.spottedAt).getTime();
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

export function summarizeNeighborhoodAlert(
  sightings: Sighting[],
  userPos: LatLngPoint | null,
  nowMs = Date.now()
): NeighborhoodAlertSummary {
  let activeCount = 0;
  let recentCount = 0;
  let hasElevatedActive = false;
  let nearestActiveMeters: number | null = null;
  let nearestSighting: Sighting | null = null;

  for (const s of sightings) {
    const tier = getFreshnessTier(s.spottedAt, nowMs);
    if (tier === 'active') {
      activeCount += 1;
      if (s.behavior === 'approached' || s.behavior === 'den_pups') {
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
  if (hasElevatedActive || activeCount >= 3 || (nearestActiveMeters !== null && nearestActiveMeters <= 400)) {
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
    totalInWindow: sightings.length,
    nearestActiveMeters,
    nearestSighting,
  };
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
