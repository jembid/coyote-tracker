/**
 * CoyoteTracker — $0 Google Sheets + Apps Script Community Backend
 *
 * SETUP (takes ~60 seconds):
 * 1. Open your "CoyoteTracker Neighborhood Sightings" Google Sheet.
 * 2. Click Extensions -> Apps Script.
 * 3. Delete any code in Code.gs and paste this entire file, then Save.
 * 4. Click Deploy -> New deployment -> Select type: Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Click Deploy, authorize when prompted, and copy the Web App URL (ends in /exec).
 * 6. Paste that Web App URL into CoyoteTracker -> Sync / Share -> Connect.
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
    .replace(/[\r\n]+/g, ' ')
    .trim();
  if (str.length > maxLen) {
    str = str.slice(0, maxLen);
  }
  // Prevent spreadsheet formula injection
  if (/^[=+\-@]/.test(str)) {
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
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      count: count,
      behavior: behavior,
      direction: direction,
      landmark: String(r[8] || '').replace(/^'/, ''),
      notes: String(r[9] || '').replace(/^'/, ''),
      reporter: String(r[10] || '').replace(/^'/, ''),
      confirmations: Math.max(0, parseInt(r[11], 10) || 0),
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
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = String(body.action || 'create');

    if (action === 'create') {
      if (settings.postPin && String(body.pin || '').trim() !== settings.postPin) {
        return jsonResponse({
          ok: false,
          code: 'INVALID_PIN',
          error: 'Incorrect neighborhood PIN. Check with a neighbor or sheet owner.',
        });
      }

      const item = body.sighting || {};
      const lat = Number(item.lat);
      const lng = Number(item.lng);
      if (!isFinite(lat) || !isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return jsonResponse({ ok: false, error: 'Invalid map coordinates.' });
      }

      const count = Math.max(1, Math.min(20, parseInt(item.count, 10) || 1));
      const behavior =
        ALLOWED_BEHAVIORS.indexOf(String(item.behavior)) >= 0 ? String(item.behavior) : 'passing';
      const direction =
        ALLOWED_DIRECTIONS.indexOf(String(item.direction)) >= 0
          ? String(item.direction)
          : 'unknown';

      const nowIso = new Date().toISOString();
      const id = sanitizeText_(item.id || Utilities.getUuid(), 64);
      const spottedAt = parseIsoOrNow_(item.spottedAt || nowIso);

      const row = [
        id,
        nowIso,
        spottedAt,
        Number(lat.toFixed(6)),
        Number(lng.toFixed(6)),
        count,
        behavior,
        direction,
        sanitizeText_(item.landmark, 120),
        sanitizeText_(item.notes, 320),
        sanitizeText_(item.reporter, 40),
        Math.max(1, parseInt(item.confirmations, 10) || 1),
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
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          count: count,
          behavior: behavior,
          direction: direction,
          landmark: sanitizeText_(item.landmark, 120).replace(/^'/, ''),
          notes: sanitizeText_(item.notes, 320).replace(/^'/, ''),
          reporter: sanitizeText_(item.reporter, 40).replace(/^'/, ''),
          confirmations: Math.max(1, parseInt(item.confirmations, 10) || 1),
        },
      });
    }

    if (action === 'confirm' || action === 'flag') {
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
        const nextConf = currentConf + 1;
        sheets.sightingsSheet.getRange(rowIndex, 12).setValue(nextConf);
        return jsonResponse({ ok: true, id: targetId, confirmations: nextConf });
      }

      const currentFlags = parseInt(sheets.sightingsSheet.getRange(rowIndex, 13).getValue(), 10) || 0;
      const nextFlags = currentFlags + 1;
      sheets.sightingsSheet.getRange(rowIndex, 13).setValue(nextFlags);
      if (nextFlags >= 3) {
        sheets.sightingsSheet.getRange(rowIndex, 14).setValue('hidden');
      }
      return jsonResponse({ ok: true, id: targetId, flags: nextFlags, hidden: nextFlags >= 3 });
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
