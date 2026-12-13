import { describe, expect, it } from 'vitest';
import {
  filterSightingsByTime,
  formatDistance,
  formatRelativeTime,
  getFreshnessTier,
  haversineMeters,
  summarizeNeighborhoodAlert,
} from '../geo';
import type { Sighting } from '../../types/sighting';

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

  it('filters sightings by time window', () => {
    const now = Date.parse('2026-12-13T18:00:00.000Z');
    const items = [
      makeSighting({ id: 'a', spottedAt: '2026-12-13T16:00:00.000Z' }),
      makeSighting({ id: 'b', spottedAt: '2026-12-13T04:00:00.000Z' }),
      makeSighting({ id: 'c', spottedAt: '2026-12-09T12:00:00.000Z' }),
    ];

    expect(filterSightingsByTime(items, '6h', now).map((i) => i.id)).toEqual(['a']);
    expect(filterSightingsByTime(items, '24h', now).map((i) => i.id)).toEqual(['a', 'b']);
    expect(filterSightingsByTime(items, '7d', now).map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('summarizes neighborhood alert level and nearest active distance', () => {
    const now = Date.parse('2026-12-13T18:00:00.000Z');
    const items = [
      makeSighting({
        id: 'active1',
        spottedAt: '2026-12-13T17:00:00.000Z',
        lat: 34.0532,
        lng: -118.2437,
        behavior: 'approached',
      }),
    ];
    const summary = summarizeNeighborhoodAlert(items, { lat: 34.0522, lng: -118.2437 }, now);
    expect(summary.level).toBe('high');
    expect(summary.activeCount).toBe(1);
    expect(summary.nearestActiveMeters).toBeGreaterThan(100);
  });
});
