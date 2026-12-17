import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Flag,
  MapPin,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildFwcSummaryText,
  formatDistance,
  formatExactDateTime,
  formatRelativeTime,
  getFreshnessLabel,
  getFreshnessTier,
  haversineMeters,
} from '../lib/geo';
import {
  ATTACK_TARGET_OPTIONS,
  BEHAVIOR_META,
  INCIDENT_META,
  INJURY_SEVERITY_OPTIONS,
  PET_CONTEXT_OPTIONS,
  type LatLngPoint,
  type Sighting,
  type VerificationStatus,
} from '../types/sighting';

interface SightingDetailProps {
  sighting: Sighting;
  userPos: LatLngPoint | null;
  isOwn: boolean;
  hasConfirmed: boolean;
  hasFlagged: boolean;
  isCloudMode: boolean;
  adminPinEnabled: boolean;
  isBusy: boolean;
  onClose: () => void;
  onCenterMap: (sighting: Sighting) => void;
  onConfirm: (id: string) => void;
  onFlag: (id: string) => void;
  onDeleteLocal: (id: string) => void;
  onShare: (sighting: Sighting) => void;
  onOpenFwc?: () => void;
  onVerify?: (
    id: string,
    adminPin: string,
    status: VerificationStatus,
    caseNumber: string,
    verificationNote: string
  ) => Promise<void>;
}

function labelFor<T extends string>(opts: Array<{ value: T; label: string }>, val?: T): string {
  if (!val) return 'Not specified';
  return opts.find((o) => o.value === val)?.label || val;
}

export function SightingDetail({
  sighting,
  userPos,
  isOwn,
  hasConfirmed,
  hasFlagged,
  isCloudMode,
  adminPinEnabled,
  isBusy,
  onClose,
  onCenterMap,
  onConfirm,
  onFlag,
  onDeleteLocal,
  onShare,
  onOpenFwc,
  onVerify,
}: SightingDetailProps) {
  const [copiedFwc, setCopiedFwc] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [caseNumber, setCaseNumber] = useState(sighting.caseNumber || '');
  const [verificationNote, setVerificationNote] = useState(sighting.verificationNote || '');
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const tier = getFreshnessTier(sighting.spottedAt);
  const behavior = BEHAVIOR_META[sighting.behavior];
  const distMeters = userPos
    ? haversineMeters(userPos.lat, userPos.lng, sighting.lat, sighting.lng)
    : null;

  const canVerify = Boolean(onVerify) && (!isCloudMode || adminPinEnabled);

  async function handleCopyFwc() {
    try {
      await navigator.clipboard.writeText(buildFwcSummaryText(sighting));
      setCopiedFwc(true);
      window.setTimeout(() => setCopiedFwc(false), 2400);
    } catch {
      // Clipboard blocked
    }
  }

  async function handleVerifySubmit(nextStatus: VerificationStatus) {
    if (!onVerify) return;
    setVerifyError(null);
    try {
      await onVerify(sighting.id, adminPin.trim(), nextStatus, caseNumber.trim(), verificationNote.trim());
      setVerifyOpen(false);
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Unable to update verification');
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div className="sheet-panel">
        <div className="sheet-header">
          <div style={{ minWidth: 0 }}>
            <h2 id="detail-title" className="sheet-title">
              {sighting.landmark ||
                `${sighting.count} ${sighting.count === 1 ? 'Coyote' : 'Coyotes'} Spotted`}
            </h2>
            <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className={`tier-tag tier-${tier}`}>{getFreshnessLabel(tier)}</span>
              {sighting.incidentType === 'attack' && (
                <span className="tier-tag tier-active">Attack Report</span>
              )}
              {sighting.incidentType === 'den' && (
                <span className="tier-tag tier-recent">Den / Territory</span>
              )}
              {sighting.verificationStatus === 'verified' && (
                <span className="tier-tag tier-verified">
                  Moderator Verified{sighting.caseNumber ? ` · #${sighting.caseNumber}` : ''}
                </span>
              )}
              {sighting.verificationStatus === 'community' && (
                <span className="tier-tag tier-week">Community Confirmed</span>
              )}
              <span className="field-hint tabular">{formatRelativeTime(sighting.spottedAt)}</span>
              {sighting.isDemo && <span className="tier-tag tier-recent">Sample</span>}
            </div>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close sighting details"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="detail-metrics">
            <div>
              <div className="detail-metric-label">Type &amp; Count</div>
              <div className="detail-metric-value tabular">
                {INCIDENT_META[sighting.incidentType].shortLabel} ·{' '}
                {sighting.count >= 5
                  ? '5+ coyotes'
                  : `${sighting.count} ${sighting.count === 1 ? 'coyote' : 'coyotes'}`}
              </div>
            </div>
            <div>
              <div className="detail-metric-label">Behavior</div>
              <div className="detail-metric-value">{behavior.label}</div>
            </div>
            <div>
              <div className="detail-metric-label">Spotted Time</div>
              <div className="detail-metric-value tabular">
                {formatExactDateTime(sighting.spottedAt)}
              </div>
            </div>
            <div>
              <div className="detail-metric-label">Heading / Distance</div>
              <div className="detail-metric-value tabular">
                {sighting.direction === 'unknown'
                  ? 'Direction unsure'
                  : sighting.direction === 'stationary'
                  ? 'Staying put'
                  : `Heading ${sighting.direction}`}
                {distMeters !== null ? ` · ${formatDistance(distMeters)}` : ''}
              </div>
            </div>
          </div>

          {sighting.incidentType === 'attack' && (
            <div className="alert-banner error">
              <strong>Attack Details:</strong> Target:{' '}
              {labelFor(ATTACK_TARGET_OPTIONS, sighting.attackTarget)} · Injury:{' '}
              {labelFor(INJURY_SEVERITY_OPTIONS, sighting.injurySeverity)} · Context:{' '}
              {labelFor(PET_CONTEXT_OPTIONS, sighting.petContext)}
              {sighting.authoritiesNotified &&
                ` · Authorities notified: ${sighting.authoritiesNotified}`}
            </div>
          )}

          {behavior.elevated && sighting.incidentType !== 'attack' && (
            <div className="alert-banner error">
              <strong>Pet Caution:</strong> {behavior.cautionHint}
            </div>
          )}

          {sighting.verificationNote && (
            <div className="alert-banner success">
              <strong>Moderator Note:</strong> {sighting.verificationNote}
            </div>
          )}

          {sighting.notes && (
            <div className="field-group">
              <span className="field-label">Neighbor Notes</span>
              <p style={{ margin: 0, lineHeight: 1.5, fontSize: '0.9375rem' }}>{sighting.notes}</p>
            </div>
          )}

          <div className="field-hint tabular">
            Coordinates: {sighting.lat.toFixed(5)}, {sighting.lng.toFixed(5)}
            {sighting.reporter ? ` · Reported by ${sighting.reporter}` : ''}
            {` · ${sighting.confirmations} neighbor confirmation${
              sighting.confirmations === 1 ? '' : 's'
            }`}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={hasConfirmed || isBusy}
              onClick={() => onConfirm(sighting.id)}
            >
              <CheckCircle2 size={17} aria-hidden="true" />
              <span className="tabular">
                {hasConfirmed ? `Confirmed (${sighting.confirmations})` : `Still Nearby (+1)`}
              </span>
            </button>

            <button type="button" className="btn btn-ghost" onClick={() => onShare(sighting)}>
              <Share2 size={17} aria-hidden="true" />
              <span>Share Alert</span>
            </button>

            <button type="button" className="btn btn-ghost" onClick={() => onCenterMap(sighting)}>
              <MapPin size={17} aria-hidden="true" />
              <span>Center Map</span>
            </button>

            <button type="button" className="btn btn-ghost" onClick={() => void handleCopyFwc()}>
              <ClipboardCopy size={16} aria-hidden="true" />
              <span>{copiedFwc ? 'Copied for FWC' : 'Copy for FWC'}</span>
            </button>

            {onOpenFwc && (
              <button type="button" className="btn btn-ghost" onClick={onOpenFwc}>
                <ShieldCheck size={16} aria-hidden="true" />
                <span>FWC &amp; Control</span>
              </button>
            )}

            {canVerify && !sighting.isDemo && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setVerifyOpen((v) => !v)}
              >
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Moderator Verify</span>
              </button>
            )}

            {!isCloudMode && isOwn && (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => onDeleteLocal(sighting.id)}
              >
                <Trash2 size={16} aria-hidden="true" />
                <span>Delete</span>
              </button>
            )}

            {isCloudMode && !sighting.isDemo && (
              <button
                type="button"
                className="btn btn-danger-outline"
                disabled={hasFlagged || isBusy}
                onClick={() => onFlag(sighting.id)}
              >
                <Flag size={16} aria-hidden="true" />
                <span>{hasFlagged ? 'Flagged' : 'Flag Inaccurate'}</span>
              </button>
            )}
          </div>

          {verifyOpen && canVerify && (
            <div className="verify-box">
              <div className="field-label">Moderator Verification</div>
              {verifyError && (
                <div className="alert-banner error" role="alert">
                  {verifyError}
                </div>
              )}
              {isCloudMode && (
                <input
                  type="password"
                  className="text-input"
                  placeholder="Enter Moderator PIN (ADMIN_PIN)"
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value)}
                />
              )}
              <input
                type="text"
                className="text-input"
                maxLength={40}
                placeholder="FWC or Animal Control Case # (optional)"
                value={caseNumber}
                onChange={(e) => setCaseNumber(e.target.value)}
              />
              <input
                type="text"
                className="text-input"
                maxLength={160}
                placeholder="Verification note (e.g. Ring camera confirmed)"
                value={verificationNote}
                onChange={(e) => setVerificationNote(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={isBusy}
                  onClick={() => void handleVerifySubmit('verified')}
                >
                  Mark Moderator Verified
                </button>
                {sighting.verificationStatus === 'verified' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={isBusy}
                    onClick={() => void handleVerifySubmit('unverified')}
                  >
                    Remove Verified Badge
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
