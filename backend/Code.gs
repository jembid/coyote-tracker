/**
 * CoyoteTracker — Hardened $0 Google Sheets + Apps Script Community Backend
 *
 * SETUP / UPDATE:
 * 1. Open your "CoyoteTracker Neighborhood Sightings" Google Sheet.
 * 2. Click Extensions -> Apps Script.
 * 3. Replace Code.gs with this entire file and click Save.
 * 4. Click Deploy -> Manage deployments -> Edit (pencil) -> Version: New version -> Deploy
 *    (or Deploy -> New deployment -> Web app -> Execute as: Me, Who has access: Anyone).
 *
 * OPTIONAL DAILY DIGEST TRIGGER:
 * - In Apps Script, click Triggers (clock icon) -> Add Trigger -> sendDailyAlertDigest -> Time-driven -> Day timer.
 */

const SHEET_SIGHTINGS = 'Sightings';
const SHEET_SETTINGS = 'Settings';
const SHEET_SUBSCRIBERS = 'Subscribers';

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
  'incidentType',
  'attackTarget',
  'injurySeverity',
  'petContext',
  'authoritiesNotified',
  'verificationStatus',
  'caseNumber',
  'verificationNote',
];

const SUBSCRIBERS_HEADERS = [
  'id',
  'email',
  'label',
  'lat',
  'lng',
  'radiusMeters',
  'alertTypes',
  'frequency',
  'createdAt',
  'unsubscribeToken',
  'status',
];

const DEFAULT_SETTING_ROWS = [
  ['NEIGHBORHOOD_NAME', 'Neighborhood Watch', 'Shown in the CoyoteTracker top bar'],
  ['POST_PIN', '', 'Optional PIN required to submit sightings (leave blank to allow open posting)'],
  ['MAX_AGE_DAYS', '30', 'Standard sightings older than this are hidden from the live map feed'],
  ['ADMIN_PIN', '', 'Optional moderator PIN to mark incidents Verified with FWC/Animal Control case #'],
  ['DEN_MAX_AGE_DAYS', '120', 'How many days coyote dens remain visible on the map'],
  ['ANIMAL_CONTROL_NAME', '', 'Local County Animal Control name shown in FWC & Animal Control directory'],
  ['ANIMAL_CONTROL_PHONE', '', 'Local County Animal Control phone number'],
  ['EMERGENCY_VET_NAME', '', 'Local 24/7 Emergency Vet clinic name'],
  ['EMERGENCY_VET_PHONE', '', 'Local 24/7 Emergency Vet phone number'],
  ['NTFY_TOPIC', '', 'Optional free ntfy.sh topic name for instant $0 mobile push alerts'],
  ['EMAIL_ALERTS_ENABLED', 'false', 'Set to true to send email alerts to opt-in Subscribers via MailApp'],
];

const ALLOWED_BEHAVIORS = ['passing', 'lingering', 'approached', 'den_pups'];
const ALLOWED_DIRECTIONS = ['unknown', 'stationary', 'N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const ALLOWED_INCIDENTS = ['sighting', 'attack', 'den'];
const ALLOWED_TARGETS = ['pet_dog', 'pet_cat', 'human', 'livestock', 'other'];
const ALLOWED_INJURIES = ['none', 'minor', 'severe', 'fatal'];
const ALLOWED_PET_CONTEXTS = ['leashed', 'unleashed', 'fenced_yard', 'open_yard', 'other'];
const ALLOWED_AUTHORITIES = ['yes', 'no', 'unknown'];

const MAX_ACTIVE_SHEET_ROWS = 5000;
const MAX_SUBSCRIBER_ROWS = 500;
const MAX_CREATES_PER_MINUTE = 20;
const MAX_ACTIONS_PER_MINUTE = 40;
const DUPLICATE_WINDOW_SEC = 90;

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function htmlResponse(title, bodyText) {
  const safeTitle = String(title || '').replace(/[<>&]/g, '');
  const safeBody = String(bodyText || '').replace(/[<>&]/g, '');
  const html =
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + safeTitle + '</title>' +
    '<style>body{font-family:sans-serif;background:#f7f5ef;color:#16211b;padding:32px 16px;text-align:center;}' +
    '.card{max-width:440px;margin:0 auto;background:#fff;border:1px solid #dad4c5;border-radius:12px;padding:24px;}</style>' +
    '</head><body><div class="card"><h2>' + safeTitle + '</h2><p>' + safeBody + '</p></div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(safeTitle);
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
  } else {
    const existingCols = sightingsSheet.getLastColumn();
    if (existingCols < SIGHTINGS_HEADERS.length) {
      const missingHeaders = SIGHTINGS_HEADERS.slice(existingCols);
      sightingsSheet
        .getRange(1, existingCols + 1, 1, missingHeaders.length)
        .setValues([missingHeaders]);
    }
  }

  let settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
  if (!settingsSheet) {
    settingsSheet = ss.insertSheet(SHEET_SETTINGS);
  }
  if (settingsSheet.getLastRow() === 0) {
    const rows = [['Key', 'Value', 'Notes']].concat(DEFAULT_SETTING_ROWS);
    settingsSheet.getRange(1, 1, rows.length, 3).setValues(rows);
    settingsSheet.setFrozenRows(1);
  } else {
    const existingSettings = settingsSheet.getDataRange().getValues();
    const existingKeys = {};
    for (let i = 1; i < existingSettings.length; i++) {
      const k = String(existingSettings[i][0] || '').trim();
      if (k) existingKeys[k] = true;
    }
    const missingRows = [];
    for (let j = 0; j < DEFAULT_SETTING_ROWS.length; j++) {
      if (!existingKeys[DEFAULT_SETTING_ROWS[j][0]]) {
        missingRows.push(DEFAULT_SETTING_ROWS[j]);
      }
    }
    if (missingRows.length > 0) {
      const startRow = settingsSheet.getLastRow() + 1;
      settingsSheet.getRange(startRow, 1, missingRows.length, 3).setValues(missingRows);
    }
  }

  let subscribersSheet = ss.getSheetByName(SHEET_SUBSCRIBERS);
  if (!subscribersSheet) {
    subscribersSheet = ss.insertSheet(SHEET_SUBSCRIBERS);
  }
  if (subscribersSheet.getLastRow() === 0) {
    subscribersSheet
      .getRange(1, 1, 1, SUBSCRIBERS_HEADERS.length)
      .setValues([SUBSCRIBERS_HEADERS]);
    subscribersSheet.setFrozenRows(1);
  }

  return {
    sightingsSheet: sightingsSheet,
    settingsSheet: settingsSheet,
    subscribersSheet: subscribersSheet,
  };
}

function getSettings_(settingsSheet) {
  const values = settingsSheet.getDataRange().getValues();
  const map = {
    NEIGHBORHOOD_NAME: 'Neighborhood Watch',
    POST_PIN: '',
    MAX_AGE_DAYS: '30',
    ADMIN_PIN: '',
    DEN_MAX_AGE_DAYS: '120',
    ANIMAL_CONTROL_NAME: '',
    ANIMAL_CONTROL_PHONE: '',
    EMERGENCY_VET_NAME: '',
    EMERGENCY_VET_PHONE: '',
    NTFY_TOPIC: '',
    EMAIL_ALERTS_ENABLED: 'false',
  };
  for (let i = 1; i < values.length; i++) {
    const key = String(values[i][0] || '').trim();
    if (key) {
      map[key] = String(values[i][1] == null ? '' : values[i][1]).trim();
    }
  }
  const maxAge = parseInt(map.MAX_AGE_DAYS, 10);
  const denMaxAge = parseInt(map.DEN_MAX_AGE_DAYS, 10);
  return {
    neighborhoodName: map.NEIGHBORHOOD_NAME || 'Neighborhood Watch',
    postPin: map.POST_PIN || '',
    maxAgeDays: isNaN(maxAge) || maxAge <= 0 ? 30 : Math.min(maxAge, 365),
    adminPin: map.ADMIN_PIN || '',
    denMaxAgeDays: isNaN(denMaxAge) || denMaxAge <= 0 ? 120 : Math.min(denMaxAge, 365),
    ntfyTopic: sanitizeTopic_(map.NTFY_TOPIC),
    emailAlertsEnabled: String(map.EMAIL_ALERTS_ENABLED).toLowerCase() === 'true',
    contacts: {
      animalControlName: sanitizeText_(map.ANIMAL_CONTROL_NAME, 80).replace(/^'/, ''),
      animalControlPhone: sanitizeText_(map.ANIMAL_CONTROL_PHONE, 32).replace(/^'/, ''),
      emergencyVetName: sanitizeText_(map.EMERGENCY_VET_NAME, 80).replace(/^'/, ''),
      emergencyVetPhone: sanitizeText_(map.EMERGENCY_VET_PHONE, 32).replace(/^'/, ''),
    },
  };
}

function sanitizeTopic_(value) {
  return String(value || '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 64);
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

function isRecentDuplicate_(latRounded, lngRounded, count, behavior, incidentType) {
  const cache = CacheService.getScriptCache();
  const sigKey =
    'dup_' + latRounded + '_' + lngRounded + '_' + count + '_' + behavior + '_' + incidentType;
  if (cache.get(sigKey)) {
    return true;
  }
  cache.put(sigKey, '1', DUPLICATE_WINDOW_SEC);
  return false;
}

function haversineMeters_(lat1, lng1, lat2, lng2) {
  const toRad = function (deg) {
    return (deg * Math.PI) / 180;
  };
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function listActiveSightings_(sightingsSheet, settings) {
  const lastRow = sightingsSheet.getLastRow();
  if (lastRow < 2) {
    return [];
  }
  const colCount = Math.min(sightingsSheet.getLastColumn(), SIGHTINGS_HEADERS.length);
  const rows = sightingsSheet.getRange(2, 1, lastRow - 1, colCount).getValues();
  const nowMs = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const standardCutoffMs = nowMs - settings.maxAgeDays * dayMs;
  const denCutoffMs = nowMs - settings.denMaxAgeDays * dayMs;
  const verifiedOrAttackCutoffMs = nowMs - 365 * dayMs;
  const sightings = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const id = String(r[0] || '').trim();
    const status = String(r[13] || 'active').trim().toLowerCase();
    if (!id || status === 'hidden' || status === 'deleted') {
      continue;
    }

    const behaviorRaw = String(r[6] || 'passing');
    const behavior = ALLOWED_BEHAVIORS.indexOf(behaviorRaw) >= 0 ? behaviorRaw : 'passing';
    const rawIncident = r.length > 14 ? String(r[14] || '').trim() : '';
    const incidentType =
      ALLOWED_INCIDENTS.indexOf(rawIncident) >= 0
        ? rawIncident
        : behavior === 'den_pups'
        ? 'den'
        : 'sighting';

    const confirmations = Math.max(0, Math.min(10000, parseInt(r[11], 10) || 0));
    const rawVerify = r.length > 19 ? String(r[19] || '').trim().toLowerCase() : '';
    const verificationStatus =
      rawVerify === 'verified' ? 'verified' : confirmations >= 2 ? 'community' : 'unverified';

    const spottedAt = parseIsoOrNow_(r[2] || r[1]);
    const spottedMs = new Date(spottedAt).getTime();

    let cutoffMs = standardCutoffMs;
    if (incidentType === 'attack' || verificationStatus === 'verified') {
      cutoffMs = verifiedOrAttackCutoffMs;
    } else if (incidentType === 'den') {
      cutoffMs = denCutoffMs;
    }
    if (spottedMs < cutoffMs) {
      continue;
    }

    const lat = Number(r[3]);
    const lng = Number(r[4]);
    if (!isFinite(lat) || !isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      continue;
    }

    const count = Math.max(1, Math.min(20, parseInt(r[5], 10) || 1));
    const direction = ALLOWED_DIRECTIONS.indexOf(String(r[7])) >= 0 ? String(r[7]) : 'unknown';

    const rawTarget = r.length > 15 ? String(r[15] || '').trim() : '';
    const rawInjury = r.length > 16 ? String(r[16] || '').trim() : '';
    const rawContext = r.length > 17 ? String(r[17] || '').trim() : '';
    const rawAuth = r.length > 18 ? String(r[18] || '').trim() : '';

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
      confirmations: confirmations,
      incidentType: incidentType,
      attackTarget:
        incidentType === 'attack' && ALLOWED_TARGETS.indexOf(rawTarget) >= 0 ? rawTarget : undefined,
      injurySeverity:
        incidentType === 'attack' && ALLOWED_INJURIES.indexOf(rawInjury) >= 0 ? rawInjury : undefined,
      petContext:
        incidentType === 'attack' && ALLOWED_PET_CONTEXTS.indexOf(rawContext) >= 0
          ? rawContext
          : undefined,
      authoritiesNotified:
        incidentType === 'attack' && ALLOWED_AUTHORITIES.indexOf(rawAuth) >= 0 ? rawAuth : undefined,
      verificationStatus: verificationStatus,
      caseNumber: r.length > 20 ? String(r[20] || '').replace(/^'/, '') : '',
      verificationNote: r.length > 21 ? String(r[21] || '').replace(/^'/, '') : '',
    });
  }

  sightings.sort(function (a, b) {
    return new Date(b.spottedAt).getTime() - new Date(a.spottedAt).getTime();
  });

  return sightings;
}

function notifyNtfy_(sighting, settings) {
  if (!settings.ntfyTopic) return;
  try {
    const titlePrefix =
      sighting.incidentType === 'attack'
        ? 'ATTACK ALERT: '
        : sighting.incidentType === 'den'
        ? 'Coyote Den Reported: '
        : 'Coyote Sighting: ';
    const title = titlePrefix + (sighting.landmark || settings.neighborhoodName);
    const body =
      sighting.count +
      ' coyote(s) · ' +
      sighting.behavior +
      (sighting.notes ? ' — ' + sighting.notes : '');
    UrlFetchApp.fetch('https://ntfy.sh/' + encodeURIComponent(settings.ntfyTopic), {
      method: 'post',
      payload: body,
      headers: {
        Title: title,
        Priority: sighting.incidentType === 'attack' ? 'urgent' : 'default',
        Tags: sighting.incidentType === 'attack' ? 'rotating_light,warning' : 'wolf,paw_prints',
      },
      muteHttpExceptions: true,
    });
  } catch (_err) {
    // Non-blocking notification failure should not fail sighting creation
  }
}

function notifySubscribers_(sighting, subscribersSheet, settings) {
  if (!settings.emailAlertsEnabled || !subscribersSheet) return;
  try {
    if (MailApp.getRemainingDailyQuota() <= 5) return;
    const lastRow = subscribersSheet.getLastRow();
    if (lastRow < 2) return;
    const rows = subscribersSheet.getRange(2, 1, lastRow - 1, SUBSCRIBERS_HEADERS.length).getValues();
    const webAppUrl = ScriptApp.getService().getUrl();

    for (let i = 0; i < rows.length; i++) {
      if (MailApp.getRemainingDailyQuota() <= 2) break;
      const r = rows[i];
      const email = String(r[1] || '').trim();
      const subStatus = String(r[10] || 'active').trim().toLowerCase();
      const frequency = String(r[7] || 'instant').trim().toLowerCase();
      if (!email || subStatus !== 'active' || frequency !== 'instant') continue;

      const subLat = Number(r[3]);
      const subLng = Number(r[4]);
      const radiusMeters = Number(r[5]) || 805;
      const alertTypes = String(r[6] || 'all');

      if (!isFinite(subLat) || !isFinite(subLng)) continue;
      if (haversineMeters_(subLat, subLng, sighting.lat, sighting.lng) > radiusMeters) continue;

      if (alertTypes === 'attacks' && sighting.incidentType !== 'attack') continue;
      if (
        alertTypes === 'elevated' &&
        sighting.incidentType !== 'attack' &&
        sighting.incidentType !== 'den' &&
        sighting.behavior !== 'approached' &&
        sighting.behavior !== 'den_pups'
      ) {
        continue;
      }

      const token = String(r[9] || '').trim();
      const unsubLine =
        webAppUrl && token
          ? '\n\nUnsubscribe: ' + webAppUrl + '?action=unsubscribe&token=' + encodeURIComponent(token)
          : '';
      const subject =
        '[CoyoteTracker] ' +
        (sighting.incidentType === 'attack' ? 'ATTACK ALERT' : 'Nearby Alert') +
        ' near ' +
        (sighting.landmark || settings.neighborhoodName);
      const body =
        'Neighborhood: ' +
        settings.neighborhoodName +
        '\nType: ' +
        sighting.incidentType +
        '\nLocation: ' +
        (sighting.landmark || sighting.lat + ', ' + sighting.lng) +
        '\nCount: ' +
        sighting.count +
        '\nBehavior: ' +
        sighting.behavior +
        (sighting.notes ? '\nNotes: ' + sighting.notes : '') +
        unsubLine;

      MailApp.sendEmail(email, subject, body);
    }
  } catch (_err) {
    // Do not fail sighting post if email quota or MailApp throws
  }
}

function doGet(e) {
  try {
    const sheets = ensureSheets_();
    const settings = getSettings_(sheets.settingsSheet);
    const action = (e && e.parameter && e.parameter.action) || 'list';

    if (action === 'unsubscribe') {
      const token = String((e && e.parameter && e.parameter.token) || '').trim();
      if (!token) {
        return htmlResponse('CoyoteTracker Alerts', 'Missing unsubscribe token.');
      }
      const lastRow = sheets.subscribersSheet.getLastRow();
      if (lastRow >= 2) {
        const rows = sheets.subscribersSheet
          .getRange(2, 1, lastRow - 1, SUBSCRIBERS_HEADERS.length)
          .getValues();
        for (let i = 0; i < rows.length; i++) {
          if (String(rows[i][9] || '').trim() === token) {
            sheets.subscribersSheet.getRange(i + 2, 11).setValue('unsubscribed');
            return htmlResponse(
              'Unsubscribed',
              'You have been removed from CoyoteTracker email alerts.'
            );
          }
        }
      }
      return htmlResponse('CoyoteTracker Alerts', 'Subscription token not found or already removed.');
    }

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        pinRequired: settings.postPin.length > 0,
        neighborhoodName: settings.neighborhoodName,
        adminPinEnabled: settings.adminPin.length > 0,
        emailAlertsEnabled: settings.emailAlertsEnabled,
        ntfyTopic: settings.ntfyTopic,
        contacts: settings.contacts,
      });
    }

    const sightings = listActiveSightings_(sheets.sightingsSheet, settings);
    return jsonResponse({
      ok: true,
      sightings: sightings,
      pinRequired: settings.postPin.length > 0,
      neighborhoodName: settings.neighborhoodName,
      adminPinEnabled: settings.adminPin.length > 0,
      emailAlertsEnabled: settings.emailAlertsEnabled,
      ntfyTopic: settings.ntfyTopic,
      contacts: settings.contacts,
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
      const rawIncident = String(item.incidentType || '');
      const incidentType =
        ALLOWED_INCIDENTS.indexOf(rawIncident) >= 0
          ? rawIncident
          : behavior === 'den_pups'
          ? 'den'
          : 'sighting';

      if (isRecentDuplicate_(latRounded, lngRounded, count, behavior, incidentType)) {
        return jsonResponse({
          ok: false,
          error: 'A matching report was just posted here. Tap the marker to confirm (+1) instead.',
        });
      }

      const nowIso = new Date().toISOString();
      const id = 'ct_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
      const spottedAt = clampSpottedAtIso_(
        item.spottedAt || nowIso,
        incidentType === 'den' ? settings.denMaxAgeDays : settings.maxAgeDays
      );
      const landmark = sanitizeText_(item.landmark, 120);
      const notes = sanitizeText_(item.notes, 320);
      const reporter = sanitizeText_(item.reporter, 40);

      const attackTarget =
        incidentType === 'attack' && ALLOWED_TARGETS.indexOf(String(item.attackTarget)) >= 0
          ? String(item.attackTarget)
          : '';
      const injurySeverity =
        incidentType === 'attack' && ALLOWED_INJURIES.indexOf(String(item.injurySeverity)) >= 0
          ? String(item.injurySeverity)
          : '';
      const petContext =
        incidentType === 'attack' && ALLOWED_PET_CONTEXTS.indexOf(String(item.petContext)) >= 0
          ? String(item.petContext)
          : '';
      const authoritiesNotified =
        incidentType === 'attack' && ALLOWED_AUTHORITIES.indexOf(String(item.authoritiesNotified)) >= 0
          ? String(item.authoritiesNotified)
          : '';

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
        incidentType,
        attackTarget,
        injurySeverity,
        petContext,
        authoritiesNotified,
        'unverified',
        '',
        '',
      ];

      sheets.sightingsSheet.appendRow(row);

      const saved = {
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
        incidentType: incidentType,
        attackTarget: attackTarget || undefined,
        injurySeverity: injurySeverity || undefined,
        petContext: petContext || undefined,
        authoritiesNotified: authoritiesNotified || undefined,
        verificationStatus: 'unverified',
        caseNumber: '',
        verificationNote: '',
      };

      notifyNtfy_(saved, settings);
      notifySubscribers_(saved, sheets.subscribersSheet, settings);

      return jsonResponse({ ok: true, sighting: saved });
    }

    if (action === 'confirm' || action === 'flag' || action === 'verify') {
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

      if (action === 'verify') {
        if (!settings.adminPin) {
          return jsonResponse({
            ok: false,
            error: 'Moderator verification is disabled. Set ADMIN_PIN in the Google Sheet Settings tab.',
          });
        }
        if (String(body.adminPin || '').trim() !== settings.adminPin) {
          return jsonResponse({
            ok: false,
            code: 'INVALID_ADMIN_PIN',
            error: 'Incorrect Moderator PIN.',
          });
        }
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

      if (action === 'verify') {
        const nextStatus =
          String(body.verificationStatus || '').trim() === 'verified' ? 'verified' : 'unverified';
        const caseNumber = sanitizeText_(body.caseNumber, 40);
        const verificationNote = sanitizeText_(body.verificationNote, 160);
        sheets.sightingsSheet.getRange(rowIndex, 20, 1, 3).setValues([
          [nextStatus, caseNumber, verificationNote],
        ]);
        return jsonResponse({
          ok: true,
          id: targetId,
          verificationStatus: nextStatus,
          caseNumber: caseNumber.replace(/^'/, ''),
          verificationNote: verificationNote.replace(/^'/, ''),
        });
      }

      const currentFlags = parseInt(sheets.sightingsSheet.getRange(rowIndex, 13).getValue(), 10) || 0;
      const nextFlags = currentFlags + 1;
      sheets.sightingsSheet.getRange(rowIndex, 13).setValue(nextFlags);
      const shouldHide = Boolean(settings.postPin) && nextFlags >= 3;
      if (shouldHide) {
        sheets.sightingsSheet.getRange(rowIndex, 14).setValue('hidden');
      }
      return jsonResponse({ ok: true, id: targetId, flags: nextFlags, hidden: shouldHide });
    }

    if (action === 'subscribe') {
      if (!checkRateLimit_('act', MAX_ACTIONS_PER_MINUTE)) {
        return jsonResponse({ ok: false, error: 'Too many requests right now.' });
      }
      if (!settings.emailAlertsEnabled) {
        return jsonResponse({
          ok: false,
          error: 'Email alerts are not enabled in this neighborhood Sheet Settings yet.',
        });
      }
      const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonResponse({ ok: false, error: 'Please enter a valid email address.' });
      }
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      if (!isFinite(lat) || !isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return jsonResponse({ ok: false, error: 'Invalid watch zone coordinates.' });
      }
      const radiusMeters = Math.max(200, Math.min(8047, Number(body.radiusMeters) || 805));
      const alertTypes =
        body.alertTypes === 'attacks' || body.alertTypes === 'elevated' ? body.alertTypes : 'all';
      const frequency = body.frequency === 'daily' ? 'daily' : 'instant';
      const label = sanitizeText_(body.label || 'My Watch Zone', 60);

      const lastRow = sheets.subscribersSheet.getLastRow();
      if (lastRow >= MAX_SUBSCRIBER_ROWS) {
        return jsonResponse({ ok: false, error: 'Subscriber list limit reached.' });
      }

      const nowIso = new Date().toISOString();
      const token = Utilities.getUuid().replace(/-/g, '');
      let existingRow = -1;
      if (lastRow >= 2) {
        const emails = sheets.subscribersSheet.getRange(2, 2, lastRow - 1, 1).getValues();
        for (let i = 0; i < emails.length; i++) {
          if (String(emails[i][0] || '').trim().toLowerCase() === email) {
            existingRow = i + 2;
            break;
          }
        }
      }

      if (existingRow > 0) {
        sheets.subscribersSheet.getRange(existingRow, 3, 1, 9).setValues([
          [label, Number(lat.toFixed(4)), Number(lng.toFixed(4)), radiusMeters, alertTypes, frequency, nowIso, token, 'active'],
        ]);
      } else {
        const subId = 'sub_' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
        sheets.subscribersSheet.appendRow([
          subId,
          email,
          label,
          Number(lat.toFixed(4)),
          Number(lng.toFixed(4)),
          radiusMeters,
          alertTypes,
          frequency,
          nowIso,
          token,
          'active',
        ]);
      }
      return jsonResponse({
        ok: true,
        message: 'Email alerts activated for ' + email,
      });
    }

    if (action === 'unsubscribe') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email) {
        return jsonResponse({ ok: false, error: 'Email address required.' });
      }
      const lastRow = sheets.subscribersSheet.getLastRow();
      if (lastRow >= 2) {
        const emails = sheets.subscribersSheet.getRange(2, 2, lastRow - 1, 1).getValues();
        for (let i = 0; i < emails.length; i++) {
          if (String(emails[i][0] || '').trim().toLowerCase() === email) {
            sheets.subscribersSheet.getRange(i + 2, 11).setValue('unsubscribed');
          }
        }
      }
      return jsonResponse({ ok: true, message: 'Email alerts paused for ' + email });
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

function sendDailyAlertDigest() {
  const sheets = ensureSheets_();
  const settings = getSettings_(sheets.settingsSheet);
  if (!settings.emailAlertsEnabled || MailApp.getRemainingDailyQuota() <= 5) return;

  const sightings = listActiveSightings_(sheets.sightingsSheet, settings);
  const dayAgoMs = Date.now() - 24 * 60 * 60 * 1000;
  const recent = sightings.filter(function (s) {
    return new Date(s.spottedAt).getTime() >= dayAgoMs;
  });
  if (recent.length === 0) return;

  const lastRow = sheets.subscribersSheet.getLastRow();
  if (lastRow < 2) return;
  const subs = sheets.subscribersSheet.getRange(2, 1, lastRow - 1, SUBSCRIBERS_HEADERS.length).getValues();
  const webAppUrl = ScriptApp.getService().getUrl();

  for (let i = 0; i < subs.length; i++) {
    if (MailApp.getRemainingDailyQuota() <= 2) break;
    const r = subs[i];
    const email = String(r[1] || '').trim();
    const status = String(r[10] || 'active').trim().toLowerCase();
    const frequency = String(r[7] || 'instant').trim().toLowerCase();
    if (!email || status !== 'active' || frequency !== 'daily') continue;

    const lat = Number(r[3]);
    const lng = Number(r[4]);
    const radius = Number(r[5]) || 805;
    const alertTypes = String(r[6] || 'all');

    const matches = recent.filter(function (s) {
      if (haversineMeters_(lat, lng, s.lat, s.lng) > radius) return false;
      if (alertTypes === 'attacks') return s.incidentType === 'attack';
      if (alertTypes === 'elevated') {
        return (
          s.incidentType === 'attack' ||
          s.incidentType === 'den' ||
          s.behavior === 'approached' ||
          s.behavior === 'den_pups'
        );
      }
      return true;
    });
    if (matches.length === 0) continue;

    const lines = matches.map(function (m) {
      return '- [' + m.incidentType.toUpperCase() + '] ' + (m.landmark || m.lat + ', ' + m.lng) + ' (' + m.count + ' coyote)';
    });
    const token = String(r[9] || '').trim();
    const unsub = webAppUrl && token ? '\n\nUnsubscribe: ' + webAppUrl + '?action=unsubscribe&token=' + encodeURIComponent(token) : '';
    MailApp.sendEmail(
      email,
      '[CoyoteTracker] Daily Summary: ' + matches.length + ' alert(s) in your watch zone',
      'Past 24 hours near ' + settings.neighborhoodName + ':\n\n' + lines.join('\n') + unsub
    );
  }
}
