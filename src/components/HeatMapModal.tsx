import { Activity, Flame, Map as MapIcon, X } from 'lucide-react';
import { computeTimeOfDayBreakdown } from '../lib/geo';
import type { Sighting } from '../types/sighting';

interface HeatMapModalProps {
  sightings: Sighting[];
  showHeatmap: boolean;
  onToggleHeatmap: () => void;
  onViewOnMap: () => void;
  onClose: () => void;
}

export function HeatMapModal({
  sightings,
  showHeatmap,
  onToggleHeatmap,
  onViewOnMap,
  onClose,
}: HeatMapModalProps) {
  const slots = computeTimeOfDayBreakdown(sightings);
  const maxSlotCount = Math.max(1, ...slots.map((s) => s.count));

  const attackCount = sightings.filter((s) => s.incidentType === 'attack').length;
  const denCount = sightings.filter((s) => s.incidentType === 'den').length;
  const sightingCount = sightings.length - attackCount - denCount;

  // Top recurring landmarks
  const landmarkCounts = new Map<string, number>();
  for (const s of sightings) {
    const label = s.landmark.trim();
    if (!label) continue;
    landmarkCounts.set(label, (landmarkCounts.get(label) || 0) + 1);
  }
  const topHotspots = [...landmarkCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="heatmap-title">
      <div className="sheet-panel sheet-panel-wide">
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={20} style={{ color: 'var(--ct-active)' }} aria-hidden="true" />
            <h2 id="heatmap-title" className="sheet-title">
              Activity Heat Map &amp; Patterns
            </h2>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close activity heat map"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="heat-toggle-card">
            <div>
              <strong>Live Map Heat Overlay</strong>
              <div className="field-hint">
                Weighted by recency, coyote pack size, and elevated incidents
              </div>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${showHeatmap ? 'btn-report' : 'btn-primary'}`}
              onClick={onToggleHeatmap}
            >
              <Flame size={15} aria-hidden="true" />
              <span>{showHeatmap ? 'Heat Map On' : 'Turn On Heat Map'}</span>
            </button>
          </div>

          <div className="detail-metrics" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div>
              <div className="detail-metric-label">Sightings</div>
              <div className="detail-metric-value tabular">{sightingCount}</div>
            </div>
            <div>
              <div className="detail-metric-label">Attacks</div>
              <div className="detail-metric-value tabular">{attackCount}</div>
            </div>
            <div>
              <div className="detail-metric-label">Dens</div>
              <div className="detail-metric-value tabular">{denCount}</div>
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Peak Activity by Time of Day</span>
            <div className="time-bars">
              {slots.map((slot) => (
                <div key={slot.key} className="time-bar-row">
                  <span className="time-bar-label">{slot.label}</span>
                  <div className="time-bar-track" aria-hidden="true">
                    <div
                      className={`time-bar-fill slot-${slot.key}`}
                      style={{
                        width: `${slot.count > 0 ? Math.max(8, Math.round((slot.count / maxSlotCount) * 100)) : 0}%`,
                      }}
                    />
                  </div>
                  <span className="time-bar-val tabular">
                    {slot.count} ({slot.percent}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

          {topHotspots.length > 0 && (
            <div className="field-group">
              <span className="field-label">Most Active Spots</span>
              <div className="mini-incident-list">
                {topHotspots.map(([place, cnt]) => (
                  <div key={place} className="mini-incident-row" style={{ cursor: 'default' }}>
                    <span className="mini-incident-place">{place}</span>
                    <span className="tier-tag tier-recent tabular">
                      {cnt} report{cnt === 1 ? '' : 's'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="sheet-footer">
          <button type="button" className="btn btn-secondary" onClick={onViewOnMap}>
            <MapIcon size={16} aria-hidden="true" />
            <span>View Heat Map on Map</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
