import { Crosshair, List, LocateFixed, Minus, Plus, RefreshCw } from 'lucide-react';

interface MapControlsProps {
  gpsStatus: 'idle' | 'loading' | 'active' | 'error';
  isCloudMode: boolean;
  isSyncing: boolean;
  sightingCount: number;
  isPickingLocation: boolean;
  onLocateMe: () => void;
  onRefreshSync: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onStartReport: () => void;
  onOpenMobileList: () => void;
}

export function MapControls({
  gpsStatus,
  isCloudMode,
  isSyncing,
  sightingCount,
  isPickingLocation,
  onLocateMe,
  onRefreshSync,
  onZoomIn,
  onZoomOut,
  onStartReport,
  onOpenMobileList,
}: MapControlsProps) {
  return (
    <>
      <div className="map-legend" aria-label="Sighting freshness legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--ct-active)' }} />
          Active &lt;6h
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--ct-recent)' }} />
          &lt;24h
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--ct-week)' }} />
          7d
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-swatch-attack" />
          Attack
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-swatch-den" />
          Den
        </span>
      </div>

      <div className="map-controls-right">
        {isCloudMode && (
          <button
            type="button"
            className={`map-fab ${isSyncing ? 'gps-loading' : ''}`}
            onClick={onRefreshSync}
            aria-label="Refresh neighborhood sightings"
            title="Refresh sightings"
          >
            <RefreshCw size={20} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className={`map-fab ${gpsStatus === 'active' ? 'gps-active' : ''} ${
            gpsStatus === 'loading' ? 'gps-loading' : ''
          }`}
          onClick={onLocateMe}
          aria-label="Locate me using GPS"
          title="Center map on my GPS location"
        >
          <LocateFixed size={22} aria-hidden="true" />
        </button>

        <div className="zoom-stack" aria-label="Map zoom controls">
          <button type="button" className="zoom-btn" onClick={onZoomIn} aria-label="Zoom in">
            <Plus size={20} aria-hidden="true" />
          </button>
          <button type="button" className="zoom-btn" onClick={onZoomOut} aria-label="Zoom out">
            <Minus size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!isPickingLocation && (
        <div className="bottom-dock">
          <button
            type="button"
            className="btn btn-secondary mobile-list-trigger"
            onClick={onOpenMobileList}
          >
            <List size={18} aria-hidden="true" />
            <span className="tabular">Sightings ({sightingCount})</span>
          </button>

          <button type="button" className="btn btn-report" onClick={onStartReport}>
            <Crosshair size={19} aria-hidden="true" />
            <span>Report Sighting</span>
          </button>
        </div>
      )}
    </>
  );
}
