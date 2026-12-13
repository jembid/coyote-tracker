# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + TypeScript + Vite + Leaflet (OpenStreetMap) installable PWA, hosted on GitHub Pages (free HTTPS) with Google Sheets Apps Script shared backend (user selected recommended option).

## Users

Neighborhood residents, dog walkers, and pet owners checking their phones or tablets outdoors (often one-handed during a walk) or right before letting pets out into a yard.

## Product Purpose

Provide a free, live neighborhood coyote awareness map so residents can locate themselves via phone/tablet GPS, mark coyote sightings (location, count, time, behavior, travel direction, and notes), and check active caution zones so neighbors can protect their pets and avoid those areas.

## Positioning

A $0-forever, zero-login neighborhood wildlife alert map with instant one-handed GPS pinning, freshness-tiered 250 m pet-caution zones, and effortless Google Sheets moderation.

## Operating Context

- Used outdoors in bright daylight and at dusk/dawn on iOS Safari, Android Chrome, and tablets, often one-handed while holding a leash.
- Requires HTTPS for browser Geolocation API (`navigator.geolocation`) and PWA installability.
- Intermittent cellular signal during walks: caches the latest sightings locally for offline reading and falls back cleanly.
- Hosted free on GitHub Pages (`jembid.github.io/coyote-tracker`) with a $0 Google Sheets Apps Script Web App as the shared community database.

## Capabilities and Constraints

- **$0 cost forever:** Free GitHub Pages static HTTPS hosting, free OpenStreetMap/Carto/Esri tiles (no API key or billing), free Google Sheets + Apps Script database (no credit card, no project pausing).
- **GPS locate button:** One-tap geolocation centers the map on the user's phone/tablet with accuracy ring and distance calculations to nearby sightings.
- **Map sighting reporting:** Tap "Report Sighting" (or tap the map) to place a precision crosshair pin, set count (`1` to `5+`), time spotted, behavior (`Passing through`, `Lingering / Watching`, `Approached pet/person`, `Den / Pups nearby`), travel direction, landmark, and notes.
- **Freshness tiers & caution zones:** `<6h` Active (250 m pet caution ring), `6–24h` Recent, `7d` Past week, `30d` Archive, with quick filter chips.
- **Access & moderation:** Open map viewing; optional neighborhood PIN in the Google Sheet's `Settings` tab to guard posting; confirm ("Still nearby +1") and community flag controls; works immediately in local-first mode and syncs live once connected via Apps Script URL or `?api=` share link.
- **Touch targets:** Minimum 44x44 px controls for outdoor one-handed use.

## Product Principles

1. **Daylight legibility first:** High-contrast civic/field clarity readable in direct sun and dusk without visual noise.
2. **15-second one-handed reporting:** Locate, adjust pin, tap count and behavior, submit—done while holding a dog leash.
3. **Calm, factual wildlife awareness:** Show exact recency, count, and caution radius clearly without alarmist clutter.
4. **Zero-cost, zero-maintenance durability:** Static files plus a Google Sheet any neighbor owner can inspect or moderate without servers or bills.
