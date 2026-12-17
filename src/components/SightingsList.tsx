import { Compass, Crosshair, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import {
  formatDistance,
  formatRelativeTime,
  getFreshnessLabel,
  getFreshnessTier,
  haversineMeters,
} from '../lib/geo';
import { BEHAVIOR_META, type LatLngPoint, type Sighting, type SortMode } from '../types/sighting';

interface SightingsListProps {
  sightings: Sighting[];
  selectedId: string | null;
  userPos: LatLngPoint | null;
  sortMode: SortMode;
  hasDemoSightings: boolean;
  onSortChange: (mode: SortMode) => void;
  onSelectSighting: (id: string) => void;
  onStartReport: () => void;
  onLoadDemo: () => void;
  onClearDemo: () => void;
}

export function SightingsList({
  sightings,
  selectedId,
  userPos,
  sortMode,
  hasDemoSightings,
  onSortChange,
  onSelectSighting,
  onStartReport,
  onLoadDemo,
  onClearDemo,
}: SightingsListProps) {
  const sorted = [...sightings].sort((a, b) => {
    if (sortMode === 'nearest' && userPos) {
      const distA = haversineMeters(userPos.lat, userPos.lng, a.lat, a.lng);
      const distB = haversineMeters(userPos.lat, userPos.lng, b.lat, b.lng);
      return distA - distB;
    }
    return new Date(b.spottedAt).getTime() - new Date(a.spottedAt).getTime();
  });

  return (
    <>
      <div className="feed-header">
        <h2 className="feed-title tabular">Sightings ({sightings.length})</h2>
        <div className="sort-tabs" role="group" aria-label="Sort sightings">
          <button
            type="button"
            className={`sort-tab ${sortMode === 'newest' ? 'active' : ''}`}
            onClick={() => onSortChange('newest')}
          >
            Newest
          </button>
          <button
            type="button"
            className={`sort-tab ${sortMode === 'nearest' ? 'active' : ''}`}
            disabled={!userPos}
            title={userPos ? 'Sort by distance to your GPS spot' : 'Tap GPS Locate to sort by distance'}
            onClick={() => onSortChange('nearest')}
          >
            Nearest
          </button>
        </div>
      </div>

      {hasDemoSightings && (
        <div className="demo-banner">
          <span>Sample demo markers shown for preview</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClearDemo}>
            <Trash2 size={14} aria-hidden="true" />
            <span>Clear Demo</span>
          </button>
        </div>
      )}

      <div className="feed-list">
        {sorted.length === 0 ? (
          <div className="empty-state">
            <img
              src="./images/coyote-full.png"
              alt=""
              className="empty-mascot-img"
              width={92}
              height={120}
            />
            <h3>No coyote sightings in this window</h3>
            <p>
              Tap the GPS button to jump to your neighborhood, or mark a sighting on the map to warn
              pet owners nearby.
            </p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={onStartReport}>
                <Crosshair size={16} aria-hidden="true" />
                <span>Report a Sighting</span>
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onLoadDemo}>
                <Sparkles size={15} aria-hidden="true" />
                <span>Load Sample Sightings</span>
              </button>
            </div>
          </div>
        ) : (
          sorted.map((item) => {
            const tier = getFreshnessTier(item.spottedAt);
            const behaviorMeta = BEHAVIOR_META[item.behavior];
            const distText = userPos
              ? formatDistance(haversineMeters(userPos.lat, userPos.lng, item.lat, item.lng))
              : null;

            const badgeClass =
              item.incidentType === 'attack'
                ? 'type-attack'
                : item.incidentType === 'den'
                ? 'type-den'
                : `tier-${tier}`;
            const badgeText =
              item.incidentType === 'attack'
                ? '!'
                : item.incidentType === 'den'
                ? 'D'
                : item.count >= 5
                ? '5+'
                : item.count;

            return (
              <button
                key={item.id}
                type="button"
                className={`sighting-row ${selectedId === item.id ? 'selected' : ''}`}
                onClick={() => onSelectSighting(item.id)}
              >
                <div className={`row-count-badge ${badgeClass} tabular`} aria-hidden="true">
                  {badgeText}
                </div>
                <div className="row-body">
                  <div className="row-top">
                    <span className="row-headline">
                      {item.landmark ||
                        `${item.count} ${item.count === 1 ? 'coyote' : 'coyotes'} spotted`}
                    </span>
                    <span className="row-time tabular">{formatRelativeTime(item.spottedAt)}</span>
                  </div>
                  <div className="row-meta">
                    <span className={`tier-tag tier-${tier}`}>{getFreshnessLabel(tier)}</span>
                    {item.incidentType === 'attack' && (
                      <span className="tier-tag tier-active">Attack</span>
                    )}
                    {item.incidentType === 'den' && (
                      <span className="tier-tag tier-recent">Den</span>
                    )}
                    {item.verificationStatus === 'verified' && (
                      <span className="tier-tag tier-verified">
                        <ShieldCheck size={11} style={{ marginRight: 2 }} aria-hidden="true" />
                        Verified
                      </span>
                    )}
                    <span>{behaviorMeta.shortLabel}</span>
                    {item.direction !== 'unknown' && item.incidentType === 'sighting' && (
                      <span className="tabular">
                        <Compass size={11} style={{ verticalAlign: '-1px' }} aria-hidden="true" />{' '}
                        {item.direction === 'stationary' ? 'Stationary' : `Heading ${item.direction}`}
                      </span>
                    )}
                    {distText && <span className="tabular">· {distText}</span>}
                  </div>
                  {item.notes && <p className="row-notes">{item.notes}</p>}
                </div>
              </button>
            );
          })
        )}
      </div>
    </>
  );
}
