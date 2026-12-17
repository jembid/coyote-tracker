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
  subscribeCloudAlerts,
  verifyCloudSighting,
  verifyLocalSighting,
} from '../storage';

describe('storage repository', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('creates, confirms, verifies, and deletes local sightings while tracking device ownership', () => {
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
      incidentType: 'attack',
      attackTarget: 'pet_dog',
      injurySeverity: 'minor',
      petContext: 'leashed',
      authoritiesNotified: 'yes',
    });

    expect(created.count).toBe(2);
    expect(created.incidentType).toBe('attack');
    expect(created.attackTarget).toBe('pet_dog');
    expect(readLocalSightings()).toHaveLength(1);
    expect(readOwnIds().has(created.id)).toBe(true);
    expect(readConfirmedIds().has(created.id)).toBe(true);

    const confirmed = confirmLocalSighting(created.id);
    expect(confirmed[0].confirmations).toBe(2);
    expect(confirmed[0].verificationStatus).toBe('community');

    const verified = verifyLocalSighting(created.id, 'verified', 'FWC-101', 'Ring clip reviewed');
    expect(verified[0].verificationStatus).toBe('verified');
    expect(verified[0].caseNumber).toBe('FWC-101');

    const remaining = deleteLocalSighting(created.id);
    expect(remaining).toHaveLength(0);
  });

  it('fetches cloud sightings, directory contacts, and alert flags cleanly', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          pinRequired: true,
          neighborhoodName: 'Oak Hills',
          adminPinEnabled: true,
          emailAlertsEnabled: true,
          ntfyTopic: 'oakhills-coyotes',
          contacts: {
            animalControlName: 'County Animal Services',
            animalControlPhone: '555-111-2222',
            emergencyVetName: '24h Pet ER',
            emergencyVetPhone: '555-333-4444',
          },
          sightings: [
            {
              id: 'ct_remote_1',
              createdAt: '2026-12-13T15:00:00.000Z',
              spottedAt: '2026-12-13T15:30:00.000Z',
              lat: 34.1,
              lng: -118.2,
              count: 1,
              behavior: 'den_pups',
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
    expect(result.adminPinEnabled).toBe(true);
    expect(result.emailAlertsEnabled).toBe(true);
    expect(result.ntfyTopic).toBe('oakhills-coyotes');
    expect(result.contacts.animalControlName).toBe('County Animal Services');
    expect(result.sightings[0].incidentType).toBe('den');
  });

  it('posts cloud sightings, verify, and subscribe payloads using text/plain', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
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
              incidentType: 'attack',
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            verificationStatus: 'verified',
            caseNumber: 'AC-55',
            verificationNote: 'Confirmed',
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, message: 'Subscribed' }), { status: 200 })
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
        incidentType: 'attack',
      },
      '4321'
    );
    expect(saved.id).toBe('ct_saved');
    expect(saved.incidentType).toBe('attack');

    const verified = await verifyCloudSighting(
      'https://script.google.com/macros/s/test/exec',
      'ct_saved',
      '9999',
      'verified',
      'AC-55',
      'Confirmed'
    );
    expect(verified.verificationStatus).toBe('verified');
    expect(verified.caseNumber).toBe('AC-55');

    const sub = await subscribeCloudAlerts('https://script.google.com/macros/s/test/exec', {
      email: 'neighbor@example.com',
      label: 'Home',
      lat: 34.1,
      lng: -118.2,
      radiusMeters: 805,
      alertTypes: 'all',
      frequency: 'instant',
    });
    expect(sub.message).toBe('Subscribed');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('sanitizes remote sightings, handles legacy rows, and rounds to 4 decimals for privacy', () => {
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
    expect(clean!.incidentType).toBe('sighting');
    expect(clean!.verificationStatus).toBe('community');
    expect(clean!.confirmations).toBe(10000);
  });
});
