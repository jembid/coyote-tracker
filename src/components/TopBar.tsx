import { AlertTriangle, Cloud, Layers, MapPin, ShieldAlert } from 'lucide-react';
import { formatDistance } from '../lib/geo';
import type {
  MapLayerMode,
  NeighborhoodAlertSummary,
  SyncStatus,
  TimeFilter,
} from '../types/sighting';

interface TopBarProps {
  syncStatus: SyncStatus;
  summary: NeighborhoodAlertSummary;
  timeFilter: TimeFilter;
  onTimeFilterChange: (next: TimeFilter) => void;
  showCautionZones: boolean;
  onToggleCautionZones: () => void;
  mapLayer: MapLayerMode;
  onToggleMapLayer: () => void;
  onOpenSync: () => void;
  onOpenSafety: () => void;
}

const TIME_OPTIONS: Array<{ value: TimeFilter; label: string }> = [
  { value: '6h', label: '6h' },
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
];

export function TopBar({
  syncStatus,
  summary,
  timeFilter,
  onTimeFilterChange,
  showCautionZones,
  onToggleCautionZones,
  mapLayer,
  onToggleMapLayer,
  onOpenSync,
  onOpenSafety,
}: TopBarProps) {
  const advisoryBadgeText =
    summary.level === 'high'
      ? 'High Alert'
      : summary.level === 'active'
      ? 'Active <6h'
      : summary.level === 'recent'
      ? 'Recent <24h'
      : 'Clear';

  let advisoryDetail = 'No recent sightings in this window';
  if (summary.activeCount > 0) {
    const countPart = `${summary.activeCount} active (<6h)`;
    const distPart =
      summary.nearestActiveMeters !== null
        ? ` · Nearest ${formatDistance(summary.nearestActiveMeters)}`
        : '';
    advisoryDetail = `${countPart}${distPart}`;
  } else if (summary.recentCount > 0) {
    advisoryDetail = `${summary.recentCount} sighting${summary.recentCount > 1 ? 's' : ''} in past 24h`;
  }

  const syncLabel =
    syncStatus.mode === 'local'
      ? 'Local Mode'
      : syncStatus.state === 'syncing'
      ? 'Syncing…'
      : syncStatus.state === 'error'
      ? 'Sync Offline'
      : 'Live Sheet';

  return (
    <header className="top-bar">
      <div className="top-bar-primary">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <MapPin size={19} strokeWidth={2.4} />
          </div>
          <div className="brand-titles">
            <h1 className="brand-title">CoyoteTracker</h1>
            <div className="brand-subtitle">
              <span>{syncStatus.neighborhoodName}</span>
            </div>
          </div>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="shell-btn"
            onClick={onOpenSafety}
            aria-label="Pet safety guide"
          >
            <ShieldAlert size={16} aria-hidden="true" />
            <span className="shell-btn-label">Pet Safety</span>
          </button>

          <button
            type="button"
            className="shell-btn"
            onClick={onOpenSync}
            aria-label="Sync and sharing settings"
          >
            <span
              className={`sync-dot ${
                syncStatus.mode === 'cloud'
                  ? syncStatus.state === 'error'
                    ? 'error'
                    : 'synced'
                  : ''
              }`}
              aria-hidden="true"
            />
            <Cloud size={15} aria-hidden="true" />
            <span>{syncLabel}</span>
          </button>
        </div>
      </div>

      <div className="top-bar-strip">
        <div className="advisory-pill" aria-live="polite">
          <span className={`advisory-badge ${summary.level}`}>
            {summary.level !== 'clear' && <AlertTriangle size={12} aria-hidden="true" />}
            {advisoryBadgeText}
          </span>
          <span className="tabular">{advisoryDetail}</span>
        </div>

        <div className="filter-strip" role="toolbar" aria-label="Map filters">
          <div className="chip-group" role="group" aria-label="Time window">
            {TIME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`filter-chip ${timeFilter === opt.value ? 'active' : ''}`}
                aria-pressed={timeFilter === opt.value}
                onClick={() => onTimeFilterChange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`toggle-chip ${showCautionZones ? 'active' : ''}`}
            aria-pressed={showCautionZones}
            onClick={onToggleCautionZones}
          >
            <span>250m Zones</span>
          </button>

          <button
            type="button"
            className={`toggle-chip ${mapLayer === 'satellite' ? 'active' : ''}`}
            aria-pressed={mapLayer === 'satellite'}
            onClick={onToggleMapLayer}
          >
            <Layers size={14} aria-hidden="true" />
            <span>{mapLayer === 'satellite' ? 'Satellite' : 'Street'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
