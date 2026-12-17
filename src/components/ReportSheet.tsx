import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Home, MapPin, Phone, X } from 'lucide-react';
import { FWC_HOTLINE_DISPLAY, FWC_HOTLINE_TEL, readSavedPin, savePin } from '../config';
import { reverseGeocodeLandmark } from '../lib/geo';
import {
  ATTACK_TARGET_OPTIONS,
  BEHAVIOR_META,
  DIRECTION_OPTIONS,
  INJURY_SEVERITY_OPTIONS,
  PET_CONTEXT_OPTIONS,
  type AttackTarget,
  type AuthoritiesStatus,
  type BehaviorType,
  type IncidentType,
  type InjurySeverity,
  type NewSightingInput,
  type PetContext,
  type TravelDirection,
} from '../types/sighting';

interface ReportSheetProps {
  lat: number;
  lng: number;
  initialIncidentType?: IncidentType;
  pinRequired: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  onCancel: () => void;
  onSubmit: (input: NewSightingInput, pin: string) => Promise<void>;
}

const COUNT_CHOICES = [
  { value: 1, label: 'Solo' },
  { value: 2, label: 'Pair' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5+' },
];

type TimeOffsetKey = 'now' | '15m' | '1h' | 'custom';

function toLocalDateTimeInputValue(date: Date): string {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export function ReportSheet({
  lat,
  lng,
  initialIncidentType = 'sighting',
  pinRequired,
  isSubmitting,
  submitError,
  onCancel,
  onSubmit,
}: ReportSheetProps) {
  const [incidentType, setIncidentType] = useState<IncidentType>(initialIncidentType);
  const [count, setCount] = useState<number>(1);
  const [timeChoice, setTimeChoice] = useState<TimeOffsetKey>('now');
  const [customDateTime, setCustomDateTime] = useState<string>(() =>
    toLocalDateTimeInputValue(new Date())
  );
  const [behavior, setBehavior] = useState<BehaviorType>(() =>
    initialIncidentType === 'attack'
      ? 'approached'
      : initialIncidentType === 'den'
      ? 'den_pups'
      : 'passing'
  );
  const [direction, setDirection] = useState<TravelDirection>(
    initialIncidentType === 'den' ? 'stationary' : 'unknown'
  );
  const [attackTarget, setAttackTarget] = useState<AttackTarget>('pet_dog');
  const [injurySeverity, setInjurySeverity] = useState<InjurySeverity>('none');
  const [petContext, setPetContext] = useState<PetContext>('leashed');
  const [authoritiesNotified, setAuthoritiesNotified] = useState<AuthoritiesStatus>('no');
  const [landmark, setLandmark] = useState<string>('');
  const [lookupPending, setLookupPending] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');
  const [reporter, setReporter] = useState<string>('');
  const [pin, setPin] = useState<string>(() => readSavedPin());
  const [rememberPin, setRememberPin] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    setLookupPending(true);
    reverseGeocodeLandmark(lat, lng).then((place) => {
      if (!cancelled) {
        if (place) {
          setLandmark((prev) => (prev.trim() ? prev : place));
        }
        setLookupPending(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [lat, lng]);

  function handleIncidentTypeChange(next: IncidentType) {
    setIncidentType(next);
    if (next === 'attack') {
      setBehavior('approached');
    } else if (next === 'den') {
      setBehavior('den_pups');
      setDirection('stationary');
    }
  }

  function computeSpottedAtIso(): string {
    const now = Date.now();
    if (timeChoice === 'now') return new Date(now).toISOString();
    if (timeChoice === '15m') return new Date(now - 15 * 60 * 1000).toISOString();
    if (timeChoice === '1h') return new Date(now - 60 * 60 * 1000).toISOString();
    const parsed = new Date(customDateTime);
    return Number.isNaN(parsed.getTime()) ? new Date(now).toISOString() : parsed.toISOString();
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (rememberPin && pin.trim()) {
      savePin(pin);
    } else if (!rememberPin) {
      savePin('');
    }
    await onSubmit(
      {
        lat,
        lng,
        spottedAt: computeSpottedAtIso(),
        count,
        behavior,
        direction,
        landmark: landmark.trim(),
        notes: notes.trim(),
        reporter: reporter.trim(),
        incidentType,
        ...(incidentType === 'attack'
          ? {
              attackTarget,
              injurySeverity,
              petContext,
              authoritiesNotified,
            }
          : {}),
      },
      pin.trim()
    );
  }

  const sheetHeading =
    incidentType === 'attack'
      ? 'Report Coyote Attack'
      : incidentType === 'den'
      ? 'Report Coyote Den / Territory'
      : 'Mark Coyote Sighting';

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="report-title">
      <form className="sheet-panel" onSubmit={handleFormSubmit}>
        <div className="sheet-header">
          <h2 id="report-title" className="sheet-title">
            {sheetHeading}
          </h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onCancel}
            aria-label="Close report form"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="field-group">
            <span className="field-label">Report Type</span>
            <div className="type-toggle-row" role="group" aria-label="Incident type">
              <button
                type="button"
                className={`type-pill ${incidentType === 'sighting' ? 'active' : ''}`}
                aria-pressed={incidentType === 'sighting'}
                onClick={() => handleIncidentTypeChange('sighting')}
              >
                <MapPin size={15} aria-hidden="true" />
                <span>Sighting</span>
              </button>
              <button
                type="button"
                className={`type-pill type-pill-danger ${incidentType === 'attack' ? 'active' : ''}`}
                aria-pressed={incidentType === 'attack'}
                onClick={() => handleIncidentTypeChange('attack')}
              >
                <AlertTriangle size={15} aria-hidden="true" />
                <span>Attack</span>
              </button>
              <button
                type="button"
                className={`type-pill type-pill-den ${incidentType === 'den' ? 'active' : ''}`}
                aria-pressed={incidentType === 'den'}
                onClick={() => handleIncidentTypeChange('den')}
              >
                <Home size={15} aria-hidden="true" />
                <span>Den / Pups</span>
              </button>
            </div>
          </div>

          {incidentType === 'attack' && (
            <div className="alert-banner error" role="note">
              <strong>Emergency first:</strong> If a person was bitten or a pet needs urgent care,
              call <strong>911</strong> or your emergency vet immediately, then notify{' '}
              <a href={FWC_HOTLINE_TEL} style={{ color: 'inherit', fontWeight: 800 }}>
                <Phone size={12} style={{ verticalAlign: '-1px' }} aria-hidden="true" /> FWC{' '}
                {FWC_HOTLINE_DISPLAY}
              </a>
              .
            </div>
          )}

          {incidentType === 'den' && (
            <div className="alert-banner info" role="note">
              <strong>Seasonal Den / Territory:</strong> Den pins stay active on the map for up to
              120 days with a 500 m dog-avoidance buffer.
            </div>
          )}

          <div
            className="alert-banner info tabular"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <MapPin size={16} aria-hidden="true" />
            <span>
              Pin set at {lat.toFixed(5)}, {lng.toFixed(5)}
              {lookupPending ? ' · Looking up nearest street…' : ''}
            </span>
          </div>

          {submitError && (
            <div className="alert-banner error" role="alert">
              {submitError}
            </div>
          )}

          <div className="field-group">
            <label htmlFor="ct-landmark" className="field-label">
              Nearest Street, Trail, or Landmark
            </label>
            <input
              id="ct-landmark"
              type="text"
              className="text-input"
              maxLength={120}
              placeholder="e.g. Oak Creek Park entrance or Maple & 4th"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
            />
          </div>

          {incidentType === 'attack' && (
            <>
              <div className="field-group">
                <span className="field-label">Who or what was targeted?</span>
                <div className="chip-select-row" role="group" aria-label="Attack target">
                  {ATTACK_TARGET_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`dir-btn ${attackTarget === opt.value ? 'active' : ''}`}
                      aria-pressed={attackTarget === opt.value}
                      onClick={() => setAttackTarget(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Injury Severity</span>
                <div className="chip-select-row" role="group" aria-label="Injury severity">
                  {INJURY_SEVERITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`dir-btn ${injurySeverity === opt.value ? 'active' : ''}`}
                      aria-pressed={injurySeverity === opt.value}
                      onClick={() => setInjurySeverity(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Location / Leash Context</span>
                <div className="chip-select-row" role="group" aria-label="Pet context">
                  {PET_CONTEXT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`dir-btn ${petContext === opt.value ? 'active' : ''}`}
                      aria-pressed={petContext === opt.value}
                      onClick={() => setPetContext(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Were FWC or Animal Control notified?</span>
                <div className="chip-select-row" role="group" aria-label="Authorities notified">
                  {(
                    [
                      { value: 'yes', label: 'Yes' },
                      { value: 'no', label: 'No' },
                      { value: 'unknown', label: 'Not yet' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`dir-btn ${authoritiesNotified === opt.value ? 'active' : ''}`}
                      aria-pressed={authoritiesNotified === opt.value}
                      onClick={() => setAuthoritiesNotified(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="field-group">
            <span className="field-label">How many coyotes?</span>
            <div className="segmented-row" role="group" aria-label="Number of coyotes">
              {COUNT_CHOICES.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`seg-btn tabular ${count === opt.value ? 'active' : ''}`}
                  aria-pressed={count === opt.value}
                  onClick={() => setCount(opt.value)}
                >
                  {opt.value === 5 ? '5+' : opt.value}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">When did you spot them?</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(
                [
                  { id: 'now', label: 'Just now' },
                  { id: '15m', label: '15 min ago' },
                  { id: '1h', label: '1 hr ago' },
                  { id: 'custom', label: 'Custom time' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`dir-btn ${timeChoice === opt.id ? 'active' : ''}`}
                  aria-pressed={timeChoice === opt.id}
                  onClick={() => setTimeChoice(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {timeChoice === 'custom' && (
              <input
                type="datetime-local"
                className="text-input"
                aria-label="Custom sighting time"
                value={customDateTime}
                onChange={(e) => setCustomDateTime(e.target.value)}
              />
            )}
          </div>

          <div className="field-group">
            <span className="field-label">Behavior</span>
            <div className="behavior-grid" role="group" aria-label="Coyote behavior">
              {(Object.keys(BEHAVIOR_META) as BehaviorType[]).map((key) => {
                const meta = BEHAVIOR_META[key];
                const active = behavior === key;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`choice-tile ${active ? 'active' : ''} ${
                      meta.elevated ? 'elevated' : ''
                    }`}
                    aria-pressed={active}
                    onClick={() => setBehavior(key)}
                  >
                    <strong>{meta.label}</strong>
                    <span>{meta.cautionHint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Travel direction (optional)</span>
            <div className="direction-grid" role="group" aria-label="Direction coyote was heading">
              {DIRECTION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`dir-btn ${direction === opt.value ? 'active' : ''}`}
                  aria-pressed={direction === opt.value}
                  onClick={() => setDirection(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="ct-notes" className="field-label">
              Pet Safety Notes (optional)
            </label>
            <textarea
              id="ct-notes"
              className="textarea-input"
              maxLength={320}
              placeholder="e.g. Heading into the culvert behind the school, keep dogs on short leash"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="ct-reporter" className="field-label">
              Your first name or initials (optional)
            </label>
            <input
              id="ct-reporter"
              type="text"
              className="text-input"
              maxLength={40}
              placeholder="Neighbor"
              value={reporter}
              onChange={(e) => setReporter(e.target.value)}
            />
            <span className="field-hint">
              For your privacy, avoid sharing exact home addresses or full names.
            </span>
          </div>

          {pinRequired && (
            <div className="field-group">
              <label htmlFor="ct-pin" className="field-label">
                Neighborhood Posting PIN (required)
              </label>
              <input
                id="ct-pin"
                type="password"
                inputMode="numeric"
                className="text-input"
                required
                placeholder="Enter neighborhood PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                <input
                  type="checkbox"
                  checked={rememberPin}
                  onChange={(e) => setRememberPin(e.target.checked)}
                />
                <span>Remember PIN on this phone</span>
              </label>
            </div>
          )}
        </div>

        <div className="sheet-footer">
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-report" disabled={isSubmitting}>
            <Check size={18} aria-hidden="true" />
            <span>
              {isSubmitting
                ? 'Posting…'
                : incidentType === 'attack'
                ? 'Post Attack Alert'
                : incidentType === 'den'
                ? 'Post Den Alert'
                : 'Post Alert'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
