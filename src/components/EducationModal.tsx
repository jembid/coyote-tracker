import { useState } from 'react';
import { BookOpen, Calendar, Eye, ShieldCheck, Volume2, X } from 'lucide-react';
import { readChecklistState, saveChecklistState } from '../config';

interface EducationModalProps {
  onClose: () => void;
}

type EduTab = 'seasons' | 'hazing' | 'id' | 'attractants';

const ATTRACTANT_ITEMS = [
  { id: 'edu_food', label: 'Feed pets indoors; never leave bowls outside overnight' },
  { id: 'edu_trash', label: 'Secure trash and compost bins with tight latching lids' },
  { id: 'edu_fruit', label: 'Pick up fallen fruit, acorns, and bird-feeder seed scatter' },
  { id: 'edu_brush', label: 'Trim low shrubs & seal gaps under decks, sheds, or porches' },
  { id: 'edu_fence', label: 'Install 6 ft fencing with coyote rollers or buried apron' },
];

function getCurrentSeasonKey(monthIndex: number): 'mating' | 'pupping' | 'dispersal' {
  if (monthIndex <= 2) return 'mating';
  if (monthIndex <= 7) return 'pupping';
  return 'dispersal';
}

export function EducationModal({ onClose }: EducationModalProps) {
  const [tab, setTab] = useState<EduTab>('seasons');
  const [checklist, setChecklist] = useState<Record<string, boolean>>(() => readChecklistState());
  const currentSeason = getCurrentSeasonKey(new Date().getMonth());

  function toggleAttractant(id: string) {
    const next = { ...checklist, [id]: !checklist[id] };
    setChecklist(next);
    saveChecklistState(next);
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="edu-title">
      <div className="sheet-panel sheet-panel-wide">
        <div className="sheet-header">
          <h2 id="edu-title" className="sheet-title">
            Coyote Education &amp; Coexistence
          </h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close coyote education"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="mascot-hero-card">
            <img
              src="./images/coyote-full.png"
              alt="CoyoteTracker field guide mascot"
              className="mascot-hero-img"
              width={92}
              height={120}
            />
            <div>
              <strong>Know Your Neighborhood Wildlife</strong>
              <p className="field-hint" style={{ margin: '4px 0 0' }}>
                Coyotes thrive in suburban greenbelts, golf courses, and culverts. Understanding
                their seasons and using consistent hazing keeps pets safe.
              </p>
            </div>
          </div>

          <div className="edu-tabs" role="tablist" aria-label="Coyote education topics">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'seasons'}
              className={`edu-tab ${tab === 'seasons' ? 'active' : ''}`}
              onClick={() => setTab('seasons')}
            >
              <Calendar size={14} aria-hidden="true" />
              <span>Seasons</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'hazing'}
              className={`edu-tab ${tab === 'hazing' ? 'active' : ''}`}
              onClick={() => setTab('hazing')}
            >
              <Volume2 size={14} aria-hidden="true" />
              <span>Hazing</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'id'}
              className={`edu-tab ${tab === 'id' ? 'active' : ''}`}
              onClick={() => setTab('id')}
            >
              <Eye size={14} aria-hidden="true" />
              <span>ID &amp; Myths</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'attractants'}
              className={`edu-tab ${tab === 'attractants' ? 'active' : ''}`}
              onClick={() => setTab('attractants')}
            >
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Yard Proofing</span>
            </button>
          </div>

          {tab === 'seasons' && (
            <div className="edu-section">
              <div className={`edu-card ${currentSeason === 'mating' ? 'current' : ''}`}>
                <div className="edu-card-top">
                  <strong>Jan – Mar: Breeding &amp; Territorial Season</strong>
                  {currentSeason === 'mating' && <span className="tier-tag tier-recent">Current</span>}
                </div>
                <p className="field-hint" style={{ margin: '4px 0 0' }}>
                  Coyotes travel farther looking for mates and loudly defend territory. Keep dogs on
                  short leashes near parks and wooded edges.
                </p>
              </div>

              <div className={`edu-card ${currentSeason === 'pupping' ? 'current' : ''}`}>
                <div className="edu-card-top">
                  <strong>Apr – Aug: Pupping &amp; Denning Season</strong>
                  {currentSeason === 'pupping' && <span className="tier-tag tier-active">Current</span>}
                </div>
                <p className="field-hint" style={{ margin: '4px 0 0' }}>
                  Highest risk for dogs near dens (culverts, dry washes, thick palmettos). Parents
                  escort or shadow dogs that walk too close to pups.
                </p>
              </div>

              <div className={`edu-card ${currentSeason === 'dispersal' ? 'current' : ''}`}>
                <div className="edu-card-top">
                  <strong>Sep – Dec: Juvenile Dispersal</strong>
                  {currentSeason === 'dispersal' && <span className="tier-tag tier-week">Current</span>}
                </div>
                <p className="field-hint" style={{ margin: '4px 0 0' }}>
                  Young coyotes leave family packs to find new territory, leading to more daytime
                  street crossings and backyard curiosity.
                </p>
              </div>
            </div>
          )}

          {tab === 'hazing' && (
            <div className="edu-section">
              <div className="alert-banner info">
                <strong>Goal of Hazing:</strong> Reinforce a coyote&apos;s natural fear of humans
                without harming the animal—only haze when a coyote is in your yard, street, or
                approaching you.
              </div>
              <div className="edu-card">
                <strong>1. Stand tall &amp; face the coyote</strong>
                <p className="field-hint" style={{ margin: '4px 0 0' }}>
                  Never run or turn your back—running triggers a chase instinct. Pick up small pets
                  or pull dogs tightly beside you.
                </p>
              </div>
              <div className="edu-card">
                <strong>2. Make loud, assertive noise</strong>
                <p className="field-hint" style={{ margin: '4px 0 0' }}>
                  Shout firmly (&ldquo;Go away!&rdquo;), blow an air horn or whistle, bang pots, or
                  pop open an umbrella toward it.
                </p>
              </div>
              <div className="edu-card">
                <strong>3. Do not haze near an active den or sick animal</strong>
                <p className="field-hint" style={{ margin: '4px 0 0' }}>
                  If a coyote is protecting pups, injured, or appears sick/disoriented, slowly back
                  away and call FWC or Animal Control.
                </p>
              </div>
            </div>
          )}

          {tab === 'id' && (
            <div className="edu-section">
              <div className="edu-card">
                <strong>
                  <BookOpen size={14} style={{ verticalAlign: '-2px' }} aria-hidden="true" /> Coyote vs.
                  Fox vs. Domestic Dog
                </strong>
                <ul className="setup-steps" style={{ marginTop: 6 }}>
                  <li>
                    <strong>Coyote (20–40 lb):</strong> Pointed upright ears, narrow muzzle, long legs,
                    and a bushy black-tipped tail held <em>down</em> while trotting.
                  </li>
                  <li>
                    <strong>Gray / Red Fox (7–14 lb):</strong> Much smaller, shorter legs, large
                    plume tail often carried level.
                  </li>
                  <li>
                    <strong>Stray Shepherd / Husky Mix:</strong> Broader snout, thicker paws, tail
                    often curled or carried high.
                  </li>
                </ul>
              </div>
              <div className="edu-card">
                <strong>Common Myths</strong>
                <p className="field-hint" style={{ margin: '4px 0 0' }}>
                  Seeing a coyote during the day does <em>not</em> automatically mean rabies—urban
                  coyotes routinely forage during daylight, especially in fall/winter or when pups
                  are growing.
                </p>
              </div>
            </div>
          )}

          {tab === 'attractants' && (
            <div className="edu-section">
              <p className="field-hint" style={{ margin: 0 }}>
                Check off items you&apos;ve completed around your home (saved on this device):
              </p>
              <div className="checklist-box">
                {ATTRACTANT_ITEMS.map((item) => (
                  <label key={item.id} className="checklist-row">
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[item.id])}
                      onChange={() => toggleAttractant(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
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
