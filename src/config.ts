/**
 * Optional hardcoded Google Apps Script Web App URL.
 * Leave blank ('') to configure dynamically in the app or via `?api=<web-app-url>` share links.
 * To pre-connect every neighbor automatically on the bare URL, paste your `/exec` URL below and rebuild.
 */
export const DEFAULT_API_URL = '';

export const GOOGLE_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1Fl5f96mYc9ODW3x9NXVbL6k3JBAAruDe7y-9A7BBsuA/edit';

export const DEFAULT_CENTER: [number, number] = [39.8283, -98.5795];
export const DEFAULT_ZOOM_OVERVIEW = 4;
export const DEFAULT_ZOOM_NEIGHBORHOOD = 15;
export const CAUTION_RADIUS_METERS = 250;

const KEY_API_URL = 'coyotetracker_api_url_v1';
const KEY_PIN = 'coyotetracker_pin_v1';
const KEY_MAP_VIEW = 'coyotetracker_map_view_v1';

export interface SavedMapView {
  lat: number;
  lng: number;
  zoom: number;
}

export function isValidAppsScriptUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function readConfiguredApiUrl(): string {
  try {
    const url = new URL(window.location.href);
    const fromQuery = url.searchParams.get('api');
    if (fromQuery && isValidAppsScriptUrl(fromQuery)) {
      const cleaned = fromQuery.trim();
      localStorage.setItem(KEY_API_URL, cleaned);
      url.searchParams.delete('api');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      return cleaned;
    }
  } catch {
    // ignore URL parsing issues in non-browser environments
  }

  try {
    const stored = localStorage.getItem(KEY_API_URL);
    if (stored && isValidAppsScriptUrl(stored)) {
      return stored.trim();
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

export function buildNeighborShareUrl(apiUrl: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const trimmed = apiUrl.trim();
  if (!trimmed) return base;
  return `${base}?api=${encodeURIComponent(trimmed)}`;
}
