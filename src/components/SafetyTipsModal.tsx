import { useState } from 'react';
import { AlertTriangle, Dog, Eye, ShieldCheck, Volume2, X } from 'lucide-react';
import { readChecklistState, saveChecklistState } from '../config';
import { formatRelativeTime } from '../lib/geo';
import { BEHAVIOR_META, type Sighting } from '../types/sighting';

interface SafetyTipsModalProps {
  sightings?: Sighting[];
  onClose: () => void;
  onSelectSighting?: (id: string) => void;
  onStartAttackReport?: () => void;
  onOpenFwc?: () => void;
}

const PET_CHECKLIST = [
  { id: 'yard_fence', label: 'Checked yard & fence line before letting pets out' },
  { id: 'leash_6ft', label: 'Using a non-retractable 6 ft leash on walks' },
  { id: 'no_pet_food', label: 'Pet food & water bowls brought indoors' },
  { id: 'haze_kit', label: 'Carrying whistle, flashlight, or noisemaker for hazing' },
];

export function SafetyTipsModal({
  sightings = [],
  onClose,
  onSelectSighting,
  onStartAttackReport,
  onOpenFwc,
}: SafetyTipsModalProps) {
  const [checklist, setChecklist] = useState<Record<string, boolean>>(() => readChecklistState());

  const attackIncidents = sightings.filter((s) => s.incidentType === 'attack');
  const boldIncidents = sightings.filter(
    (s) => s.incidentType === 'attack' || s.behavior === 'approached'
  );

  function toggleItem(id: string) {
    const next = { ...checklist, [id]: !checklist[id] };
    setChecklist(next);
    saveChecklistState(next);
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="safety-title">
      <div className="sheet-panel">
        <div className="sheet-header">
          <h2 id="safety-title" className="sheet-title">
            Pet &amp; Neighborhood Coyote Safety
          </h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close safety guide"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="detail-metrics">
            <div>
              <div className="detail-metric-label">Reported Attacks</div>
              <div className="detail-metric-value tabular">{attackIncidents.length}</div>
            </div>
            <div>
              <div className="detail-metric-label">Bold / Approached</div>
              <div className="detail-metric-value tabular">{boldIncidents.length}</div>
            </div>
          </div>

          {boldIncidents.length > 0 && (
            <div className="field-group">
              <span className="field-label">Recent Pet &amp; Bold Encounters</span>
              <div className="mini-incident-list">
                {boldIncidents.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="mini-incident-row"
                    onClick={() => {
                      if (onSelectSighting) {
                        onClose();
                        onSelectSighting(item.id);
                      }
                    }}
                  >
                    <span className={`tier-tag ${item.incidentType === 'attack' ? 'tier-active' : 'tier-recent'}`}>
                      {item.incidentType === 'attack' ? 'Attack' : BEHAVIOR_META[item.behavior].shortLabel}
                    </span>
                    <span className="mini-incident-place">
                      {item.landmark || `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`}
                    </span>
                    <span className="field-hint tabular">{formatRelativeTime(item.spottedAt)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="alert-banner info">
            Red <strong>250m Caution Zones</strong> on the map mark sightings from the last 6 hours
            (and <strong>400m rings</strong> mark recent attacks). Plan walks on well-lit streets
            away from active greenbelt or cul-de-sac alerts.
          </div>

          <div className="field-group">
            <span className="field-label">Daily Pet Protection Checklist</span>
            <div className="checklist-box">
              {PET_CHECKLIST.map((item) => (
                <label key={item.id} className="checklist-row">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist[item.id])}
                    onChange={() => toggleItem(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Dog size={20} style={{ flexShrink: 0, marginTop: 2, color: 'var(--ct-active)' }} aria-hidden="true" />
              <div>
                <strong>Keep pets on a non-retractable 6 ft leash</strong>
                <div className="field-hint">
                  Avoid dawn, dusk, and nighttime walks near washes or parks with active pins. Pick up
                  small dogs immediately if a coyote is sighted.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Eye size={20} style={{ flexShrink: 0, marginTop: 2, color: 'var(--ct-recent)' }} aria-hidden="true" />
              <div>
                <strong>Scan yards before letting pets out</strong>
                <div className="field-hint">
                  Turn on outdoor lights and clap or step outside first—especially between dusk and
                  sunrise, or near denning season (spring/summer).
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <Volume2 size={20} style={{ flexShrink: 0, marginTop: 2, color: 'var(--ct-shell-bg)' }} aria-hidden="true" />
              <div>
                <strong>Haze coyotes away — never run</strong>
                <div className="field-hint">
                  Stand tall, wave your arms, shout firmly, blow a whistle, or shake a noisemaker
                  while maintaining eye contact until it leaves.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <ShieldCheck size={20} style={{ flexShrink: 0, marginTop: 2, color: 'var(--ct-week)' }} aria-hidden="true" />
              <div>
                <strong>Remove backyard attractants</strong>
                <div className="field-hint">
                  Keep pet food indoors, secure compost and trash lids, and clear fallen fruit or
                  bird-feeder seed piles that draw rodents.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2, color: 'var(--ct-active)' }} aria-hidden="true" />
              <div>
                <strong>If an attack or bold encounter occurs</strong>
                <div className="field-hint">
                  Seek veterinary care first for puncture wounds (check rabies booster status), then
                  log an Attack report and notify FWC or local Animal Control.
                </div>
              </div>
            </div>
          </div>

          {(onStartAttackReport || onOpenFwc) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {onStartAttackReport && (
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => {
                    onClose();
                    onStartAttackReport();
                  }}
                >
                  <AlertTriangle size={15} aria-hidden="true" />
                  <span>Report an Attack</span>
                </button>
              )}
              {onOpenFwc && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    onClose();
                    onOpenFwc();
                  }}
                >
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>FWC &amp; Animal Control</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="sheet-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
