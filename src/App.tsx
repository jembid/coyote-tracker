import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crosshair, LocateFixed, X } from 'lucide-react';
import { AlertsModal } from './components/AlertsModal';
import { CoyoteMap } from './components/CoyoteMap';
import { DensTerritoriesModal } from './components/DensTerritoriesModal';
import { EducationModal } from './components/EducationModal';
import { FeatureHubModal } from './components/FeatureHubModal';
import { FwcControlModal } from './components/FwcControlModal';
import { HeatMapModal } from './components/HeatMapModal';
import { MapControls } from './components/MapControls';
import { ReportSheet } from './components/ReportSheet';
import { SafetyTipsModal } from './components/SafetyTipsModal';
import { SightingDetail } from './components/SightingDetail';
import { SightingsList } from './components/SightingsList';
import { SyncSetupModal } from './components/SyncSetupModal';
import { TopBar } from './components/TopBar';
import { VerifiedRegistryModal } from './components/VerifiedRegistryModal';
import {
  clearWatchZone,
  DEFAULT_CENTER,
  DEFAULT_ZOOM_NEIGHBORHOOD,
  readConfiguredApiUrl,
  readSavedMapView,
  readSavedPin,
  readWatchZone,
  saveMapView,
  saveWatchZone,
} from './config';
import {
  computeWatchZoneAlerts,
  filterSightingsByCategory,
  filterSightingsByTime,
  formatDistance,
  haversineMeters,
  summarizeNeighborhoodAlert,
} from './lib/geo';
import {
  confirmCloudSighting,
  confirmLocalSighting,
  createCloudSighting,
  createLocalSighting,
  createSampleNeighborhoodSightings,
  deleteLocalSighting,
  fetchCloudSightings,
  flagCloudSighting,
  readCachedCloudSightings,
  readConfirmedIds,
  readFlaggedIds,
  readLocalSightings,
  readOwnIds,
  subscribeCloudAlerts,
  unsubscribeCloudAlerts,
  verifyCloudSighting,
  verifyLocalSighting,
  writeLocalSightings,
} from './lib/storage';
import {
  BEHAVIOR_META,
  DEFAULT_CONTACTS,
  type AlertSubscriptionInput,
  type CategoryFilter,
  type HubModalId,
  type IncidentType,
  type LatLngPoint,
  type MapLayerMode,
  type NewSightingInput,
  type Sighting,
  type SortMode,
  type SyncStatus,
  type TimeFilter,
  type VerificationStatus,
  type WatchZone,
} from './types/sighting';

export function App() {
  const apiUrl = useMemo(() => readConfiguredApiUrl(), []);
  const [sightings, setSightings] = useState<Sighting[]>(() =>
    readConfiguredApiUrl() ? readCachedCloudSightings() : readLocalSightings()
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => ({
    mode: readConfiguredApiUrl() ? 'cloud' : 'local',
    state: 'idle',
    pinRequired: false,
    neighborhoodName: 'Neighborhood Watch',
    adminPinEnabled: false,
    emailAlertsEnabled: false,
    ntfyTopic: '',
    contacts: { ...DEFAULT_CONTACTS },
  }));

  const [timeFilter, setTimeFilter] = useState<TimeFilter>('7d');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [showCautionZones, setShowCautionZones] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [showTerritories, setShowTerritories] = useState<boolean>(false);
  const [mapLayer, setMapLayer] = useState<MapLayerMode>('street');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [watchZone, setWatchZone] = useState<WatchZone | null>(() => readWatchZone());

  const [userPos, setUserPos] = useState<LatLngPoint | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'active' | 'error'>('idle');

  const initialView = useMemo(() => readSavedMapView(), []);
  const initialCenter = useMemo<[number, number] | null>(() => {
    if (initialView) return [initialView.lat, initialView.lng];
    if (sightings.length > 0) return [sightings[0].lat, sightings[0].lng];
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const initialZoom = useMemo<number | null>(() => {
    if (initialView) return initialView.zoom;
    if (sightings.length > 0) return DEFAULT_ZOOM_NEIGHBORHOOD;
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mapCenterRef = useRef<{ lat: number; lng: number; zoom: number }>({
    lat: initialCenter ? initialCenter[0] : DEFAULT_CENTER[0],
    lng: initialCenter ? initialCenter[1] : DEFAULT_CENTER[1],
    zoom: initialZoom ?? 4,
  });

  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    nonce: number;
  } | null>(null);
  const zoomControlsRef = useRef<{ zoomIn: () => void; zoomOut: () => void }>({
    zoomIn: () => undefined,
    zoomOut: () => undefined,
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isPickingLocation, setIsPickingLocation] = useState<boolean>(false);
  const [reportMode, setReportMode] = useState<IncidentType>('sighting');
  const [reportCoords, setReportCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isDetailBusy, setIsDetailBusy] = useState<boolean>(false);

  const [mobileListOpen, setMobileListOpen] = useState<boolean>(false);
  const [activeModal, setActiveModal] = useState<HubModalId>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [ownIds, setOwnIds] = useState<Set<string>>(() => readOwnIds());
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(() => readConfirmedIds());
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(() => readFlaggedIds());

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 4200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const syncFromCloud = useCallback(async (targetUrl: string) => {
    if (!targetUrl) {
      setSyncStatus({
        mode: 'local',
        state: 'idle',
        pinRequired: false,
        neighborhoodName: 'Neighborhood Watch',
        adminPinEnabled: false,
        emailAlertsEnabled: false,
        ntfyTopic: '',
        contacts: { ...DEFAULT_CONTACTS },
      });
      setSightings(readLocalSightings());
      return;
    }

    setSyncStatus((prev) => ({ ...prev, mode: 'cloud', state: 'syncing', error: undefined }));
    try {
      const result = await fetchCloudSightings(targetUrl);
      setSightings(result.sightings);
      setSyncStatus({
        mode: 'cloud',
        state: 'synced',
        lastSyncedAt: new Date().toISOString(),
        pinRequired: result.pinRequired,
        neighborhoodName: result.neighborhoodName,
        adminPinEnabled: result.adminPinEnabled,
        emailAlertsEnabled: result.emailAlertsEnabled,
        ntfyTopic: result.ntfyTopic,
        contacts: result.contacts,
      });
    } catch (err) {
      setSyncStatus((prev) => ({
        ...prev,
        mode: 'cloud',
        state: 'error',
        error: err instanceof Error ? err.message : 'Unable to sync with Google Sheet',
      }));
    }
  }, []);

  useEffect(() => {
    if (apiUrl) {
      void syncFromCloud(apiUrl);
    }
  }, [apiUrl, syncFromCloud]);

  // Deep link support: #sighting=<id>
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#sighting=')) {
      const id = decodeURIComponent(hash.slice('#sighting='.length));
      const match = sightings.find((s) => s.id === id);
      if (match) {
        setSelectedId(match.id);
        setFlyToTarget({ lat: match.lat, lng: match.lng, zoom: 16, nonce: Date.now() });
      }
    }
  }, [sightings]);

  const timeFilteredSightings = useMemo(
    () =>
      filterSightingsByTime(
        sightings,
        timeFilter,
        Date.now(),
        categoryFilter === 'den' || showTerritories
      ),
    [sightings, timeFilter, categoryFilter, showTerritories]
  );

  const filteredSightings = useMemo(
    () => filterSightingsByCategory(timeFilteredSightings, categoryFilter),
    [timeFilteredSightings, categoryFilter]
  );

  const alertSummary = useMemo(
    () => summarizeNeighborhoodAlert(filteredSightings, userPos),
    [filteredSightings, userPos]
  );

  const watchZoneAlerts = useMemo(
    () => computeWatchZoneAlerts(sightings, watchZone),
    [sightings, watchZone]
  );

  const hubCounts = useMemo(() => {
    const attacks = sightings.filter((s) => s.incidentType === 'attack').length;
    const dens = sightings.filter((s) => s.incidentType === 'den' || s.behavior === 'den_pups').length;
    const petIncidents = sightings.filter(
      (s) => s.incidentType === 'attack' || s.behavior === 'approached'
    ).length;
    const verified = sightings.filter(
      (s) =>
        s.verificationStatus === 'verified' ||
        s.verificationStatus === 'community' ||
        s.incidentType === 'attack'
    ).length;
    return {
      total: filteredSightings.length,
      attacks,
      dens,
      petIncidents,
      verified,
      unreadAlerts: watchZoneAlerts.unreadCount,
    };
  }, [sightings, filteredSightings.length, watchZoneAlerts.unreadCount]);

  const selectedSighting = useMemo(
    () => sightings.find((s) => s.id === selectedId) ?? null,
    [sightings, selectedId]
  );

  const hasDemoSightings = useMemo(() => sightings.some((s) => s.isDemo), [sightings]);

  const handleLocateMe = useCallback(
    (onSuccessMovePin = false) => {
      if (!('geolocation' in navigator)) {
        setGpsStatus('error');
        showToast('GPS is not supported in this browser. Pan the map manually.');
        return;
      }

      setGpsStatus('loading');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next: LatLngPoint = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
          };
          setUserPos(next);
          setGpsStatus('active');
          setFlyToTarget({ lat: next.lat, lng: next.lng, zoom: 16, nonce: Date.now() });
          if (onSuccessMovePin) {
            mapCenterRef.current = { lat: next.lat, lng: next.lng, zoom: 16 };
          }
          showToast('Centered on your GPS location');
        },
        (err) => {
          setGpsStatus('error');
          if (err.code === err.PERMISSION_DENIED) {
            showToast('Location permission denied. Allow GPS in browser settings or pan the map.');
          } else {
            showToast('Could not lock GPS signal right now. Pan the map to your block.');
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    },
    [showToast]
  );

  const handleMapCenterChange = useCallback((lat: number, lng: number, zoom: number) => {
    mapCenterRef.current = { lat, lng, zoom };
    saveMapView({ lat, lng, zoom });
  }, []);

  const handleStartReport = useCallback((mode: IncidentType = 'sighting') => {
    setReportMode(mode);
    setActiveModal(null);
    setSelectedId(null);
    setMobileListOpen(false);
    setIsPickingLocation(true);
  }, []);

  const handleMapClickIdle = useCallback((lat: number, lng: number) => {
    setReportMode('sighting');
    setSelectedId(null);
    setFlyToTarget({ lat, lng, zoom: Math.max(mapCenterRef.current.zoom, 15), nonce: Date.now() });
    mapCenterRef.current = { lat, lng, zoom: Math.max(mapCenterRef.current.zoom, 15) };
    setIsPickingLocation(true);
  }, []);

  const handleConfirmPinLocation = useCallback(() => {
    setIsPickingLocation(false);
    setSubmitError(null);
    setReportCoords({ lat: mapCenterRef.current.lat, lng: mapCenterRef.current.lng });
  }, []);

  const handleSubmitReport = useCallback(
    async (input: NewSightingInput, pin: string) => {
      setIsSubmitting(true);
      setSubmitError(null);
      try {
        let created: Sighting;
        if (apiUrl) {
          created = await createCloudSighting(apiUrl, input, pin);
          setSightings((prev) => [created, ...prev]);
        } else {
          created = createLocalSighting(input);
          setSightings(readLocalSightings());
        }
        setOwnIds(readOwnIds());
        setConfirmedIds(readConfirmedIds());
        setReportCoords(null);
        setSelectedId(created.id);
        setFlyToTarget({ lat: created.lat, lng: created.lng, zoom: 16, nonce: Date.now() });
        if (created.incidentType === 'attack') {
          showToast('Attack alert posted — FWC & Animal Control details available below');
        } else if (created.incidentType === 'den') {
          showToast('Coyote den / territory added to the neighborhood map');
        } else {
          showToast('Coyote alert posted to the neighborhood map');
        }
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : 'Could not post sighting.');
      } finally {
        setIsSubmitting(false);
      }
    },
    [apiUrl, showToast]
  );

  const handleConfirmSighting = useCallback(
    async (id: string) => {
      setIsDetailBusy(true);
      try {
        if (apiUrl) {
          const nextCount = await confirmCloudSighting(apiUrl, id);
          setSightings((prev) =>
            prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    confirmations: nextCount,
                    verificationStatus:
                      item.verificationStatus === 'verified'
                        ? 'verified'
                        : nextCount >= 2
                        ? 'community'
                        : 'unverified',
                  }
                : item
            )
          );
        } else {
          setSightings(confirmLocalSighting(id));
        }
        setConfirmedIds(readConfirmedIds());
        showToast('Confirmed coyote still active nearby');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not confirm sighting');
      } finally {
        setIsDetailBusy(false);
      }
    },
    [apiUrl, showToast]
  );

  const handleVerifySighting = useCallback(
    async (
      id: string,
      adminPin: string,
      status: VerificationStatus,
      caseNumber: string,
      verificationNote: string
    ) => {
      setIsDetailBusy(true);
      try {
        if (apiUrl) {
          const res = await verifyCloudSighting(
            apiUrl,
            id,
            adminPin,
            status,
            caseNumber,
            verificationNote
          );
          setSightings((prev) =>
            prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    verificationStatus:
                      res.verificationStatus === 'verified'
                        ? 'verified'
                        : item.confirmations >= 2
                        ? 'community'
                        : 'unverified',
                    caseNumber: res.caseNumber || undefined,
                    verificationNote: res.verificationNote || undefined,
                  }
                : item
            )
          );
        } else {
          setSightings(verifyLocalSighting(id, status, caseNumber, verificationNote));
        }
        showToast(
          status === 'verified' ? 'Incident marked Moderator Verified' : 'Verification badge removed'
        );
      } finally {
        setIsDetailBusy(false);
      }
    },
    [apiUrl, showToast]
  );

  const handleFlagSighting = useCallback(
    async (id: string) => {
      if (!apiUrl) return;
      setIsDetailBusy(true);
      try {
        const res = await flagCloudSighting(apiUrl, id, readSavedPin());
        setFlaggedIds(readFlaggedIds());
        if (res.hidden) {
          setSightings((prev) => prev.filter((item) => item.id !== id));
          setSelectedId(null);
          showToast('Sighting removed after multiple neighbor flags');
        } else {
          showToast('Sighting flagged for review');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not flag sighting');
      } finally {
        setIsDetailBusy(false);
      }
    },
    [apiUrl, showToast]
  );

  const handleDeleteLocalSighting = useCallback(
    (id: string) => {
      setSightings(deleteLocalSighting(id));
      setSelectedId(null);
      showToast('Sighting removed');
    },
    [showToast]
  );

  const handleShareSighting = useCallback(
    async (s: Sighting) => {
      const distPart = userPos
        ? ` (${formatDistance(haversineMeters(userPos.lat, userPos.lng, s.lat, s.lng))} away)`
        : '';
      const place = s.landmark || `${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}`;
      const prefix = s.incidentType === 'attack' ? 'Coyote Attack Alert' : 'Coyote Alert';
      const text = `${prefix}: ${s.count} ${s.count === 1 ? 'coyote' : 'coyotes'} (${
        BEHAVIOR_META[s.behavior].shortLabel
      }) near ${place}${distPart}. Protect pets!`;
      const shareUrl = `${window.location.origin}${window.location.pathname}#sighting=${encodeURIComponent(
        s.id
      )}`;

      try {
        if (navigator.share) {
          await navigator.share({ title: 'CoyoteTracker Alert', text, url: shareUrl });
        } else {
          await navigator.clipboard.writeText(`${text} ${shareUrl}`);
          showToast('Alert details & map link copied');
        }
      } catch {
        // User cancelled native share sheet
      }
    },
    [showToast, userPos]
  );

  const handleLoadDemo = useCallback(() => {
    const center = userPos
      ? { lat: userPos.lat, lng: userPos.lng }
      : { lat: mapCenterRef.current.lat, lng: mapCenterRef.current.lng };
    const samples = createSampleNeighborhoodSightings(center.lat, center.lng);
    if (apiUrl) {
      setSightings((prev) => [...samples, ...prev.filter((s) => !s.isDemo)]);
    } else {
      const existing = readLocalSightings().filter((s) => !s.isDemo);
      writeLocalSightings([...samples, ...existing]);
      setSightings(readLocalSightings());
    }
    setFlyToTarget({ lat: center.lat, lng: center.lng, zoom: 15, nonce: Date.now() });
    showToast('Sample demo markers added near map center');
  }, [apiUrl, showToast, userPos]);

  const handleClearDemo = useCallback(() => {
    if (apiUrl) {
      setSightings((prev) => prev.filter((s) => !s.isDemo));
    } else {
      const realOnly = readLocalSightings().filter((s) => !s.isDemo);
      writeLocalSightings(realOnly);
      setSightings(realOnly);
    }
    showToast('Sample markers cleared');
  }, [apiUrl, showToast]);

  const handleSelectFromList = useCallback(
    (id: string) => {
      setSelectedId(id);
      setMobileListOpen(false);
      const target = sightings.find((s) => s.id === id);
      if (target) {
        setFlyToTarget({ lat: target.lat, lng: target.lng, zoom: 16, nonce: Date.now() });
      }
    },
    [sightings]
  );

  const handleSaveWatchZone = useCallback(
    (zone: WatchZone) => {
      saveWatchZone(zone);
      setWatchZone(zone);
      setFlyToTarget({ lat: zone.lat, lng: zone.lng, zoom: 15, nonce: Date.now() });
      showToast('Personal Watch Zone saved');
    },
    [showToast]
  );

  const handleClearWatchZone = useCallback(() => {
    clearWatchZone();
    setWatchZone(null);
    showToast('Personal Watch Zone removed');
  }, [showToast]);

  const handleMarkWatchRead = useCallback(() => {
    if (!watchZone) return;
    const updated: WatchZone = { ...watchZone, lastCheckedAt: new Date().toISOString() };
    saveWatchZone(updated);
    setWatchZone(updated);
    showToast('Watch Zone alerts marked read');
  }, [watchZone, showToast]);

  const handleSubscribeEmail = useCallback(
    async (input: AlertSubscriptionInput): Promise<string> => {
      if (!apiUrl) {
        throw new Error('Connect Google Sheet sync to activate email alerts.');
      }
      const res = await subscribeCloudAlerts(apiUrl, input);
      return res.message;
    },
    [apiUrl]
  );

  const handleUnsubscribeEmail = useCallback(
    async (email: string): Promise<string> => {
      if (!apiUrl) {
        throw new Error('Connect Google Sheet sync to manage email alerts.');
      }
      const res = await unsubscribeCloudAlerts(apiUrl, email);
      return res.message;
    },
    [apiUrl]
  );

  const pinInstructionText =
    reportMode === 'attack'
      ? 'Move the map to place the pin where the attack occurred'
      : reportMode === 'den'
      ? 'Move the map to place the pin near the suspected den'
      : 'Move the map to place the pin where you saw the coyote';

  return (
    <div className="app-shell">
      <TopBar
        syncStatus={syncStatus}
        summary={alertSummary}
        timeFilter={timeFilter}
        onTimeFilterChange={setTimeFilter}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        showCautionZones={showCautionZones}
        onToggleCautionZones={() => setShowCautionZones((v) => !v)}
        showHeatmap={showHeatmap}
        onToggleHeatmap={() => setShowHeatmap((v) => !v)}
        mapLayer={mapLayer}
        onToggleMapLayer={() => setMapLayer((m) => (m === 'street' ? 'satellite' : 'street'))}
        unreadWatchAlerts={watchZoneAlerts.unreadCount}
        onOpenHub={() => setActiveModal('hub')}
        onOpenSync={() => setActiveModal('sync')}
        onOpenSafety={() => setActiveModal('safety')}
      />

      <main className="workspace">
        <aside className="desktop-sidebar" aria-label="Neighborhood sightings feed">
          <SightingsList
            sightings={filteredSightings}
            selectedId={selectedId}
            userPos={userPos}
            sortMode={sortMode}
            hasDemoSightings={hasDemoSightings}
            onSortChange={setSortMode}
            onSelectSighting={handleSelectFromList}
            onStartReport={() => handleStartReport('sighting')}
            onLoadDemo={handleLoadDemo}
            onClearDemo={handleClearDemo}
          />
        </aside>

        <section className="map-stage">
          <CoyoteMap
            sightings={filteredSightings}
            selectedId={selectedId}
            userPos={userPos}
            mapLayer={mapLayer}
            showCautionZones={showCautionZones}
            showHeatmap={showHeatmap}
            showTerritories={showTerritories}
            watchZone={watchZone}
            allSightingsForLayers={timeFilteredSightings}
            isPickingLocation={isPickingLocation}
            initialCenter={initialCenter}
            initialZoom={initialZoom}
            flyToTarget={flyToTarget}
            onSelectSighting={(id) => setSelectedId(id)}
            onMapClickInIdle={handleMapClickIdle}
            onCenterChange={handleMapCenterChange}
            onZoomControlsReady={(controls) => {
              zoomControlsRef.current = controls;
            }}
          />

          {isPickingLocation && (
            <>
              <div className="crosshair-overlay" aria-hidden="true">
                <div className="crosshair-reticle">
                  <div className="crosshair-ring" />
                  <Crosshair className="crosshair-pin" size={32} strokeWidth={2.5} />
                </div>
              </div>

              <div className="pin-confirm-bar" role="region" aria-label="Confirm sighting location">
                <div className="pin-confirm-header">
                  <span>{pinInstructionText}</span>
                </div>
                <div className="pin-confirm-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleLocateMe(true)}
                  >
                    <LocateFixed size={15} aria-hidden="true" />
                    <span>Use My GPS Spot</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-report btn-sm"
                    style={{ flex: 1 }}
                    onClick={handleConfirmPinLocation}
                  >
                    <Check size={16} aria-hidden="true" />
                    <span>Confirm Location</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setIsPickingLocation(false)}
                  >
                    <X size={15} aria-hidden="true" />
                    <span>Cancel</span>
                  </button>
                </div>
              </div>
            </>
          )}

          <MapControls
            gpsStatus={gpsStatus}
            isCloudMode={syncStatus.mode === 'cloud'}
            isSyncing={syncStatus.state === 'syncing'}
            sightingCount={filteredSightings.length}
            isPickingLocation={isPickingLocation}
            onLocateMe={() => handleLocateMe(false)}
            onRefreshSync={() => void syncFromCloud(apiUrl)}
            onZoomIn={() => zoomControlsRef.current.zoomIn()}
            onZoomOut={() => zoomControlsRef.current.zoomOut()}
            onStartReport={() => handleStartReport('sighting')}
            onOpenMobileList={() => setMobileListOpen(true)}
          />
        </section>
      </main>

      {mobileListOpen && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Sightings list"
        >
          <div className="sheet-panel" style={{ height: '78dvh' }}>
            <div className="sheet-header">
              <h2 className="sheet-title">Neighborhood Sightings</h2>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setMobileListOpen(false)}
                aria-label="Close sightings list"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <SightingsList
              sightings={filteredSightings}
              selectedId={selectedId}
              userPos={userPos}
              sortMode={sortMode}
              hasDemoSightings={hasDemoSightings}
              onSortChange={setSortMode}
              onSelectSighting={handleSelectFromList}
              onStartReport={() => handleStartReport('sighting')}
              onLoadDemo={handleLoadDemo}
              onClearDemo={handleClearDemo}
            />
          </div>
        </div>
      )}

      {reportCoords && (
        <ReportSheet
          lat={reportCoords.lat}
          lng={reportCoords.lng}
          initialIncidentType={reportMode}
          pinRequired={syncStatus.pinRequired}
          isSubmitting={isSubmitting}
          submitError={submitError}
          onCancel={() => {
            setReportCoords(null);
            setSubmitError(null);
          }}
          onSubmit={handleSubmitReport}
        />
      )}

      {selectedSighting && (
        <SightingDetail
          sighting={selectedSighting}
          userPos={userPos}
          isOwn={ownIds.has(selectedSighting.id)}
          hasConfirmed={confirmedIds.has(selectedSighting.id)}
          hasFlagged={flaggedIds.has(selectedSighting.id)}
          isCloudMode={syncStatus.mode === 'cloud'}
          adminPinEnabled={syncStatus.adminPinEnabled}
          isBusy={isDetailBusy}
          onClose={() => setSelectedId(null)}
          onCenterMap={(s) => {
            setFlyToTarget({ lat: s.lat, lng: s.lng, zoom: 17, nonce: Date.now() });
            setSelectedId(null);
          }}
          onConfirm={(id) => void handleConfirmSighting(id)}
          onFlag={(id) => void handleFlagSighting(id)}
          onDeleteLocal={handleDeleteLocalSighting}
          onShare={(s) => void handleShareSighting(s)}
          onOpenFwc={() => {
            setSelectedId(null);
            setActiveModal('fwc');
          }}
          onVerify={handleVerifySighting}
        />
      )}

      {activeModal === 'hub' && (
        <FeatureHubModal
          counts={hubCounts}
          showHeatmap={showHeatmap}
          onClose={() => setActiveModal(null)}
          onStartReport={(mode) => handleStartReport(mode)}
          onOpenModal={(modal) => setActiveModal(modal)}
          onResetToMap={() => {
            setCategoryFilter('all');
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'sync' && (
        <SyncSetupModal syncStatus={syncStatus} onClose={() => setActiveModal(null)} />
      )}

      {activeModal === 'safety' && (
        <SafetyTipsModal
          sightings={sightings}
          onClose={() => setActiveModal(null)}
          onSelectSighting={handleSelectFromList}
          onStartAttackReport={() => handleStartReport('attack')}
          onOpenFwc={() => setActiveModal('fwc')}
        />
      )}

      {activeModal === 'education' && <EducationModal onClose={() => setActiveModal(null)} />}

      {activeModal === 'fwc' && (
        <FwcControlModal
          cloudContacts={syncStatus.contacts}
          latestSighting={sightings[0] ?? null}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'dens' && (
        <DensTerritoriesModal
          sightings={sightings}
          showTerritories={showTerritories}
          onToggleTerritories={() => setShowTerritories((v) => !v)}
          onSelectDen={(id) => {
            setCategoryFilter('all');
            handleSelectFromList(id);
          }}
          onReportDen={() => handleStartReport('den')}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'heatmap' && (
        <HeatMapModal
          sightings={timeFilteredSightings}
          showHeatmap={showHeatmap}
          onToggleHeatmap={() => setShowHeatmap((v) => !v)}
          onViewOnMap={() => {
            setShowHeatmap(true);
            setActiveModal(null);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'registry' && (
        <VerifiedRegistryModal
          sightings={sightings}
          onSelectSighting={handleSelectFromList}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'alerts' && (
        <AlertsModal
          sightings={sightings}
          watchZone={watchZone}
          userPos={userPos}
          mapCenter={{ lat: mapCenterRef.current.lat, lng: mapCenterRef.current.lng }}
          syncStatus={syncStatus}
          onSaveWatchZone={handleSaveWatchZone}
          onClearWatchZone={handleClearWatchZone}
          onMarkWatchRead={handleMarkWatchRead}
          onSelectSighting={handleSelectFromList}
          onSubscribeEmail={handleSubscribeEmail}
          onUnsubscribeEmail={handleUnsubscribeEmail}
          onClose={() => setActiveModal(null)}
        />
      )}

      {toastMsg && (
        <div className="toast-banner" role="status" aria-live="polite">
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}

export default App;
