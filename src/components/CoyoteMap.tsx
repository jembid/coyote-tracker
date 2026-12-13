import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CAUTION_RADIUS_METERS,
  DEFAULT_CENTER,
  DEFAULT_ZOOM_NEIGHBORHOOD,
  DEFAULT_ZOOM_OVERVIEW,
} from '../config';
import { getFreshnessTier } from '../lib/geo';
import {
  DIRECTION_OPTIONS,
  type LatLngPoint,
  type MapLayerMode,
  type Sighting,
} from '../types/sighting';

interface CoyoteMapProps {
  sightings: Sighting[];
  selectedId: string | null;
  userPos: LatLngPoint | null;
  mapLayer: MapLayerMode;
  showCautionZones: boolean;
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
    safeAngle !== null
      ? `<span class="ct-dir-arrow" style="transform: translateX(-50%) rotate(${safeAngle}deg)"></span>`
      : '';

  return L.divIcon({
    className: 'ct-marker-wrap',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div class="ct-pin tier-${tier}${isSelected ? ' selected' : ''}">${arrowHtml}<span>${countText}</span></div>`,
  });
}

export function CoyoteMap({
  sightings,
  selectedId,
  userPos,
  mapLayer,
  showCautionZones,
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

  // Render sighting markers & 250m pet caution zones
  useEffect(() => {
    const layer = sightingsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const s of sightings) {
      const tier = getFreshnessTier(s.spottedAt);

      if (showCautionZones && tier === 'active') {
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

      const marker = L.marker([s.lat, s.lng], {
        icon: createSightingIcon(s, s.id === selectedId),
        keyboard: true,
        title: `${s.count} coyote${s.count > 1 ? 's' : ''} (${tier})`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectRef.current(s.id);
      });
      marker.addTo(layer);
    }
  }, [sightings, selectedId, showCautionZones]);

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
