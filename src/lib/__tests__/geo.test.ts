import { describe, expect, it } from 'vitest';
import {
  buildFwcSummaryText,
  computeTerritoryClusters,
  computeTimeOfDayBreakdown,
  computeWatchZoneAlerts,
  exportRegistryCsv,
  filterSightingsByCategory,
  filterSightingsByTime,
  formatDistance,
  formatRelativeTime,
  getFreshnessTier,
  haversineMeters,
  summarizeNeighborhoodAlert,
} from '../geo';
import type { Sighting, WatchZone } from '../../types/sighting';

function makeSighting(overrides: Partial<Sighting> = {}): Sighting {
  return {
    id: 'ct_1',
    createdAt: '2026-12-13T12:00:00.000Z',
    spottedAt: '2026-12-13T12:00:00.000Z',
    lat: 34.0522,
    lng: -118.2437,
    count: 1,
    behavior: 'passing',
    direction: 'N',
    landmark: 'Oak St',
    notes: '',
    reporter: '',
    confirmations: 1,
    incidentType: 'sighting',
    verificationStatus: 'unverified',
    ...overrides,
  };
}

describe('geo utilities', () => {
  it('computes realistic haversine distance in meters', () => {
    const meters = haversineMeters(34.0522, -118.2437, 34.0532, -118.2437);
    expect(meters).toBeGreaterThan(105);
    expect(meters).toBeLessThan(118);
  });

  it('formats short distances in feet and longer ones in miles', () => {
    expect(formatDistance(100)).toMatch(/ft$/);
    expect(formatDistance(800)).toBe('0.5 mi');
    expect(formatDistance(20000)).toBe('12 mi');
  });

  it('assigns freshness tiers across <6h, <24h, <7d, and older', () => {
    const now = Date.parse('2026-12-13T18:00:00.000Z');
    expect(getFreshnessTier('2026-12-13T16:00:00.000Z', now)).toBe('active');
    expect(getFreshnessTier('2026-12-13T08:00:00.000Z', now)).toBe('recent');
    expect(getFreshnessTier('2026-12-10T12:00:00.000Z', now)).toBe('week');
    expect(getFreshnessTier('2026-11-20T12:00:00.000Z', now)).toBe('older');
  });

  it('formats relative time concisely', () => {
    const now = Date.parse('2026-12-13T18:00:00.000Z');
    expect(formatRelativeTime('2026-12-13T17:59:30.000Z', now)).toBe('Just now');
    expect(formatRelativeTime('2026-12-13T17:30:00.000Z', now)).toBe('30m ago');
    expect(formatRelativeTime('2026-12-13T14:00:00.000Z', now)).toBe('4h ago');
    expect(formatRelativeTime('2026-12-12T10:00:00.000Z', now)).toBe('Yesterday');
  });

  it('filters sightings by time window and preserves seasonal dens up to 120d', () => {
    const now = Date.parse('2026-12-13T18:00:00.000Z');
    const items = [
      makeSighting({ id: 'a', spottedAt: '2026-12-13T16:00:00.000Z' }),
      makeSighting({ id: 'b', spottedAt: '2026-12-13T04:00:00.000Z' }),
      makeSighting({ id: 'c', spottedAt: '2026-12-09T12:00:00.000Z' }),
      makeSighting({ id: 'd', incidentType: 'den', behavior: 'den_pups', spottedAt: '2026-10-01T12:00:00.000Z' }),
    ];

    expect(filterSightingsByTime(items, '6h', now).map((i) => i.id)).toEqual(['a']);
    expect(filterSightingsByTime(items, '24h', now).map((i) => i.id)).toEqual(['a', 'b']);
    expect(filterSightingsByTime(items, '7d', now).map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(filterSightingsByTime(items, '30d', now).map((i) => i.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(filterSightingsByTime(items, '7d', now, true).map((i) => i.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('filters sightings by category and elevates alert level on recent attacks', () => {
    const now = Date.parse('2026-12-13T18:00:00.000Z');
    const items = [
      makeSighting({ id: 's1', incidentType: 'sighting', spottedAt: '2026-12-11T12:00:00.000Z' }),
      makeSighting({ id: 'a1', incidentType: 'attack', spottedAt: '2026-12-11T12:00:00.000Z' }),
      makeSighting({ id: 'd1', incidentType: 'den', behavior: 'den_pups', spottedAt: '2026-12-11T12:00:00.000Z' }),
    ];

    expect(filterSightingsByCategory(items, 'attack').map((i) => i.id)).toEqual(['a1']);
    expect(filterSightingsByCategory(items, 'den').map((i) => i.id)).toEqual(['d1']);

    const summary = summarizeNeighborhoodAlert(items, { lat: 34.0522, lng: -118.2437 }, now);
    expect(summary.level).toBe('high');
    expect(summary.attackCount).toBe(1);
    expect(summary.denCount).toBe(1);
  });

  it('computes time-of-day breakdown, territory clusters, watch zone alerts, FWC text, and safe CSV export', () => {
    const dDawn = new Date(2026, 11, 13, 6, 30, 0).toISOString();
    const dDusk = new Date(2026, 11, 13, 18, 30, 0).toISOString();
    const items = [
      makeSighting({ id: 't1', spottedAt: dDawn, lat: 34.052, lng: -118.243 }),
      makeSighting({ id: 't2', spottedAt: dDusk, lat: 34.053, lng: -118.244 }),
      makeSighting({
        id: 't3',
        incidentType: 'attack',
        attackTarget: 'pet_dog',
        injurySeverity: 'minor',
        petContext: 'leashed',
        authoritiesNotified: 'yes',
        landmark: '=HYPERLINK("bad")',
        spottedAt: dDusk,
        createdAt: '2026-12-14T10:00:00.000Z',
        lat: 34.0525,
        lng: -118.2435,
        caseNumber: 'FWC-99',
      }),
    ];

    const slots = computeTimeOfDayBreakdown(items);
    expect(slots.find((s) => s.key === 'dawn')?.count).toBe(1);
    expect(slots.find((s) => s.key === 'dusk')?.count).toBe(2);

    const clusters = computeTerritoryClusters(items);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].pointCount).toBe(3);
    expect(clusters[0].polygon.length).toBeGreaterThanOrEqual(3);

    const zone: WatchZone = {
      enabled: true,
      lat: 34.0522,
      lng: -118.2437,
      radiusMeters: 805,
      label: 'Home',
      alertTypes: 'attacks',
      lastCheckedAt: '2026-12-13T23:00:00.000Z',
    };
    const alerts = computeWatchZoneAlerts(items, zone);
    expect(alerts.matching.map((m) => m.id)).toEqual(['t3']);
    expect(alerts.unreadCount).toBe(1);

    const fwcText = buildFwcSummaryText(items[2]);
    expect(fwcText).toContain('Attack Details');
    expect(fwcText).toContain('FWC-99');

    const csv = exportRegistryCsv(items);
    expect(csv).toContain("'=HYPERLINK");
  });
});
