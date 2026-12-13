/**
 * CoyoteTracker — Hardened $0 Google Sheets + Apps Script Community Backend
 *
 * SETUP / UPDATE:
 * 1. Open your "CoyoteTracker Neighborhood Sightings" Google Sheet.
 * 2. Click Extensions -> Apps Script.
 * 3. Replace Code.gs with this entire file and click Save.
 * 4. Click Deploy -> Manage deployments -> Edit (pencil) -> Version: New version -> Deploy
 *    (or Deploy -> New deployment -> Web app -> Execute as: Me, Who has access: Anyone).
 */

const SHEET_SIGHTINGS = 'Sightings';
const SHEET_SETTINGS = 'Settings';
const SIGHTINGS_HEADERS = [
  'id',
  'createdAt',
  'spottedAt',
  'lat',
  'lng',
  'count',
  'behavior',
  'direction',
  'landmark',
  'notes',
  'reporter',
  'confirmations',
  'flags',
  'status',
];

const ALLOWED_BEHAVIORS = ['passing', 'lingering', 'approached', 'den_pups'];
const ALLOWED_DIRECTIONS = ['unknown', 'stationary', 'N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const MAX_ACTIVE_SHEET_ROWS = 5000;
const MAX_CREATES_PER_MINUTE = 20;
const MAX_ACTIONS_PER_MINUTE = 40;
const DUPLICATE_WINDOW_SEC = 90;

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function ensureSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let sightingsSheet = ss.getSheetByName(SHEET_SIGHTINGS);
  if (!sightingsSheet) {
    sightingsSheet = ss.insertSheet(SHEET_SIGHTINGS);
  }
  if (sightingsSheet.getLastRow() === 0) {
    sightingsSheet.getRange(1, 1, 1, SIGHTINGS_HEADERS.length).setValues([SIGHTINGS_HEADERS]);
    sightingsSheet.setFrozenRows(1);
  }

  let settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
  if (!settingsSheet) {
    settingsSheet = ss.insertSheet(SHEET_SETTINGS);
  }
  if (settingsSheet.getLastRow() === 0) {
    settingsSheet.getRange(1, 1, 4, 3).setValues([
      ['Key', 'Value', 'Notes'],
      ['NEIGHBORHOOD_NAME', 'Neighborhood Watch', 'Shown in the CoyoteTracker top bar'],
      ['POST_PIN', '', 'Optional PIN required to submit sightings (leave blank to allow open posting)'],
      ['MAX_AGE_DAYS', '30', 'Sightings older than this are hidden from the live map feed'],
    ]);
    settingsSheet.setFrozenRows(1);
  }

  return { sightingsSheet: sightingsSheet, settingsSheet: settingsSheet };
}

function getSettings_(settingsSheet) {
  const values = settingsSheet.getDataRange().getValues();
  const map = {
    NEIGHBORHOOD_NAME: 'Neighborhood Watch',
    POST_PIN: '',
    MAX_AGE_DAYS: '30',
  };
  for (let i = 1; i < values.length; i++) {
    const key = String(values[i][0] || '').trim();
    if (key) {
      map[key] = String(values[i][1] == null ? '' : values[i][1]).trim();
    }
  }
  const maxAge = parseInt(map.MAX_AGE_DAYS, 10);
  return {
    neighborhoodName: map.NEIGHBORHOOD_NAME || 'Neighborhood Watch',
    postPin: map.POST_PIN || '',
    maxAgeDays: isNaN(maxAge) || maxAge <= 0 ? 30 : Math.min(maxAge, 365),
  };
}

function sanitizeText_(value, maxLen) {
  let str = String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .trim();
  if (str.length > maxLen) {
    str = str.slice(0, maxLen);
  }
  // Prevent spreadsheet formula injection
  if (/^[=+\-@|]/.test(str)) {
    str = "'" + str;
  }
  return str;
}

function parseIsoOrNow_(value) {
  const str = String(value || '').trim();
  const d = new Date(str);
  if (!str || isNaN(d.getTime())) {
    return new Date().toISOString();
  }
  return d.toISOString();
}

function clampSpottedAtIso_(value, maxAgeDays) {
  const nowMs = Date.now();
  const minMs = nowMs - maxAgeDays * 24 * 60 * 60 * 1000;
  const maxMs = nowMs + 5 * 60 * 1000;
  const parsed = new Date(String(value || '').trim()).getTime();
  if (isNaN(parsed)) {
    return new Date(nowMs).toISOString();
  }
  const clamped = Math.max(minMs, Math.min(maxMs, parsed));
  return new Date(clamped).toISOString();
}

function checkRateLimit_(bucket, limitPerMinute) {
  const cache = CacheService.getScriptCache();
  const minuteKey = 'rl_' + bucket + '_' + Math.floor(Date.now() / 60000);
  const current = parseInt(cache.get(minuteKey) || '0', 10) || 0;
  if (current >= limitPerMinute) {
    return false;
  }
  cache.put(minuteKey, String(current + 1), 90);
  return true;
}

function isRecentDuplicate_(latRounded, lngRounded, count, behavior) {
  const cache = CacheService.getScriptCache();
  const sigKey = 'dup_' + latRounded + '_' + lngRounded + '_' + count + '_' + behavior;
  if (cache.get(sigKey)) {
    return true;
  }
  cache.put(sigKey, '1', DUPLICATE_WINDOW_SEC);
  return false;
}

function listActiveSightings_(sightingsSheet, maxAgeDays) {
  const lastRow = sightingsSheet.getLastRow();
  if (lastRow < 2) {
    return [];
  }
  const rows = sightingsSheet.getRange(2, 1, lastRow - 1, SIGHTINGS_HEADERS.length).getValues();
  const cutoffMs = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
  const sightings = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const id = String(r[0] || '').trim();
    const status = String(r[13] || 'active').trim().toLowerCase();
    if (!id || status === 'hidden' || status === 'deleted') {
      continue;
    }

    const spottedAt = parseIsoOrNow_(r[2] || r[1]);
    const spottedMs = new Date(spottedAt).getTime();
    if (spottedMs < cutoffMs) {
      continue;
    }

    const lat = Number(r[3]);
    const lng = Number(r[4]);
    if (!isFinite(lat) || !isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      continue;
    }

    const count = Math.max(1, Math.min(20, parseInt(r[5], 10) || 1));
    const behavior = ALLOWED_BEHAVIORS.indexOf(String(r[6])) >= 0 ? String(r[6]) : 'passing';
    const direction = ALLOWED_DIRECTIONS.indexOf(String(r[7])) >= 0 ? String(r[7]) : 'unknown';

    sightings.push({
      id: id,
      createdAt: parseIsoOrNow_(r[1]),
      spottedAt: spottedAt,
      lat: Number(lat.toFixed(4)),
      lng: Number(lng.toFixed(4)),
      count: count,
      behavior: behavior,
      direction: direction,
      landmark: String(r[8] || '').replace(/^'/, ''),
      notes: String(r[9] || '').replace(/^'/, ''),
      reporter: String(r[10] || '').replace(/^'/, ''),
      confirmations: Math.max(0, Math.min(10000, parseInt(r[11], 10) || 0)),
    });
  }

  sightings.sort(function (a, b) {
    return new Date(b.spottedAt).getTime() - new Date(a.spottedAt).getTime();
  });

  return sightings;
}

function doGet(e) {
  try {
    const sheets = ensureSheets_();
    const settings = getSettings_(sheets.settingsSheet);
    const action = (e && e.parameter && e.parameter.action) || 'list';

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        pinRequired: settings.postPin.length > 0,
        neighborhoodName: settings.neighborhoodName,
      });
    }

    const sightings = listActiveSightings_(sheets.sightingsSheet, settings.maxAgeDays);
    return jsonResponse({
      ok: true,
      sightings: sightings,
      pinRequired: settings.postPin.length > 0,
      neighborhoodName: settings.neighborhoodName,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : 'Server error' });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const sheets = ensureSheets_();
    const settings = getSettings_(sheets.settingsSheet);
    const rawContents = (e && e.postData && e.postData.contents) || '{}';
    if (rawContents.length > 8192) {
      return jsonResponse({ ok: false, error: 'Payload too large.' });
    }
    const body = JSON.parse(rawContents);
    const action = String(body.action || 'create');

    if (action === 'create') {
      if (settings.postPin && String(body.pin || '').trim() !== settings.postPin) {
        return jsonResponse({
          ok: false,
          code: 'INVALID_PIN',
          error: 'Incorrect neighborhood PIN. Check with a neighbor or sheet owner.',
        });
      }

      if (!checkRateLimit_('create', MAX_CREATES_PER_MINUTE)) {
        return jsonResponse({
          ok: false,
          error: 'Too many sightings posted right now. Please wait a minute and try again.',
        });
      }

      if (sheets.sightingsSheet.getLastRow() >= MAX_ACTIVE_SHEET_ROWS) {
        return jsonResponse({
          ok: false,
          error: 'Sheet row limit reached. Ask the neighborhood owner to archive old rows.',
        });
      }

      const item = body.sighting || {};
      const lat = Number(item.lat);
      const lng = Number(item.lng);
      if (!isFinite(lat) || !isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return jsonResponse({ ok: false, error: 'Invalid map coordinates.' });
      }

      const latRounded = Number(lat.toFixed(4));
      const lngRounded = Number(lng.toFixed(4));
      const count = Math.max(1, Math.min(20, parseInt(item.count, 10) || 1));
      const behavior =
        ALLOWED_BEHAVIORS.indexOf(String(item.behavior)) >= 0 ? String(item.behavior) : 'passing';
      const direction =
        ALLOWED_DIRECTIONS.indexOf(String(item.direction)) >= 0
          ? String(item.direction)
          : 'unknown';

      if (isRecentDuplicate_(latRounded, lngRounded, count, behavior)) {
        return jsonResponse({
          ok: false,
          error: 'A matching sighting was just posted here. Tap the marker to confirm (+1) instead.',
        });
      }

      const nowIso = new Date().toISOString();
      const id = 'ct_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
      const spottedAt = clampSpottedAtIso_(item.spottedAt || nowIso, settings.maxAgeDays);
      const landmark = sanitizeText_(item.landmark, 120);
      const notes = sanitizeText_(item.notes, 320);
      const reporter = sanitizeText_(item.reporter, 40);

      const row = [
        id,
        nowIso,
        spottedAt,
        latRounded,
        lngRounded,
        count,
        behavior,
        direction,
        landmark,
        notes,
        reporter,
        1,
        0,
        'active',
      ];

      sheets.sightingsSheet.appendRow(row);

      return jsonResponse({
        ok: true,
        sighting: {
          id: id,
          createdAt: nowIso,
          spottedAt: spottedAt,
          lat: latRounded,
          lng: lngRounded,
          count: count,
          behavior: behavior,
          direction: direction,
          landmark: landmark.replace(/^'/, ''),
          notes: notes.replace(/^'/, ''),
          reporter: reporter.replace(/^'/, ''),
          confirmations: 1,
        },
      });
    }

    if (action === 'confirm' || action === 'flag') {
      if (!checkRateLimit_('act', MAX_ACTIONS_PER_MINUTE)) {
        return jsonResponse({
          ok: false,
          error: 'Too many requests right now. Please try again shortly.',
        });
      }

      if (action === 'flag' && settings.postPin && String(body.pin || '').trim() !== settings.postPin) {
        return jsonResponse({
          ok: false,
          code: 'INVALID_PIN',
          error: 'Neighborhood PIN required to flag a sighting.',
        });
      }

      const targetId = String(body.id || '').trim();
      if (!targetId) {
        return jsonResponse({ ok: false, error: 'Missing sighting id.' });
      }

      const lastRow = sheets.sightingsSheet.getLastRow();
      if (lastRow < 2) {
        return jsonResponse({ ok: false, error: 'Sighting not found.' });
      }

      const idCol = sheets.sightingsSheet.getRange(2, 1, lastRow - 1, 1).getValues();
      let rowIndex = -1;
      for (let i = 0; i < idCol.length; i++) {
        if (String(idCol[i][0] || '').trim() === targetId) {
          rowIndex = i + 2;
          break;
        }
      }

      if (rowIndex < 0) {
        return jsonResponse({ ok: false, error: 'Sighting not found.' });
      }

      if (action === 'confirm') {
        const currentConf = parseInt(sheets.sightingsSheet.getRange(rowIndex, 12).getValue(), 10) || 0;
        const nextConf = Math.min(10000, currentConf + 1);
        sheets.sightingsSheet.getRange(rowIndex, 12).setValue(nextConf);
        return jsonResponse({ ok: true, id: targetId, confirmations: nextConf });
      }

      const currentFlags = parseInt(sheets.sightingsSheet.getRange(rowIndex, 13).getValue(), 10) || 0;
      const nextFlags = currentFlags + 1;
      sheets.sightingsSheet.getRange(rowIndex, 13).setValue(nextFlags);
      // Only auto-hide at 3 flags if posting PIN is enabled; otherwise leave visible for owner review.
      const shouldHide = Boolean(settings.postPin) && nextFlags >= 3;
      if (shouldHide) {
        sheets.sightingsSheet.getRange(rowIndex, 14).setValue('hidden');
      }
      return jsonResponse({ ok: true, id: targetId, flags: nextFlags, hidden: shouldHide });
    }

    return jsonResponse({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : 'Server error' });
  } finally {
    try {
      lock.releaseLock();
    } catch (_e) {
      // ignore if lock was not acquired
    }
  }
}
