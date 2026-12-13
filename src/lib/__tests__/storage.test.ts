import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  confirmLocalSighting,
  createCloudSighting,
  createLocalSighting,
  deleteLocalSighting,
  fetchCloudSightings,
  readConfirmedIds,
  readLocalSightings,
  readOwnIds,
  sanitizeRemoteSighting,
} from '../storage';

describe('storage repository', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('creates, confirms, and deletes local sightings while tracking device ownership', () => {
    const created = createLocalSighting({
      lat: 34.123456,
      lng: -118.456789,
      spottedAt: '2026-12-13T17:00:00.000Z',
      count: 2,
      behavior: 'lingering',
      direction: 'NE',
      landmark: 'Pine Trail',
      notes: 'Walking along fence',
      reporter: 'Alex',
    });

    expect(created.count).toBe(2);
    expect(readLocalSightings()).toHaveLength(1);
    expect(readOwnIds().has(created.id)).toBe(true);
    expect(readConfirmedIds().has(created.id)).toBe(true);

    const confirmed = confirmLocalSighting(created.id);
    expect(confirmed[0].confirmations).toBe(2);

    const remaining = deleteLocalSighting(created.id);
    expect(remaining).toHaveLength(0);
  });

  it('fetches cloud sightings and caches them locally', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          pinRequired: true,
          neighborhoodName: 'Oak Hills',
          sightings: [
            {
              id: 'ct_remote_1',
              createdAt: '2026-12-13T15:00:00.000Z',
              spottedAt: '2026-12-13T15:30:00.000Z',
              lat: 34.1,
              lng: -118.2,
              count: 1,
              behavior: 'passing',
              direction: 'S',
              landmark: 'Main St',
              notes: '',
              reporter: 'Sam',
              confirmations: 1,
            },
          ],
        }),
        { status: 200 }
      )
    );

    const result = await fetchCloudSightings('https://script.google.com/macros/s/test/exec');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://script.google.com/macros/s/test/exec?action=list',
      expect.objectContaining({ method: 'GET' })
    );
    expect(result.pinRequired).toBe(true);
    expect(result.neighborhoodName).toBe('Oak Hills');
    expect(result.sightings).toHaveLength(1);
  });

  it('posts cloud sightings using text/plain to avoid CORS preflight', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          sighting: {
            id: 'ct_saved',
            createdAt: '2026-12-13T17:30:00.000Z',
            spottedAt: '2026-12-13T17:30:00.000Z',
            lat: 34.1,
            lng: -118.2,
            count: 3,
            behavior: 'approached',
            direction: 'W',
            landmark: 'Elm Park',
            notes: 'Keep dogs inside',
            reporter: 'Jordan',
            confirmations: 1,
          },
        }),
        { status: 200 }
      )
    );

    const saved = await createCloudSighting(
      'https://script.google.com/macros/s/test/exec',
      {
        lat: 34.1,
        lng: -118.2,
        spottedAt: '2026-12-13T17:30:00.000Z',
        count: 3,
        behavior: 'approached',
        direction: 'W',
        landmark: 'Elm Park',
        notes: 'Keep dogs inside',
        reporter: 'Jordan',
      },
      '4321'
    );

    expect(saved.id).toBe('ct_saved');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://script.google.com/macros/s/test/exec',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      })
    );
  });

  it('sanitizes remote sightings, rejects invalid coordinates, and rounds to 4 decimals for privacy', () => {
    expect(sanitizeRemoteSighting({ id: 'x', lat: 95, lng: 0 })).toBeNull();
    expect(sanitizeRemoteSighting(null)).toBeNull();

    const clean = sanitizeRemoteSighting({
      id: 'ct_123',
      lat: 34.052234,
      lng: -118.243689,
      count: '<img src=x onerror=alert(1)>',
      behavior: 'evil_behavior',
      direction: 'UP',
      confirmations: 9999999,
    });
    expect(clean).not.toBeNull();
    expect(clean!.lat).toBe(34.0522);
    expect(clean!.lng).toBe(-118.2437);
    expect(clean!.count).toBe(1);
    expect(clean!.behavior).toBe('passing');
    expect(clean!.direction).toBe('unknown');
    expect(clean!.confirmations).toBe(10000);
  });
});
