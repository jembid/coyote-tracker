import { useState, type FormEvent } from 'react';
import { Bell, Check, Crosshair, ExternalLink, LocateFixed, Mail, Smartphone, Trash2, X } from 'lucide-react';
import { computeWatchZoneAlerts, formatRelativeTime } from '../lib/geo';
import type {
  AlertSubscriptionInput,
  LatLngPoint,
  Sighting,
  SyncStatus,
  WatchZone,
} from '../types/sighting';

interface AlertsModalProps {
  sightings: Sighting[];
  watchZone: WatchZone | null;
  userPos: LatLngPoint | null;
  mapCenter: { lat: number; lng: number };
  syncStatus: SyncStatus;
  onSaveWatchZone: (zone: WatchZone) => void;
  onClearWatchZone: () => void;
  onMarkWatchRead: () => void;
  onSelectSighting: (id: string) => void;
  onSubscribeEmail: (input: AlertSubscriptionInput) => Promise<string>;
  onUnsubscribeEmail: (email: string) => Promise<string>;
  onClose: () => void;
}

const RADIUS_OPTIONS = [
  { label: '0.25 mi', meters: 402 },
  { label: '0.5 mi', meters: 805 },
  { label: '1 mi', meters: 1609 },
  { label: '2 mi', meters: 3219 },
];

export function AlertsModal({
  sightings,
  watchZone,
  userPos,
  mapCenter,
  syncStatus,
  onSaveWatchZone,
  onClearWatchZone,
  onMarkWatchRead,
  onSelectSighting,
  onSubscribeEmail,
  onUnsubscribeEmail,
  onClose,
}: AlertsModalProps) {
  const [label, setLabel] = useState(watchZone?.label || 'Home & Walk Route');
  const [radiusMeters, setRadiusMeters] = useState(watchZone?.radiusMeters || 805);
  const [alertTypes, setAlertTypes] = useState<'all' | 'elevated' | 'attacks'>(
    watchZone?.alertTypes || 'all'
  );
  const [lat, setLat] = useState(watchZone?.lat ?? userPos?.lat ?? mapCenter.lat);
  const [lng, setLng] = useState(watchZone?.lng ?? userPos?.lng ?? mapCenter.lng);

  const [email, setEmail] = useState('');
  const [frequency, setFrequency] = useState<'instant' | 'daily'>('instant');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  const previewZone: WatchZone = {
    enabled: true,
    lat,
    lng,
    radiusMeters,
    label: label.trim() || 'My Watch Zone',
    alertTypes,
    lastCheckedAt: watchZone?.lastCheckedAt || new Date().toISOString(),
  };

  const { matching, unreadCount } = computeWatchZoneAlerts(sightings, previewZone);

  function handleSaveZone() {
    onSaveWatchZone({
      ...previewZone,
      enabled: true,
      lastCheckedAt: watchZone?.lastCheckedAt || new Date().toISOString(),
    });
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setEmailBusy(true);
    setEmailStatus(null);
    try {
      const msg = await onSubscribeEmail({
        email: email.trim(),
        label: label.trim() || 'My Watch Zone',
        lat,
        lng,
        radiusMeters,
        alertTypes,
        frequency,
      });
      setEmailStatus({ kind: 'success', text: msg });
    } catch (err) {
      setEmailStatus({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save email alert',
      });
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleEmailUnsub() {
    if (!email.trim()) return;
    setEmailBusy(true);
    setEmailStatus(null);
    try {
      const msg = await onUnsubscribeEmail(email.trim());
      setEmailStatus({ kind: 'success', text: msg });
    } catch (err) {
      setEmailStatus({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to unsubscribe',
      });
    } finally {
      setEmailBusy(false);
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="alerts-title">
      <div className="sheet-panel sheet-panel-wide">
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={20} style={{ color: 'var(--ct-shell-bg)' }} aria-hidden="true" />
            <h2 id="alerts-title" className="sheet-title">
              Neighborhood Alerts ($0 Free)
            </h2>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close neighborhood alerts"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="alert-section-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong>1. Personal Watch Zone (On-Device Ring)</strong>
              {watchZone?.enabled && (
                <span className="tier-tag tier-week">Active on Map</span>
              )}
            </div>
            <p className="field-hint" style={{ margin: 0 }}>
              Pin your home or dog-walk area. Saved privately on this phone and shows a blue watch
              ring + unread count whenever you open CoyoteTracker.
            </p>

            <div className="field-group">
              <label htmlFor="wz-label" className="field-label">
                Zone Name
              </label>
              <input
                id="wz-label"
                type="text"
                className="text-input"
                maxLength={60}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {userPos && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setLat(userPos.lat);
                    setLng(userPos.lng);
                  }}
                >
                  <LocateFixed size={14} aria-hidden="true" />
                  <span>Use My GPS Spot</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setLat(mapCenter.lat);
                  setLng(mapCenter.lng);
                }}
              >
                <Crosshair size={14} aria-hidden="true" />
                <span>Use Map Center</span>
              </button>
              <span className="field-hint tabular" style={{ alignSelf: 'center' }}>
                {lat.toFixed(4)}, {lng.toFixed(4)}
              </span>
            </div>

            <div className="field-group">
              <span className="field-label">Alert Radius</span>
              <div className="chip-select-row" role="group" aria-label="Watch zone radius">
                {RADIUS_OPTIONS.map((r) => (
                  <button
                    key={r.meters}
                    type="button"
                    className={`dir-btn tabular ${radiusMeters === r.meters ? 'active' : ''}`}
                    aria-pressed={radiusMeters === r.meters}
                    onClick={() => setRadiusMeters(r.meters)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Alert Filter</span>
              <div className="chip-select-row" role="group" aria-label="Watch zone filter">
                {(
                  [
                    { id: 'all', label: 'All Sightings' },
                    { id: 'elevated', label: 'Bold, Dens & Attacks' },
                    { id: 'attacks', label: 'Attacks Only' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`dir-btn ${alertTypes === opt.id ? 'active' : ''}`}
                    aria-pressed={alertTypes === opt.id}
                    onClick={() => setAlertTypes(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveZone}>
                <Check size={15} aria-hidden="true" />
                <span>{watchZone?.enabled ? 'Update Watch Zone' : 'Enable Watch Zone'}</span>
              </button>
              {watchZone?.enabled && unreadCount > 0 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={onMarkWatchRead}>
                  Mark {unreadCount} Read
                </button>
              )}
              {watchZone?.enabled && (
                <button type="button" className="btn btn-danger-outline btn-sm" onClick={onClearWatchZone}>
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="field-group">
              <span className="field-label tabular">
                Matching Alerts in Zone ({matching.length})
              </span>
              {matching.length === 0 ? (
                <div className="field-hint">No sightings currently inside this watch radius.</div>
              ) : (
                <div className="mini-incident-list">
                  {matching.slice(0, 4).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="mini-incident-row"
                      onClick={() => {
                        onClose();
                        onSelectSighting(m.id);
                      }}
                    >
                      <span className="mini-incident-place">
                        {m.landmark || `${m.lat.toFixed(4)}, ${m.lng.toFixed(4)}`}
                      </span>
                      <span className="field-hint tabular">{formatRelativeTime(m.spottedAt)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="alert-section-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Mail size={16} aria-hidden="true" />
              <strong>2. Free Email Alerts (Google Sheets MailApp)</strong>
            </div>
            {syncStatus.mode !== 'cloud' ? (
              <p className="field-hint" style={{ margin: 0 }}>
                Available when connected to your neighborhood Google Sheet. Set{' '}
                <code>EMAIL_ALERTS_ENABLED = true</code> in the Sheet&apos;s Settings tab (free up to
                ~100 emails/day).
              </p>
            ) : !syncStatus.emailAlertsEnabled ? (
              <p className="field-hint" style={{ margin: 0 }}>
                Neighborhood sheet owner can enable free email alerts by setting{' '}
                <code>EMAIL_ALERTS_ENABLED</code> to <code>true</code> in the <code>Settings</code>{' '}
                tab.
              </p>
            ) : (
              <form className="field-group" onSubmit={handleEmailSubmit}>
                <p className="field-hint" style={{ margin: 0 }}>
                  Uses your watch zone coordinates and radius above. Unsubscribe in one click any time.
                </p>
                {emailStatus && (
                  <div className={`alert-banner ${emailStatus.kind === 'error' ? 'error' : 'success'}`}>
                    {emailStatus.text}
                  </div>
                )}
                <input
                  type="email"
                  className="text-input"
                  required
                  placeholder="neighbor@example.com"
                  aria-label="Email address for neighborhood alerts"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <div className="chip-select-row">
                  <button
                    type="button"
                    className={`dir-btn ${frequency === 'instant' ? 'active' : ''}`}
                    onClick={() => setFrequency('instant')}
                  >
                    Instant Alerts
                  </button>
                  <button
                    type="button"
                    className={`dir-btn ${frequency === 'daily' ? 'active' : ''}`}
                    onClick={() => setFrequency('daily')}
                  >
                    Daily Digest
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={emailBusy}>
                    {emailBusy ? 'Saving…' : 'Subscribe Email'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={emailBusy || !email.trim()}
                    onClick={() => void handleEmailUnsub()}
                  >
                    Unsubscribe
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="alert-section-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Smartphone size={16} aria-hidden="true" />
              <strong>3. Instant Mobile Push ($0 via ntfy.sh)</strong>
            </div>
            {syncStatus.ntfyTopic ? (
              <div className="field-group">
                <p className="field-hint" style={{ margin: 0 }}>
                  Install the free <strong>ntfy</strong> app on iOS/Android and subscribe to topic{' '}
                  <code>{syncStatus.ntfyTopic}</code> for real-time phone notifications:
                </p>
                <a
                  className="btn btn-secondary btn-sm"
                  href={`https://ntfy.sh/${encodeURIComponent(syncStatus.ntfyTopic)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  <span>Open ntfy.sh/{syncStatus.ntfyTopic}</span>
                </a>
              </div>
            ) : (
              <p className="field-hint" style={{ margin: 0 }}>
                To get free instant push notifications on iPhone &amp; Android, add any unique topic
                name to <code>NTFY_TOPIC</code> in your Google Sheet&apos;s <code>Settings</code>{' '}
                tab.
              </p>
            )}
          </div>
        </div>

        <div className="sheet-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
