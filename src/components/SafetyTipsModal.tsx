import { AlertTriangle, Dog, Eye, ShieldCheck, Volume2, X } from 'lucide-react';

interface SafetyTipsModalProps {
  onClose: () => void;
}

export function SafetyTipsModal({ onClose }: SafetyTipsModalProps) {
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
          <div className="alert-banner info">
            Red <strong>250m Caution Zones</strong> on the map mark sightings from the last 6 hours.
            Plan walks on well-lit streets away from recent greenbelt or cul-de-sac alerts.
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
                <strong>Aggressive or bold encounters</strong>
                <div className="field-hint">
                  If a coyote approaches humans or pets without fear, mark it as{' '}
                  <strong>Approached pet / person</strong> on the map and notify local Animal Control
                  or Wildlife Services.
                </div>
              </div>
            </div>
          </div>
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
