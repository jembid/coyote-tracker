import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpen,
  ClipboardCheck,
  Home,
  Map,
  MapPin,
  PawPrint,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { HubModalId } from '../types/sighting';

interface FeatureHubModalProps {
  counts: {
    total: number;
    attacks: number;
    dens: number;
    petIncidents: number;
    verified: number;
    unreadAlerts: number;
  };
  showHeatmap: boolean;
  onClose: () => void;
  onStartReport: (mode: 'sighting' | 'attack' | 'den') => void;
  onOpenModal: (modal: Exclude<HubModalId, null | 'hub'>) => void;
  onResetToMap: () => void;
}

export function FeatureHubModal({
  counts,
  showHeatmap,
  onClose,
  onStartReport,
  onOpenModal,
  onResetToMap,
}: FeatureHubModalProps) {
  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="hub-title">
      <div className="sheet-panel sheet-panel-wide">
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <img
              src="./images/coyote-portrait.png"
              alt=""
              className="hub-mascot-badge"
              width={40}
              height={40}
            />
            <div style={{ minWidth: 0 }}>
              <h2 id="hub-title" className="sheet-title">
                CoyoteTracker Hub
              </h2>
              <div className="field-hint">All $0 neighborhood wildlife &amp; pet-safety tools</div>
            </div>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close tools menu"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="hub-grid" role="menu" aria-label="CoyoteTracker features">
            <button
              type="button"
              className="hub-tile"
              onClick={() => onStartReport('sighting')}
            >
              <span className="hub-tile-icon">
                <MapPin size={20} aria-hidden="true" />
              </span>
              <span className="hub-tile-text">
                <strong>Report a Sighting</strong>
                <span>Drop a pin &amp; alert neighbors</span>
              </span>
            </button>

            <button
              type="button"
              className="hub-tile hub-tile-danger"
              onClick={() => onStartReport('attack')}
            >
              <span className="hub-tile-icon">
                <AlertTriangle size={20} aria-hidden="true" />
              </span>
              <span className="hub-tile-text">
                <strong>Report an Attack</strong>
                <span>Log pet, person, or yard encounter</span>
              </span>
            </button>

            <button type="button" className="hub-tile" onClick={onResetToMap}>
              <span className="hub-tile-icon">
                <Map size={20} aria-hidden="true" />
              </span>
              <span className="hub-tile-text">
                <strong>Interactive Sighting Map</strong>
                <span className="tabular">{counts.total} active markers</span>
              </span>
            </button>

            <button
              type="button"
              className="hub-tile"
              onClick={() => onOpenModal('dens')}
            >
              <span className="hub-tile-icon">
                <Home size={20} aria-hidden="true" />
              </span>
              <span className="hub-tile-text">
                <strong>Coyote Dens &amp; Territories</strong>
                <span className="tabular">
                  {counts.dens > 0 ? `${counts.dens} active den${counts.dens === 1 ? '' : 's'}` : 'Zones & buffers'}
                </span>
              </span>
            </button>

            <button
              type="button"
              className="hub-tile"
              onClick={() => onOpenModal('alerts')}
            >
              <span className="hub-tile-icon">
                <Bell size={20} aria-hidden="true" />
                {counts.unreadAlerts > 0 && (
                  <span className="hub-badge-dot tabular">{counts.unreadAlerts}</span>
                )}
              </span>
              <span className="hub-tile-text">
                <strong>Neighborhood Alerts</strong>
                <span>Watch zones, email &amp; push</span>
              </span>
            </button>

            <button
              type="button"
              className="hub-tile"
              onClick={() => onOpenModal('safety')}
            >
              <span className="hub-tile-icon">
                <PawPrint size={20} aria-hidden="true" />
              </span>
              <span className="hub-tile-text">
                <strong>Pet Attacks &amp; Safety</strong>
                <span className="tabular">
                  {counts.petIncidents > 0
                    ? `${counts.petIncidents} bold/attack log${counts.petIncidents === 1 ? '' : 's'}`
                    : 'Leash & yard protection'}
                </span>
              </span>
            </button>

            <button
              type="button"
              className={`hub-tile ${showHeatmap ? 'hub-tile-active' : ''}`}
              onClick={() => onOpenModal('heatmap')}
            >
              <span className="hub-tile-icon">
                <Activity size={20} aria-hidden="true" />
              </span>
              <span className="hub-tile-text">
                <strong>Activity Heat Map</strong>
                <span>{showHeatmap ? 'Layer active · Patterns' : 'Density & peak hours'}</span>
              </span>
            </button>

            <button
              type="button"
              className="hub-tile"
              onClick={() => onOpenModal('registry')}
            >
              <span className="hub-tile-icon">
                <ClipboardCheck size={20} aria-hidden="true" />
              </span>
              <span className="hub-tile-text">
                <strong>Verified Incident Registry</strong>
                <span className="tabular">{counts.verified} verified / confirmed</span>
              </span>
            </button>

            <button
              type="button"
              className="hub-tile"
              onClick={() => onOpenModal('education')}
            >
              <span className="hub-tile-icon">
                <BookOpen size={20} aria-hidden="true" />
              </span>
              <span className="hub-tile-text">
                <strong>Coyote Education</strong>
                <span>Seasons, hazing &amp; ID guide</span>
              </span>
            </button>

            <button
              type="button"
              className="hub-tile"
              onClick={() => onOpenModal('fwc')}
            >
              <span className="hub-tile-icon">
                <ShieldCheck size={20} aria-hidden="true" />
              </span>
              <span className="hub-tile-text">
                <strong>FWC &amp; Animal Control</strong>
                <span>Hotlines, reporting &amp; vet</span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
