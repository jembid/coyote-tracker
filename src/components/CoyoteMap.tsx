import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ATTACK_CAUTION_RADIUS_METERS,
  CAUTION_RADIUS_METERS,
  DEFAULT_CENTER,
  DEFAULT_ZOOM_NEIGHBORHOOD,
  DEFAULT_ZOOM_OVERVIEW,
  DEN_TERRITORY_RADIUS_METERS,
} from '../config';
import { computeTerritoryClusters, getFreshnessTier } from '../lib/geo';
import { createCanvasHeatLayer } from '../lib/heatLayer';
import {
  DIRECTION_OPTIONS,
  type LatLngPoint,
  type MapLayerMode,
  type Sighting,
  type WatchZone,
} from '../types/sighting';

interface CoyoteMapProps {
  sightings: Sighting[];
  selectedId: string | null;
  userPos: LatLngPoint | null;
  mapLayer: MapLayerMode;
  showCautionZones: boolean;
  showHeatmap: boolean;
  showTerritories: boolean;
  watchZone: WatchZone | null;
  allSightingsForLayers?: Sighting[];
  isPickingLocation: boolean;
  initialCenter: [number, number] | null;
  initialZoom: number | null;
  flyToTarget: { lat: number; lng: number; zoom?: number; nonce: number } | null;
  onSelectSighting: (id: string) => void;
  onMapClickInIdle: (lat: number, lng: number) => void;
  onCenterChange: (lat: number, lng: number, zoom: number) => void;
  onZoomControlsReady: (controls: { zoomIn: () => void; zoomOut: () => void }) => void;
}

const DIRECTION_ANGLE = Object.fromEntries(
  DIRECTION_OPTIONS.map((d) => [d.value, d.angle])
) as Record<string, number | null>;

function createSightingIcon(sighting: Sighting, isSelected: boolean): L.DivIcon {
  const rawTier = getFreshnessTier(sighting.spottedAt);
  const tier =
    rawTier === 'active' || rawTier === 'recent' || rawTier === 'week' || rawTier === 'older'
      ? rawTier
      : 'older';
  const safeCount = Math.max(1, Math.min(20, Math.round(Number(sighting.count)) || 1));
  const countText = safeCount >= 5 ? '5+' : String(safeCount);
  const rawAngle = DIRECTION_ANGLE[sighting.direction];
  const safeAngle =
    typeof rawAngle === 'number' && Number.isFinite(rawAngle) ? Math.round(rawAngle) : null;
  const arrowHtml =
    safeAngle !== null && sighting.incidentType === 'sighting'
      ? `<span class="ct-dir-arrow" style="transform: translateX(-50%) rotate(${safeAngle}deg)"></span>`
      : '';
  const verifiedBadge =
    sighting.verificationStatus === 'verified'
      ? '<span class="ct-verified-badge" aria-hidden="true">✓</span>'
      : '';

  if (sighting.incidentType === 'attack') {
    return L.divIcon({
      className: 'ct-marker-wrap',
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      html: `<div class="ct-pin ct-pin-attack${isSelected ? ' selected' : ''}">${verifiedBadge}<span>!</span></div>`,
    });
  }

  if (sighting.incidentType === 'den') {
    return L.divIcon({
      className: 'ct-marker-wrap',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      html: `<div class="ct-pin ct-pin-den${isSelected ? ' selected' : ''}">${verifiedBadge}<span>D</span></div>`,
    });
  }

  return L.divIcon({
    className: 'ct-marker-wrap',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div class="ct-pin tier-${tier}${isSelected ? ' selected' : ''}">${arrowHtml}${verifiedBadge}<span>${countText}</span></div>`,
  });
}

export function CoyoteMap({
  sightings,
  selectedId,
  userPos,
  mapLayer,
  showCautionZones,
  showHeatmap,
  showTerritories,
  watchZone,
  allSightingsForLayers,
  isPickingLocation,
  initialCenter,
  initialZoom,
  flyToTarget,
  onSelectSighting,
  onMapClickInIdle,
  onCenterChange,
  onZoomControlsReady,
}: CoyoteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const streetLayerRef = useRef<L.TileLayer | null>(null);
  const satLayerRef = useRef<L.LayerGroup | null>(null);
  const sightingsLayerRef = useRef<L.LayerGroup | null>(null);
  const territoriesLayerRef = useRef<L.LayerGroup | null>(null);
  const watchZoneLayerRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<L.Layer | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const pickingRef = useRef(isPickingLocation);
  const onCenterRef = useRef(onCenterChange);
  const onSelectRef = useRef(onSelectSighting);
  const onIdleClickRef = useRef(onMapClickInIdle);

  pickingRef.current = isPickingLocation;
  onCenterRef.current = onCenterChange;
  onSelectRef.current = onSelectSighting;
  onIdleClickRef.current = onMapClickInIdle;

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const startCenter = initialCenter ?? DEFAULT_CENTER;
    const startZoom =
      initialZoom ?? (initialCenter ? DEFAULT_ZOOM_NEIGHBORHOOD : DEFAULT_ZOOM_OVERVIEW);

    const map = L.map(el, {
      center: startCenter,
      zoom: startZoom,
      zoomControl: false,
      attributionControl: false,
    });

    const streetLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      {
        maxNativeZoom: 18,
        maxZoom: 20,
        attribution:
          'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community',
      }
    );

    const satImagery = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxNativeZoom: 18,
        maxZoom: 20,
        attribution: 'Tiles &copy; Esri',
      }
    );

    const satLabels = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      {
        maxNativeZoom: 18,
        maxZoom: 20,
      }
    );

    const satLayer = L.layerGroup([satImagery, satLabels]);

    streetLayer.addTo(map);

    const territoriesLayer = L.layerGroup().addTo(map);
    const watchZoneLayer = L.layerGroup().addTo(map);
    const sightingsLayer = L.layerGroup().addTo(map);
    const userLayer = L.layerGroup().addTo(map);

    map.on('moveend', () => {
      const c = map.getCenter();
      onCenterRef.current(c.lat, c.lng, map.getZoom());
    });

    map.on('click', (evt: L.LeafletMouseEvent) => {
      if (!pickingRef.current) {
        onIdleClickRef.current(evt.latlng.lat, evt.latlng.lng);
      }
    });

    mapRef.current = map;
    streetLayerRef.current = streetLayer;
    satLayerRef.current = satLayer;
    territoriesLayerRef.current = territoriesLayer;
    watchZoneLayerRef.current = watchZoneLayer;
    sightingsLayerRef.current = sightingsLayer;
    userLayerRef.current = userLayer;

    onZoomControlsReady({
      zoomIn: () => map.zoomIn(),
      zoomOut: () => map.zoomOut(),
    });

    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      if (heatLayerRef.current && map.hasLayer(heatLayerRef.current)) {
        map.removeLayer(heatLayerRef.current);
      }
      heatLayerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch between Street & Satellite layers
  useEffect(() => {
    const map = mapRef.current;
    const street = streetLayerRef.current;
    const sat = satLayerRef.current;
    if (!map || !street || !sat) return;

    if (mapLayer === 'satellite') {
      if (map.hasLayer(street)) map.removeLayer(street);
      if (!map.hasLayer(sat)) sat.addTo(map);
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (!map.hasLayer(street)) street.addTo(map);
    }
  }, [mapLayer]);

  // Fly to requested target (GPS locate, selected sighting, etc.)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.flyTo([flyToTarget.lat, flyToTarget.lng], flyToTarget.zoom ?? Math.max(map.getZoom(), 15), {
      duration: 0.65,
    });
  }, [flyToTarget]);

  // Render activity heatmap layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (heatLayerRef.current) {
      if (map.hasLayer(heatLayerRef.current)) {
        map.removeLayer(heatLayerRef.current);
      }
      heatLayerRef.current = null;
    }

    if (!showHeatmap) return;

    const source = allSightingsForLayers ?? sightings;
    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const points = source.map((s) => {
      const ageDays = Math.max(0, (nowMs - Date.parse(s.spottedAt)) / dayMs);
      const recencyWeight = ageDays <= 1 ? 0.55 : ageDays <= 7 ? 0.4 : 0.25;
      const typeBoost = s.incidentType === 'attack' ? 0.35 : s.incidentType === 'den' ? 0.25 : 0;
      const countBoost = Math.min(0.2, (s.count - 1) * 0.05);
      return {
        lat: s.lat,
        lng: s.lng,
        weight: Math.min(0.95, recencyWeight + typeBoost + countBoost),
      };
    });

    const layer = createCanvasHeatLayer(points);
    if (layer) {
      layer.addTo(map);
      heatLayerRef.current = layer;
    }
  }, [showHeatmap, sightings, allSightingsForLayers]);

  // Render territory cluster polygons
  useEffect(() => {
    const layer = territoriesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showTerritories || typeof L.polygon !== 'function') return;

    const source = allSightingsForLayers ?? sightings;
    const clusters = computeTerritoryClusters(source);
    for (const c of clusters) {
      L.polygon(c.polygon, {
        color: '#b45309',
        weight: 2,
        dashArray: '6 4',
        fillColor: '#eab308',
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(layer);
    }
  }, [showTerritories, sightings, allSightingsForLayers]);

  // Render personal watch zone ring
  useEffect(() => {
    const layer = watchZoneLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!watchZone || !watchZone.enabled) return;

    L.circle([watchZone.lat, watchZone.lng], {
      radius: watchZone.radiusMeters,
      color: '#1d4ed8',
      weight: 2,
      dashArray: '8 5',
      fillColor: '#1d4ed8',
      fillOpacity: 0.06,
      interactive: false,
    }).addTo(layer);
  }, [watchZone]);

  // Render sighting markers & caution zones
  useEffect(() => {
    const layer = sightingsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const nowMs = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    for (const s of sightings) {
      const tier = getFreshnessTier(s.spottedAt, nowMs);
      const ageMs = Math.max(0, nowMs - (Date.parse(s.spottedAt) || 0));

      if (showCautionZones) {
        if (s.incidentType === 'attack' && ageMs <= sevenDaysMs) {
          L.circle([s.lat, s.lng], {
            radius: ATTACK_CAUTION_RADIUS_METERS,
            color: '#991b1b',
            weight: 2,
            dashArray: '6 4',
            fillColor: '#c81e1e',
            fillOpacity: 0.16,
            interactive: false,
          }).addTo(layer);
        } else if (s.incidentType === 'den') {
          L.circle([s.lat, s.lng], {
            radius: DEN_TERRITORY_RADIUS_METERS,
            color: '#b45309',
            weight: 1.5,
            dashArray: '5 5',
            fillColor: '#eab308',
            fillOpacity: 0.12,
            interactive: false,
          }).addTo(layer);
        } else if (tier === 'active') {
          L.circle([s.lat, s.lng], {
            radius: CAUTION_RADIUS_METERS,
            color: '#c81e1e',
            weight: 1.5,
            dashArray: '5 5',
            fillColor: '#c81e1e',
            fillOpacity: 0.11,
            interactive: false,
          }).addTo(layer);
        }
      } else if (showTerritories && s.incidentType === 'den') {
        L.circle([s.lat, s.lng], {
          radius: DEN_TERRITORY_RADIUS_METERS,
          color: '#b45309',
          weight: 1.5,
          dashArray: '5 5',
          fillColor: '#eab308',
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(layer);
      }

      const marker = L.marker([s.lat, s.lng], {
        icon: createSightingIcon(s, s.id === selectedId),
        keyboard: true,
        title: `${s.incidentType}: ${s.count} coyote${s.count > 1 ? 's' : ''} (${tier})`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectRef.current(s.id);
      });
      marker.addTo(layer);
    }
  }, [sightings, selectedId, showCautionZones, showTerritories]);

  // Render user GPS location & accuracy ring
  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!userPos) return;

    if (userPos.accuracyMeters && userPos.accuracyMeters > 0) {
      L.circle([userPos.lat, userPos.lng], {
        radius: Math.min(userPos.accuracyMeters, 400),
        color: '#1d4ed8',
        weight: 1,
        fillColor: '#1d4ed8',
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(layer);
    }

    const userIcon = L.divIcon({
      className: 'ct-marker-wrap',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
      html: '<div class="ct-user-dot" aria-label="Your GPS location"></div>',
    });

    L.marker([userPos.lat, userPos.lng], {
      icon: userIcon,
      interactive: false,
      zIndexOffset: 500,
    }).addTo(layer);
  }, [userPos]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%' }}
      aria-label="Interactive neighborhood coyote sightings map"
    />
  );
}
