---
name: CoyoteTracker
description: Daylight-first Swiss Alpine trail-blaze neighborhood coyote alert map.
colors:
  shell-bg: "#1a2e26"
  shell-elevated: "#243e33"
  shell-text: "#f7f5ef"
  ground: "#f7f5ef"
  surface: "#ffffff"
  hairline: "#dad4c5"
  ink: "#16211b"
  ink-muted: "#46574e"
  blaze: "#eab308"
  active-crimson: "#c81e1e"
  recent-amber: "#b45309"
  week-teal: "#0f766e"
  older-stone: "#475569"
  gps-blue: "#1d4ed8"
typography:
  title:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
rounded:
  sm: "6px"
  md: "10px"
  lg: "14px"
  pill: "9999px"
components:
  button-report:
    backgroundColor: "{colors.active-crimson}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  button-primary:
    backgroundColor: "{colors.shell-bg}"
    textColor: "{colors.shell-text}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
---

## Overview

CoyoteTracker applies a daylight-first trail-blaze wayfinding system to a mobile- and tablet-first web map. Designed for outdoor legibility while walking a pet, the interface pairs a deep alpine forest-slate command header (`#1a2e26`) with warm limestone surfaces (`#f7f5ef`), crisp white sheets (`#ffffff`), tabular numerals, and strictly semantic freshness hues.

## Colors

- **Shell & Ground:** `#1a2e26` alpine forest-slate top bar with `#f7f5ef` limestone sidebar/sheet headers and `#ffffff` interactive panels.
- **Trail-Blaze Accent (`#eab308`):** Active filter selection, focus rings, and brand pin border.
- **Freshness Tiers (strictly bound to map legend):**
  - Active (`<6h`): `#c81e1e` (with 250 m dashed caution circle)
  - Recent (`6–24h`): `#b45309`
  - Past 7d: `#0f766e`
  - Earlier: `#475569`
- **GPS Indicator:** `#1d4ed8` center dot and translucent accuracy ring.

## Typography

- **Family:** `Public Sans` with system sans fallbacks (`-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `Roboto`).
- **Tabular Numerals:** `font-variant-numeric: tabular-nums` on all distances (`0.3 mi`), sighting counts, timestamps, and coordinates.

## Layout

- **Mobile (`< 900px`):** Full-viewport map under the two-row Trailhead Advisory top bar, right-edge `48×48 px` GPS Locate FAB in the thumb zone, and a bottom action dock (`Sightings (N)` drawer trigger + `Report Sighting` CTA).
- **Tablet & Desktop (`>= 900px`):** Persistent `360px` limestone-bordered sightings sidebar on the left beside the interactive map.

## Elevation & Depth

- Flat hairline separation (`1px solid #dad4c5`) inside panels and lists.
- Offset soft shadows (`0 4px 14px rgba(17, 29, 24, 0.18)`) reserved exclusively for floating map controls, bottom sheets, and modals.

## Shapes

- `6px` for compact chips, inputs, and count badges; `10px` for floating buttons and action bars; `14px` for modal/bottom-sheet headers; circular pins for sightings and user GPS.

## Components

- **Signature Move:** The **Trailhead Advisory Strip** (`TopBar.tsx`) summarizing active `<6h` alerts and nearest GPS distance alongside `6h / 24h / 7d / 30d` window chips, `250m Zones` toggle, and `Street / Satellite` layer switch.
- **Crosshair Pin-Drop Reticle:** Precision center reticle over the map (`App.tsx`) so users can pan one-handed or snap to GPS before opening `ReportSheet.tsx`.

## Do's and Don'ts

- **Do** keep all interactive touch targets at least `44×44 px` and preserve high daylight contrast (`>= 4.5:1`).
- **Don't** introduce nested cards, decorative borders, gradient text, or unlabelled color codes outside the freshness legend.
