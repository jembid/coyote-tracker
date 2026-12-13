import { useState } from 'react';
import { Check, Copy, ExternalLink, Link2, Share2, X } from 'lucide-react';
import appsScriptCode from '../../backend/Code.gs?raw';
import { buildNeighborShareUrl, GOOGLE_SHEET_URL, isValidAppsScriptUrl } from '../config';
import { testCloudConnection } from '../lib/storage';
import type { SyncStatus } from '../types/sighting';

interface SyncSetupModalProps {
  currentApiUrl: string;
  syncStatus: SyncStatus;
  onClose: () => void;
  onConnect: (apiUrl: string) => Promise<void>;
  onDisconnect: () => void;
}

export function SyncSetupModal({
  currentApiUrl,
  syncStatus,
  onClose,
  onConnect,
  onDisconnect,
}: SyncSetupModalProps) {
  const [urlInput, setUrlInput] = useState(currentApiUrl);
  const [statusMsg, setStatusMsg] = useState<{ type: 'info' | 'error' | 'success'; text: string } | null>(
    null
  );
  const [isTesting, setIsTesting] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const shareUrl = buildNeighborShareUrl(currentApiUrl);

  async function handleConnect() {
    const trimmed = urlInput.trim();
    if (!isValidAppsScriptUrl(trimmed)) {
      setStatusMsg({
        type: 'error',
        text: 'Please paste a valid https://script.google.com/macros/s/.../exec URL.',
      });
      return;
    }
    setIsTesting(true);
    setStatusMsg(null);
    try {
      const result = await testCloudConnection(trimmed);
      await onConnect(trimmed);
      setStatusMsg({
        type: 'success',
        text: `Connected to "${result.neighborhoodName}"${
          result.pinRequired ? ' (Posting PIN enabled)' : ''
        }.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err instanceof Error
            ? `${err.message}. Make sure "Who has access" is set to "Anyone" in Apps Script.`
            : 'Could not reach that Web App URL.',
      });
    } finally {
      setIsTesting(false);
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(appsScriptCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setStatusMsg({
        type: 'error',
        text: 'Clipboard unavailable here—copy the code manually from backend/Code.gs.',
      });
    }
  }

  async function handleCopyShareLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setStatusMsg({ type: 'info', text: `Share this URL: ${shareUrl}` });
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="sync-title">
      <div className="sheet-panel">
        <div className="sheet-header">
          <h2 id="sync-title" className="sheet-title">
            Free Google Sheet Sync &amp; Neighbor Share
          </h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close sync setup"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className={`alert-banner ${syncStatus.mode === 'cloud' ? 'success' : 'info'}`}>
            {syncStatus.mode === 'cloud' ? (
              <>
                <strong>Live Neighborhood Sync Active:</strong> Sightings are saved directly to your
                free Google Sheet ({syncStatus.neighborhoodName}).
              </>
            ) : (
              <>
                <strong>Currently in Local Mode:</strong> Sightings are saved only on this device
                until you connect a free Google Sheet Web App URL below.
              </>
            )}
          </div>

          {statusMsg && <div className={`alert-banner ${statusMsg.type}`}>{statusMsg.text}</div>}

          <div className="field-group">
            <label htmlFor="ct-api-url" className="field-label">
              Google Apps Script Web App URL
            </label>
            <input
              id="ct-api-url"
              type="url"
              className="text-input"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleConnect}
                disabled={isTesting}
              >
                <Link2 size={15} aria-hidden="true" />
                <span>{isTesting ? 'Testing…' : 'Test & Connect'}</span>
              </button>
              {syncStatus.mode === 'cloud' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    onDisconnect();
                    setUrlInput('');
                    setStatusMsg({ type: 'info', text: 'Switched back to local-only mode.' });
                  }}
                >
                  Disconnect
                </button>
              )}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Share Link With Neighbors</span>
            <span className="field-hint">
              {currentApiUrl
                ? 'This link automatically connects neighbors to your live Google Sheet—no setup needed on their phones.'
                : 'Connect your Apps Script URL above to generate a one-tap pre-connected neighbor link.'}
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyShareLink}>
              {copiedLink ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
              <span>{copiedLink ? 'Neighbor Link Copied' : 'Copy Neighbor Share Link'}</span>
            </button>
          </div>

          <div className="field-group">
            <span className="field-label">60-Second $0 Backend Setup (One-Time)</span>
            <ol className="setup-steps">
              <li>
                Open your{' '}
                <a href={GOOGLE_SHEET_URL} target="_blank" rel="noreferrer">
                  CoyoteTracker Google Sheet <ExternalLink size={12} style={{ verticalAlign: '-1px' }} />
                </a>
                .
              </li>
              <li>
                Click <strong>Extensions &rarr; Apps Script</strong>, replace the editor contents with
                the script below, and save.
              </li>
              <li>
                Click <strong>Deploy &rarr; New deployment &rarr; Web app</strong> (Execute as:{' '}
                <strong>Me</strong>, Who has access: <strong>Anyone</strong>), deploy, and paste the{' '}
                <code>/exec</code> URL above.
              </li>
            </ol>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyCode}>
                {copiedCode ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                <span>{copiedCode ? 'Apps Script Copied' : 'Copy Apps Script (Code.gs)'}</span>
              </button>
            </div>

            <pre className="code-preview" aria-label="Apps Script backend code preview">
              {appsScriptCode.slice(0, 720)}...
            </pre>
          </div>

          <div className="alert-banner info">
            <strong>Install on Phone / Tablet:</strong> On iPhone Safari tap{' '}
            <strong>Share &rarr; Add to Home Screen</strong>. On Android Chrome tap the menu &rarr;{' '}
            <strong>Install app</strong>.
          </div>

          <p className="field-hint" style={{ margin: 0 }}>
            Map data &amp; tiles &copy; Esri &middot; Interactive map powered by Leaflet.
          </p>
        </div>
      </div>
    </div>
  );
}
