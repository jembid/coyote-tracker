import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockMap = {
  setView: vi.fn().mockReturnThis(),
  flyTo: vi.fn().mockReturnThis(),
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
  getCenter: vi.fn(() => ({ lat: 28.5383, lng: -81.3792 })),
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

describe('10-feature CoyoteTracker Hub & Flows', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('opens the 10-tool Feature Hub and opens Education, FWC, Dens, Heat Map, Registry, and Alerts', () => {
    render(<App />);

    // Load sample data so Dens, Heat Map, and Registry have real items
    fireEvent.click(screen.getByRole('button', { name: /Load Sample Sightings/i }));

    // Open Hub
    fireEvent.click(screen.getByRole('button', { name: /Open CoyoteTracker tools menu/i }));
    expect(screen.getByRole('heading', { name: /CoyoteTracker Hub/i })).toBeInTheDocument();

    // Check all 10 feature buttons exist
    expect(screen.getByRole('button', { name: /Report a Sighting/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Report an Attack/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Interactive Sighting Map/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Coyote Dens & Territories/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Neighborhood Alerts/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pet Attacks & Safety/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Activity Heat Map/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Verified Incident Registry/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Coyote Education/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /FWC & Animal Control/i })).toBeInTheDocument();

    // 1. Dens & Territories
    fireEvent.click(screen.getByRole('button', { name: /Coyote Dens & Territories/i }));
    const densDialog = screen.getByRole('dialog');
    expect(within(densDialog).getByRole('heading', { name: /Coyote Dens & Territories/i })).toBeInTheDocument();
    expect(within(densDialog).getByText(/Cedar Culvert & Woods \(Sample\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close dens and territories/i }));

    // 2. Coyote Education
    fireEvent.click(screen.getByRole('button', { name: /Open CoyoteTracker tools menu/i }));
    fireEvent.click(screen.getByRole('button', { name: /Coyote Education/i }));
    expect(screen.getByRole('heading', { name: /Coyote Education & Coexistence/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Hazing/i }));
    expect(screen.getByText(/Goal of Hazing/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close coyote education/i }));

    // 3. FWC & Animal Control
    fireEvent.click(screen.getByRole('button', { name: /Open CoyoteTracker tools menu/i }));
    fireEvent.click(screen.getByRole('button', { name: /FWC & Animal Control/i }));
    expect(screen.getByRole('heading', { name: /FWC & Animal Control Directory/i })).toBeInTheDocument();
    expect(screen.getByText(/888-404-3922/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close FWC and Animal Control directory/i }));

    // 4. Activity Heat Map
    fireEvent.click(screen.getByRole('button', { name: /Open CoyoteTracker tools menu/i }));
    fireEvent.click(screen.getByRole('button', { name: /Activity Heat Map/i }));
    expect(screen.getByRole('heading', { name: /Activity Heat Map & Patterns/i })).toBeInTheDocument();
    expect(screen.getByText(/Peak Activity by Time of Day/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Turn On Heat Map/i }));
    expect(screen.getByRole('button', { name: 'Heat Map On' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close activity heat map/i }));

    // 5. Verified Incident Registry
    fireEvent.click(screen.getByRole('button', { name: /Open CoyoteTracker tools menu/i }));
    fireEvent.click(screen.getByRole('button', { name: /Verified Incident Registry/i }));
    const regDialog = screen.getByRole('dialog');
    expect(within(regDialog).getByRole('heading', { name: /Verified Incident Registry/i })).toBeInTheDocument();
    expect(within(regDialog).getByText(/Oak Creek Trailhead \(Sample\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close verified incident registry/i }));

    // 6. Neighborhood Alerts Watch Zone
    fireEvent.click(screen.getByRole('button', { name: /Open CoyoteTracker tools menu/i }));
    fireEvent.click(screen.getByRole('button', { name: /Neighborhood Alerts/i }));
    expect(screen.getByRole('heading', { name: /Neighborhood Alerts \(\$0 Free\)/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Enable Watch Zone/i }));
    expect(screen.getByText(/Personal Watch Zone saved/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close neighborhood alerts/i }));
  });

  it('completes Report an Attack end-to-end and supports Moderator Verification in detail view', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Open CoyoteTracker tools menu/i }));
    fireEvent.click(screen.getByRole('button', { name: /Report an Attack/i }));

    expect(screen.getByText(/Move the map to place the pin where the attack occurred/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Location/i }));

    expect(screen.getByRole('heading', { name: /Report Coyote Attack/i })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Nearest Street, Trail, or Landmark/i), {
      target: { value: 'Cypress Park Path' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Dog' }));
    fireEvent.click(screen.getByRole('button', { name: 'Minor injury' }));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Post Attack Alert/i }));
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Cypress Park Path/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/Attack Details:/i)).toBeInTheDocument();

    // Moderator verify locally
    fireEvent.click(screen.getByRole('button', { name: /Moderator Verify/i }));
    fireEvent.change(screen.getByPlaceholderText(/FWC or Animal Control Case #/i), {
      target: { value: 'FWC-2026-44' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Mark Moderator Verified/i }));
    });

    await waitFor(() => {
      expect(screen.getByText(/Moderator Verified · #FWC-2026-44/i)).toBeInTheDocument();
    });
  });
});
