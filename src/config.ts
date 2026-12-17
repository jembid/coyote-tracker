import { DEFAULT_CONTACTS, type DirectoryContacts, type WatchZone } from './types/sighting';

/**
 * Default Google Apps Script Web App URL baked into the live app so every neighbor connects automatically.
 */
export const DEFAULT_API_URL =
  'https://script.google.com/macros/s/AKfycbye8uHWbzCZUdtlECB3ptjgbwoPIDdPlcAfQtVkhzd5DnKtIrWpgJ07eYy8HXTJTUnF/exec';

export const DEFAULT_CENTER: [number, number] = [39.8283, -98.5795];
export const DEFAULT_ZOOM_OVERVIEW = 4;
export const DEFAULT_ZOOM_NEIGHBORHOOD = 15;
export const CAUTION_RADIUS_METERS = 250;
export const ATTACK_CAUTION_RADIUS_METERS = 400;
export const DEN_TERRITORY_RADIUS_METERS = 500;

export const FWC_HOTLINE_DISPLAY = '888-404-3922';
export const FWC_HOTLINE_TEL = 'tel:+18884043922';
export const FWC_COYOTE_URL = 'https://myfwc.com/conservation/you-conserve/wildlife/coyotes/';
export const FWC_ALERT_URL = 'https://myfwc.com/contact/wildlife-alert/';

const KEY_API_URL = 'coyotetracker_api_url_v1';
const KEY_PIN = 'coyotetracker_pin_v1';
const KEY_MAP_VIEW = 'coyotetracker_map_view_v1';
const KEY_WATCH_ZONE = 'coyotetracker_watch_zone_v1';
const KEY_CHECKLIST = 'coyotetracker_checklist_v1';
const KEY_LOCAL_CONTACTS = 'coyotetracker_local_contacts_v1';

export interface SavedMapView {
  lat: number;
  lng: number;
  zoom: number;
}

const APPS_SCRIPT_EXEC_PATH_RE = /^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

export function isValidAppsScriptUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      !parsed.username &&
      !parsed.password &&
      APPS_SCRIPT_EXEC_PATH_RE.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export function readConfiguredApiUrl(): string {
  try {
    const stored = localStorage.getItem(KEY_API_URL);
    if (stored && isValidAppsScriptUrl(stored)) {
      return stored.trim();
    }
    if (stored) {
      localStorage.removeItem(KEY_API_URL);
    }
  } catch {
    // ignore storage errors
  }

  return DEFAULT_API_URL;
}

export function saveConfiguredApiUrl(apiUrl: string): void {
  try {
    const trimmed = apiUrl.trim();
    if (!trimmed) {
      localStorage.removeItem(KEY_API_URL);
    } else {
      localStorage.setItem(KEY_API_URL, trimmed);
    }
  } catch {
    // ignore storage errors
  }
}

export function readSavedPin(): string {
  try {
    return localStorage.getItem(KEY_PIN) || '';
  } catch {
    return '';
  }
}

export function savePin(pin: string): void {
  try {
    if (!pin.trim()) {
      localStorage.removeItem(KEY_PIN);
    } else {
      localStorage.setItem(KEY_PIN, pin.trim());
    }
  } catch {
    // ignore
  }
}

export function readSavedMapView(): SavedMapView | null {
  try {
    const raw = localStorage.getItem(KEY_MAP_VIEW);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedMapView>;
    if (
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      typeof parsed.zoom === 'number' &&
      Number.isFinite(parsed.lat) &&
      Number.isFinite(parsed.lng) &&
      Number.isFinite(parsed.zoom)
    ) {
      return { lat: parsed.lat, lng: parsed.lng, zoom: parsed.zoom };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveMapView(view: SavedMapView): void {
  try {
    localStorage.setItem(KEY_MAP_VIEW, JSON.stringify(view));
  } catch {
    // ignore
  }
}

export function readWatchZone(): WatchZone | null {
  try {
    const raw = localStorage.getItem(KEY_WATCH_ZONE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WatchZone>;
    if (
      typeof parsed.lat !== 'number' ||
      typeof parsed.lng !== 'number' ||
      !Number.isFinite(parsed.lat) ||
      !Number.isFinite(parsed.lng)
    ) {
      return null;
    }
    return {
      enabled: Boolean(parsed.enabled),
      lat: parsed.lat,
      lng: parsed.lng,
      radiusMeters:
        typeof parsed.radiusMeters === 'number' && Number.isFinite(parsed.radiusMeters)
          ? Math.max(200, Math.min(8047, parsed.radiusMeters))
          : 805,
      label: typeof parsed.label === 'string' && parsed.label.trim() ? parsed.label.trim() : 'My Watch Zone',
      alertTypes:
        parsed.alertTypes === 'elevated' || parsed.alertTypes === 'attacks' ? parsed.alertTypes : 'all',
      lastCheckedAt:
        typeof parsed.lastCheckedAt === 'string' && parsed.lastCheckedAt
          ? parsed.lastCheckedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveWatchZone(zone: WatchZone): void {
  try {
    localStorage.setItem(KEY_WATCH_ZONE, JSON.stringify(zone));
  } catch {
    // ignore
  }
}

export function clearWatchZone(): void {
  try {
    localStorage.removeItem(KEY_WATCH_ZONE);
  } catch {
    // ignore
  }
}

export function readChecklistState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(KEY_CHECKLIST);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function saveChecklistState(state: Record<string, boolean>): void {
  try {
    localStorage.setItem(KEY_CHECKLIST, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function readLocalContacts(): DirectoryContacts {
  try {
    const raw = localStorage.getItem(KEY_LOCAL_CONTACTS);
    if (!raw) return { ...DEFAULT_CONTACTS };
    const parsed = JSON.parse(raw) as Partial<DirectoryContacts>;
    return {
      animalControlName: typeof parsed.animalControlName === 'string' ? parsed.animalControlName : '',
      animalControlPhone: typeof parsed.animalControlPhone === 'string' ? parsed.animalControlPhone : '',
      emergencyVetName: typeof parsed.emergencyVetName === 'string' ? parsed.emergencyVetName : '',
      emergencyVetPhone: typeof parsed.emergencyVetPhone === 'string' ? parsed.emergencyVetPhone : '',
    };
  } catch {
    return { ...DEFAULT_CONTACTS };
  }
}

export function saveLocalContacts(contacts: DirectoryContacts): void {
  try {
    localStorage.setItem(KEY_LOCAL_CONTACTS, JSON.stringify(contacts));
  } catch {
    // ignore
  }
}

export function buildNeighborShareUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}
