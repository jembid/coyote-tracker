import { useState } from 'react';
import { ClipboardCopy, ExternalLink, Phone, ShieldCheck, X } from 'lucide-react';
import {
  FWC_ALERT_URL,
  FWC_COYOTE_URL,
  FWC_HOTLINE_DISPLAY,
  FWC_HOTLINE_TEL,
  readLocalContacts,
  saveLocalContacts,
} from '../config';
import { buildFwcSummaryText } from '../lib/geo';
import type { DirectoryContacts, Sighting } from '../types/sighting';

interface FwcControlModalProps {
  cloudContacts: DirectoryContacts;
  latestSighting: Sighting | null;
  onClose: () => void;
}

function toTelHref(phone: string): string {
  const digits = phone.replace(/[^+\d]/g, '');
  return digits ? `tel:${digits}` : '';
}

export function FwcControlModal({
  cloudContacts,
  latestSighting,
  onClose,
}: FwcControlModalProps) {
  const [localContacts, setLocalContacts] = useState<DirectoryContacts>(() => readLocalContacts());
  const [editing, setEditing] = useState(false);
  const [copiedLatest, setCopiedLatest] = useState(false);

  const animalControlName =
    cloudContacts.animalControlName || localContacts.animalControlName || 'Local County Animal Control';
  const animalControlPhone = cloudContacts.animalControlPhone || localContacts.animalControlPhone;
  const emergencyVetName =
    cloudContacts.emergencyVetName || localContacts.emergencyVetName || '24/7 Emergency Vet Clinic';
  const emergencyVetPhone = cloudContacts.emergencyVetPhone || localContacts.emergencyVetPhone;

  function handleSaveLocalContacts() {
    saveLocalContacts(localContacts);
    setEditing(false);
  }

  async function handleCopyLatest() {
    if (!latestSighting) return;
    try {
      await navigator.clipboard.writeText(buildFwcSummaryText(latestSighting));
      setCopiedLatest(true);
      window.setTimeout(() => setCopiedLatest(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="fwc-title">
      <div className="sheet-panel sheet-panel-wide">
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={20} style={{ color: 'var(--ct-shell-bg)' }} aria-hidden="true" />
            <h2 id="fwc-title" className="sheet-title">
              FWC &amp; Animal Control Directory
            </h2>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close FWC and Animal Control directory"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="alert-banner error">
            <strong>Human Safety Emergency:</strong> If a coyote bites, corners, or threatens a
            person, call <strong>911</strong> immediately.
          </div>

          <div className="contact-cards">
            <div className="contact-card">
              <div>
                <strong>FWC Wildlife Alert Hotline</strong>
                <div className="field-hint">
                  Report aggressive, sick/rabid, or human-habituated coyotes in Florida
                </div>
              </div>
              <a className="btn btn-primary btn-sm" href={FWC_HOTLINE_TEL}>
                <Phone size={15} aria-hidden="true" />
                <span className="tabular">{FWC_HOTLINE_DISPLAY}</span>
              </a>
            </div>

            <div className="contact-card">
              <div>
                <strong>{animalControlName}</strong>
                <div className="field-hint">
                  {animalControlPhone
                    ? 'County animal services & stray/bite reporting'
                    : 'Not configured yet — tap Add Local Numbers below'}
                </div>
              </div>
              {animalControlPhone ? (
                <a className="btn btn-primary btn-sm" href={toTelHref(animalControlPhone)}>
                  <Phone size={15} aria-hidden="true" />
                  <span className="tabular">{animalControlPhone}</span>
                </a>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditing(true)}
                >
                  Add Number
                </button>
              )}
            </div>

            <div className="contact-card">
              <div>
                <strong>{emergencyVetName}</strong>
                <div className="field-hint">
                  {emergencyVetPhone
                    ? 'Urgent pet bite & puncture care'
                    : 'Save your nearest 24/7 vet phone number'}
                </div>
              </div>
              {emergencyVetPhone ? (
                <a className="btn btn-danger-outline btn-sm" href={toTelHref(emergencyVetPhone)}>
                  <Phone size={15} aria-hidden="true" />
                  <span className="tabular">{emergencyVetPhone}</span>
                </a>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditing(true)}
                >
                  Add Number
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? 'Cancel Edit' : 'Customize Local Numbers on This Phone'}
            </button>
          </div>

          {editing && (
            <div className="verify-box">
              <div className="field-hint">
                Saved locally on your device (sheet owners can also set neighborhood-wide defaults in
                the Google Sheet Settings tab).
              </div>
              <input
                type="text"
                className="text-input"
                placeholder="County Animal Control name"
                value={localContacts.animalControlName}
                onChange={(e) =>
                  setLocalContacts((c) => ({ ...c, animalControlName: e.target.value }))
                }
              />
              <input
                type="tel"
                className="text-input"
                placeholder="Animal Control phone (e.g. 555-234-5678)"
                value={localContacts.animalControlPhone}
                onChange={(e) =>
                  setLocalContacts((c) => ({ ...c, animalControlPhone: e.target.value }))
                }
              />
              <input
                type="text"
                className="text-input"
                placeholder="24/7 Emergency Vet name"
                value={localContacts.emergencyVetName}
                onChange={(e) =>
                  setLocalContacts((c) => ({ ...c, emergencyVetName: e.target.value }))
                }
              />
              <input
                type="tel"
                className="text-input"
                placeholder="Emergency Vet phone"
                value={localContacts.emergencyVetPhone}
                onChange={(e) =>
                  setLocalContacts((c) => ({ ...c, emergencyVetPhone: e.target.value }))
                }
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveLocalContacts}>
                Save Numbers
              </button>
            </div>
          )}

          <div className="field-group">
            <span className="field-label">Official FWC Reporting &amp; Guidance</span>
            {latestSighting && (
              <button type="button" className="btn btn-secondary" onClick={() => void handleCopyLatest()}>
                <ClipboardCopy size={16} aria-hidden="true" />
                <span>
                  {copiedLatest
                    ? 'Latest Incident Summary Copied!'
                    : 'Copy Latest Incident Details for FWC Form'}
                </span>
              </button>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <a
                className="btn btn-primary"
                href={FWC_ALERT_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={16} aria-hidden="true" />
                <span>FWC Wildlife Alert Portal</span>
              </a>
              <a
                className="btn btn-ghost"
                href={FWC_COYOTE_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={16} aria-hidden="true" />
                <span>FWC Coyote Living Guide</span>
              </a>
            </div>
          </div>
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
