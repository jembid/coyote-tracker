import { Home, MapPin, PlusCircle, X } from 'lucide-react';
import { computeTerritoryClusters, formatRelativeTime } from '../lib/geo';
import type { Sighting } from '../types/sighting';

interface DensTerritoriesModalProps {
  sightings: Sighting[];
  showTerritories: boolean;
  onToggleTerritories: () => void;
  onSelectDen: (id: string) => void;
  onReportDen: () => void;
  onClose: () => void;
}

export function DensTerritoriesModal({
  sightings,
  showTerritories,
  onToggleTerritories,
  onSelectDen,
  onReportDen,
  onClose,
}: DensTerritoriesModalProps) {
  const dens = sightings.filter(
    (s) => s.incidentType === 'den' || s.behavior === 'den_pups'
  );
  const clusters = computeTerritoryClusters(sightings);

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="dens-title">
      <div className="sheet-panel sheet-panel-wide">
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Home size={20} style={{ color: 'var(--ct-recent)' }} aria-hidden="true" />
            <h2 id="dens-title" className="sheet-title">
              Coyote Dens &amp; Territories
            </h2>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close dens and territories"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="detail-metrics">
            <div>
              <div className="detail-metric-label">Active Den Sites</div>
              <div className="detail-metric-value tabular">{dens.length}</div>
            </div>
            <div>
              <div className="detail-metric-label">Territory Clusters</div>
              <div className="detail-metric-value tabular">{clusters.length}</div>
            </div>
          </div>

          <div className="alert-banner info">
            Den pins remain visible for up to <strong>120 days</strong> with a{' '}
            <strong>500 m</strong> dog-avoidance buffer. Territory polygons highlight corridors
            where 3+ sightings or a den + nearby activity cluster within 700 m.
          </div>

          <label className="checklist-row" style={{ border: '1px solid var(--ct-hairline)', borderRadius: 'var(--ct-radius-sm)', padding: '10px 12px' }}>
            <input
              type="checkbox"
              checked={showTerritories}
              onChange={onToggleTerritories}
            />
            <span>
              <strong>Show Territory &amp; Corridor Overlay on Map</strong>
            </span>
          </label>

          <div className="field-group">
            <span className="field-label">Reported Den &amp; Pup Locations</span>
            {dens.length === 0 ? (
              <div className="alert-banner info">
                No suspected dens reported yet. If you observe coyotes repeatedly entering a culvert,
                drain, or brush pile with pups, mark a Den location.
              </div>
            ) : (
              <div className="mini-incident-list">
                {dens.map((den) => (
                  <button
                    key={den.id}
                    type="button"
                    className="mini-incident-row"
                    onClick={() => {
                      onClose();
                      onSelectDen(den.id);
                    }}
                  >
                    <span className="tier-tag tier-recent">Den</span>
                    <span className="mini-incident-place">
                      {den.landmark || `${den.lat.toFixed(4)}, ${den.lng.toFixed(4)}`}
                    </span>
                    <span className="field-hint tabular">{formatRelativeTime(den.spottedAt)}</span>
                    <MapPin size={14} aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="sheet-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onClose();
              onReportDen();
            }}
          >
            <PlusCircle size={16} aria-hidden="true" />
            <span>Report Den / Territory</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
