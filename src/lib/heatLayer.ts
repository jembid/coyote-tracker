import L from 'leaflet';

export interface HeatPoint {
  lat: number;
  lng: number;
  weight: number;
}

// 256-entry RGBA lookup table: transparent -> teal/yellow -> amber -> crimson
function buildColorLut(): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 4);
  const stops: Array<{ pos: number; r: number; g: number; b: number; a: number }> = [
    { pos: 0.0, r: 15, g: 118, b: 110, a: 0 },
    { pos: 0.25, r: 15, g: 118, b: 110, a: 95 },
    { pos: 0.5, r: 234, g: 179, b: 8, a: 155 },
    { pos: 0.75, r: 217, g: 119, b: 6, a: 195 },
    { pos: 1.0, r: 200, g: 30, b: 30, a: 225 },
  ];

  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let s0 = stops[0];
    let s1 = stops[stops.length - 1];
    for (let k = 0; k < stops.length - 1; k++) {
      if (t >= stops[k].pos && t <= stops[k + 1].pos) {
        s0 = stops[k];
        s1 = stops[k + 1];
        break;
      }
    }
    const span = s1.pos - s0.pos || 1;
    const f = Math.max(0, Math.min(1, (t - s0.pos) / span));
    const idx = i * 4;
    lut[idx] = Math.round(s0.r + (s1.r - s0.r) * f);
    lut[idx + 1] = Math.round(s0.g + (s1.g - s0.g) * f);
    lut[idx + 2] = Math.round(s0.b + (s1.b - s0.b) * f);
    lut[idx + 3] = Math.round(s0.a + (s1.a - s0.a) * f);
  }
  return lut;
}

const COLOR_LUT = buildColorLut();

export function createCanvasHeatLayer(points: HeatPoint[]): L.Layer | null {
  if (typeof L.Layer !== 'function') {
    return null;
  }

  class CanvasHeatLayer extends L.Layer {
    private canvas: HTMLCanvasElement | null = null;
    private heatPoints: HeatPoint[];

    constructor(initialPoints: HeatPoint[]) {
      super();
      this.heatPoints = initialPoints;
    }

    onAdd(map: L.Map): this {
      const canvas = L.DomUtil.create('canvas', 'ct-heat-canvas') as HTMLCanvasElement;
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.pointerEvents = 'none';
      this.canvas = canvas;

      const pane = map.getPanes().overlayPane;
      pane.appendChild(canvas);

      map.on('moveend zoomend resize', this.redraw, this);
      this.redraw();
      return this;
    }

    onRemove(map: L.Map): this {
      map.off('moveend zoomend resize', this.redraw, this);
      if (this.canvas && this.canvas.parentNode) {
        this.canvas.parentNode.removeChild(this.canvas);
      }
      this.canvas = null;
      return this;
    }

    private redraw = (): void => {
      const map = this._map;
      const canvas = this.canvas;
      if (!map || !canvas) return;

      const size = map.getSize();
      if (size.x <= 0 || size.y <= 0) return;

      const topLeft = map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(canvas, topLeft);

      canvas.width = size.x;
      canvas.height = size.y;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, size.x, size.y);
      if (this.heatPoints.length === 0) return;

      const zoom = map.getZoom();
      const radius = Math.max(22, Math.min(54, Math.round(18 + zoom * 1.8)));

      for (const pt of this.heatPoints) {
        const containerPt = map.latLngToContainerPoint([pt.lat, pt.lng]);
        if (
          containerPt.x < -radius ||
          containerPt.y < -radius ||
          containerPt.x > size.x + radius ||
          containerPt.y > size.y + radius
        ) {
          continue;
        }
        const alpha = Math.max(0.18, Math.min(0.85, pt.weight));
        const grad = ctx.createRadialGradient(
          containerPt.x,
          containerPt.y,
          0,
          containerPt.x,
          containerPt.y,
          radius
        );
        grad.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(containerPt.x, containerPt.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      const img = ctx.getImageData(0, 0, size.x, size.y);
      const data = img.data;
      for (let i = 0; i < data.length; i += 4) {
        const alphaVal = data[i + 3];
        if (alphaVal === 0) continue;
        const lutOffset = alphaVal * 4;
        data[i] = COLOR_LUT[lutOffset];
        data[i + 1] = COLOR_LUT[lutOffset + 1];
        data[i + 2] = COLOR_LUT[lutOffset + 2];
        data[i + 3] = COLOR_LUT[lutOffset + 3];
      }
      ctx.putImageData(img, 0, 0);
    };
  }

  return new CanvasHeatLayer(points);
}
