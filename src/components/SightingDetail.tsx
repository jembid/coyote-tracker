import { CheckCircle2, Flag, MapPin, Share2, Trash2, X } from 'lucide-react';
import {
  formatDistance,
  formatExactDateTime,
  formatRelativeTime,
  getFreshnessLabel,
  getFreshnessTier,
  haversineMeters,
} from '../lib/geo';
import { BEHAVIOR_META, type LatLngPoint, type Sighting } from '../types/sighting';

interface SightingDetailProps {
  sighting: Sighting;
  userPos: LatLngPoint | null;
  isOwn: boolean;
  hasConfirmed: boolean;
  hasFlagged: boolean;
  isCloudMode: boolean;
  isBusy: boolean;
  onClose: () => void;
  onCenterMap: (sighting: Sighting) => void;
  onConfirm: (id: string) => void;
  onFlag: (id: string) => void;
  onDeleteLocal: (id: string) => void;
  onShare: (sighting: Sighting) => void;
}

export function SightingDetail({
  sighting,
  userPos,
  isOwn,
  hasConfirmed,
  hasFlagged,
  isCloudMode,
  isBusy,
  onClose,
  onCenterMap,
  onConfirm,
  onFlag,
  onDeleteLocal,
  onShare,
}: SightingDetailProps) {
  const tier = getFreshnessTier(sighting.spottedAt);
  const behavior = BEHAVIOR_META[sighting.behavior];
  const distMeters = userPos
    ? haversineMeters(userPos.lat, userPos.lng, sighting.lat, sighting.lng)
    : null;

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
              <div className="detail-metric-label">Count</div>
              <div className="detail-metric-value tabular">
                {sighting.count >= 5 ? '5+ coyotes' : `${sighting.count} ${sighting.count === 1 ? 'coyote' : 'coyotes'}`}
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

          {behavior.elevated && (
            <div className="alert-banner error">
              <strong>Pet Caution:</strong> {behavior.cautionHint}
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
        </div>
      </div>
    </div>
  );
}
