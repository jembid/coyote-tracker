import { useMemo, useState } from 'react';
import { ClipboardCheck, Download, MapPin, Printer, Search, ShieldCheck, X } from 'lucide-react';
import { exportRegistryCsv, formatExactDateTime } from '../lib/geo';
import { INCIDENT_META, type Sighting } from '../types/sighting';

interface VerifiedRegistryModalProps {
  sightings: Sighting[];
  onSelectSighting: (id: string) => void;
  onClose: () => void;
}

type RegistryFilter = 'all_trusted' | 'verified' | 'attacks' | 'community';

export function VerifiedRegistryModal({
  sightings,
  onSelectSighting,
  onClose,
}: VerifiedRegistryModalProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<RegistryFilter>('all_trusted');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sightings.filter((s) => {
      const isTrusted =
        s.verificationStatus === 'verified' ||
        s.verificationStatus === 'community' ||
        s.incidentType === 'attack';

      if (filter === 'all_trusted' && !isTrusted) return false;
      if (filter === 'verified' && s.verificationStatus !== 'verified') return false;
      if (filter === 'attacks' && s.incidentType !== 'attack') return false;
      if (filter === 'community' && s.confirmations < 2) return false;

      if (!q) return true;
      const haystack = `${s.landmark} ${s.notes} ${s.caseNumber || ''} ${s.verificationNote || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [sightings, filter, query]);

  function handleExportCsv() {
    const csv = exportRegistryCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coyotetracker-registry-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="registry-title">
      <div className="sheet-panel sheet-panel-wide">
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ClipboardCheck size={20} style={{ color: 'var(--ct-week)' }} aria-hidden="true" />
            <h2 id="registry-title" className="sheet-title">
              Verified Incident Registry
            </h2>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close verified incident registry"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="registry-toolbar">
            <div className="search-input-wrap">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                className="text-input search-input"
                placeholder="Search landmark, case #, or notes…"
                aria-label="Search incident registry"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="edu-tabs" role="group" aria-label="Registry filter">
              {(
                [
                  { id: 'all_trusted', label: 'Verified & Confirmed' },
                  { id: 'verified', label: 'Moderator Verified' },
                  { id: 'attacks', label: 'Attacks' },
                  { id: 'community', label: '2+ Confirmations' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`edu-tab ${filter === opt.id ? 'active' : ''}`}
                  aria-pressed={filter === opt.id}
                  onClick={() => setFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 12px' }}>
              <img
                src="./images/coyote-full.png"
                alt=""
                className="empty-mascot-img"
                width={96}
                height={125}
              />
              <h3>No matching registry entries</h3>
              <p>
                Reports with <strong>2+ neighbor confirmations</strong>, reported attacks, or
                moderator verification appear here for HOA and Animal Control records.
              </p>
            </div>
          ) : (
            <div className="registry-list">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="registry-row"
                  onClick={() => {
                    onClose();
                    onSelectSighting(item.id);
                  }}
                >
                  <div className="registry-row-top">
                    <strong>
                      {item.landmark || `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`}
                    </strong>
                    <span className="field-hint tabular">{formatExactDateTime(item.spottedAt)}</span>
                  </div>
                  <div className="row-meta">
                    <span
                      className={`tier-tag ${
                        item.incidentType === 'attack'
                          ? 'tier-active'
                          : item.incidentType === 'den'
                          ? 'tier-recent'
                          : 'tier-week'
                      }`}
                    >
                      {INCIDENT_META[item.incidentType].shortLabel}
                    </span>
                    {item.verificationStatus === 'verified' ? (
                      <span className="tier-tag tier-verified">
                        <ShieldCheck size={11} style={{ marginRight: 3 }} aria-hidden="true" />
                        Moderator Verified{item.caseNumber ? ` #${item.caseNumber}` : ''}
                      </span>
                    ) : item.verificationStatus === 'community' ? (
                      <span className="tier-tag tier-week tabular">
                        {item.confirmations}x Confirmed
                      </span>
                    ) : null}
                    <span className="tabular">
                      <MapPin size={11} style={{ verticalAlign: '-1px' }} aria-hidden="true" />{' '}
                      {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                    </span>
                  </div>
                  {item.notes && <p className="row-notes">{item.notes}</p>}
                  {item.verificationNote && (
                    <div className="field-hint" style={{ marginTop: 4 }}>
                      Note: {item.verificationNote}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sheet-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={filtered.length === 0}
              onClick={handleExportCsv}
            >
              <Download size={15} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={filtered.length === 0}
              onClick={() => window.print()}
            >
              <Printer size={15} aria-hidden="true" />
              <span>Print Log</span>
            </button>
          </div>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
