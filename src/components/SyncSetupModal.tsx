import { useState } from 'react';
import { Check, Copy, Share2, Smartphone, X } from 'lucide-react';
import { buildNeighborShareUrl } from '../config';
import type { SyncStatus } from '../types/sighting';

interface SyncSetupModalProps {
  syncStatus: SyncStatus;
  onClose: () => void;
}

export function SyncSetupModal({ syncStatus, onClose }: SyncSetupModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const shareUrl = buildNeighborShareUrl();

  async function handleNativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'CoyoteTracker Neighborhood Map',
          text: 'Check or report local coyote sightings to help protect our pets:',
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled share sheet or share unavailable; fall back to copy if needed
      }
    }
    await handleCopyShareLink();
  }

  async function handleCopyShareLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setFeedback(null);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setFeedback(`Copy and send this link: ${shareUrl}`);
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="share-title">
      <div className="sheet-panel">
        <div className="sheet-header">
          <h2 id="share-title" className="sheet-title">
            Share &amp; Install CoyoteTracker
          </h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close share dialog"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="mascot-hero-card">
            <img
              src="./images/coyote-full.png"
              alt="CoyoteTracker mascot"
              className="mascot-hero-img"
              width={78}
              height={102}
            />
            <div>
              <strong>Keep {syncStatus.neighborhoodName} Informed</strong>
              <p className="field-hint" style={{ margin: '4px 0 0' }}>
                Free forever for neighbors—zero logins, zero fees, and instant mobile install.
              </p>
            </div>
          </div>

          <div
            className={`alert-banner ${
              syncStatus.state === 'error' ? 'error' : syncStatus.mode === 'cloud' ? 'success' : 'info'
            }`}
          >
            {syncStatus.mode === 'cloud' ? (
              syncStatus.state === 'error' ? (
                <>
                  <strong>Offline / Cached View:</strong> Showing saved sightings while connection is
                  unavailable.
                </>
              ) : (
                <>
                  <strong>Live Neighborhood Sync Active:</strong> Sightings posted on this map update
                  for everyone in {syncStatus.neighborhoodName}.
                </>
              )
            ) : (
              <>
                <strong>Local Preview Mode:</strong> Sightings are stored on this device.
              </>
            )}
          </div>

          <div className="field-group">
            <span className="field-label">Invite Neighbors</span>
            <span className="field-hint">
              Anyone with this link can view sightings and mark coyote alerts on their phone,
              tablet, or computer—no account or download needed.
            </span>

            {feedback && <div className="alert-banner info">{feedback}</div>}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              <button type="button" className="btn btn-primary" onClick={handleNativeShare}>
                <Share2 size={16} aria-hidden="true" />
                <span>Share With Neighbors</span>
              </button>

              <button type="button" className="btn btn-ghost" onClick={handleCopyShareLink}>
                {copiedLink ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
              </button>
            </div>
          </div>

          <div className="alert-banner info" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Smartphone size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong>Save to Your Home Screen</strong>
              <div style={{ marginTop: 4 }}>
                <strong>iPhone / iPad (Safari):</strong> Tap <strong>Share</strong> &rarr;{' '}
                <strong>Add to Home Screen</strong>.
                <br />
                <strong>Android (Chrome):</strong> Tap the <strong>&vellip; menu</strong> &rarr;{' '}
                <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </div>
            </div>
          </div>

          <p className="field-hint" style={{ margin: 0 }}>
            Map data &amp; tiles &copy; Esri &middot; Interactive map powered by Leaflet.
          </p>
        </div>

        <div className="sheet-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
