import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock Leaflet cleanly for jsdom integration tests while preserving callback interactions
const mockMap = {
  setView: vi.fn().mockReturnThis(),
  flyTo: vi.fn().mockReturnThis(),
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
  getCenter: vi.fn(() => ({ lat: 34.0522, lng: -118.2437 })),
  getZoom: vi.fn(() => 15),
  hasLayer: vi.fn(() => true),
  addLayer: vi.fn(),
  removeLayer: vi.fn(),
  invalidateSize: vi.fn(),
  on: vi.fn(),
  remove: vi.fn(),
};

vi.mock('leaflet', () => {
  const layerGroup = () => ({
    addTo: vi.fn().mockReturnThis(),
    clearLayers: vi.fn(),
  });
  return {
    default: {
      map: vi.fn(() => mockMap),
      tileLayer: vi.fn(() => ({ addTo: vi.fn().mockReturnThis() })),
      layerGroup: vi.fn(layerGroup),
      divIcon: vi.fn((opts) => opts),
      circle: vi.fn(() => ({ addTo: vi.fn().mockReturnThis() })),
      polygon: vi.fn(() => ({ addTo: vi.fn().mockReturnThis() })),
      marker: vi.fn(() => ({ on: vi.fn().mockReturnThis(), addTo: vi.fn().mockReturnThis() })),
      DomEvent: { stopPropagation: vi.fn() },
    },
  };
});

class ResizeObserverMock {
  observe() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

vi.mock('../../config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../config')>();
  return {
    ...actual,
    readConfiguredApiUrl: vi.fn(() => ''),
  };
});

import App from '../../App';

describe('App end-to-end flows', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('loads and clears sample neighborhood sightings and updates advisory strip', () => {
    render(<App />);

    expect(screen.getByText(/No coyote sightings in this window/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Load Sample Sightings/i }));

    expect(screen.getAllByText(/Sightings \(3\)/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Oak Creek Trailhead \(Sample\)/i)).toBeInTheDocument();
    expect(screen.getByText(/2 active \(<6h\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Clear Demo/i }));
    expect(screen.getByText(/No coyote sightings in this window/i)).toBeInTheDocument();
  });

  it('locates user via GPS button and completes full Report -> Detail -> Confirm -> Reload persistence', async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: {
          latitude: 34.0522,
          longitude: -118.2437,
          accuracy: 18,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      } as GeolocationPosition);
    });

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    const { unmount } = render(<App />);

    // 1. Tap GPS Locate Me
    fireEvent.click(screen.getByRole('button', { name: /Locate me using GPS/i }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Centered on your GPS location/i)).toBeInTheDocument();

    // 2. Start Report Sighting -> Confirm crosshair location
    fireEvent.click(screen.getByRole('button', { name: /Report Sighting/i }));
    expect(screen.getByText(/Move the map to place the pin/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirm Location/i }));
    expect(screen.getByRole('heading', { name: /Mark Coyote Sighting/i })).toBeInTheDocument();

    // 3. Fill sighting form and submit
    fireEvent.change(screen.getByLabelText(/Nearest Street, Trail, or Landmark/i), {
      target: { value: 'Sycamore Trailhead' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Pair/i }));
    fireEvent.click(screen.getByRole('button', { name: /Lingering \/ Watching/i }));
    fireEvent.click(screen.getByRole('button', { name: 'NE' }));
    fireEvent.change(screen.getByLabelText(/Pet Safety Notes/i), {
      target: { value: 'Two coyotes watching dog walkers' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Post Alert/i }));
    });

    // 4. Verify Sighting Detail opens & Confirm (+1) works
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Sycamore Trailhead/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/1 neighbor confirmation/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Close sighting details/i }));
    unmount();

    // 5. Remount app and verify sighting persisted in localStorage
    render(<App />);
    expect(screen.getAllByText(/Sycamore Trailhead/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Sightings \(1\)/i).length).toBeGreaterThan(0);
  });

  it('opens Pet Safety and Share modals cleanly', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Pet safety guide/i }));
    expect(screen.getByRole('heading', { name: /Pet & Neighborhood Coyote Safety/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Got It/i }));

    fireEvent.click(screen.getByRole('button', { name: /Share or install app/i }));
    expect(screen.getByRole('heading', { name: /Share & Install CoyoteTracker/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy Link/i })).toBeInTheDocument();
    expect(screen.queryByText(/Apps Script/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close share dialog/i }));
  });
});
