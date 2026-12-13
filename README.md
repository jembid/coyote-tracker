# CoyoteTracker

Free, mobile- and tablet-first neighborhood coyote sighting map PWA to help neighbors protect pets and stay aware of active coyote areas — at **$0 hosting, $0 map tiles, and $0 database cost**.

## Live App & Resources

- **Live Web App (GitHub Pages HTTPS):** `https://jembid.github.io/coyote-tracker/`
- **Community Google Sheet:** [CoyoteTracker Neighborhood Sightings](https://docs.google.com/spreadsheets/d/1Fl5f96mYc9ODW3x9NXVbL6k3JBAAruDe7y-9A7BBsuA/edit)
- **Apps Script Backend Code:** [`backend/Code.gs`](backend/Code.gs)

## Key Features

- **GPS Locate Button:** Centers the map on your phone or tablet GPS coordinates with accuracy ring and distance to the nearest active sighting.
- **15-Second Sighting Reporting:** Tap **Report Sighting** (or tap anywhere on the map), align the crosshair pin, choose coyote count (`1` to `5+`), time spotted, behavior (`Passing through`, `Lingering / Watching`, `Approached pet/person`, `Den / Pups nearby`), travel direction, and safety notes.
- **Freshness Tiers & 250 m Caution Zones:** Color-coded markers (`Active <6h`, `Recent <24h`, `Past 7d`, `Earlier`) with dashed 250 m pet caution rings around active alerts.
- **Street & Satellite Maps:** Free OpenStreetMap / CARTO Voyager and Esri World Imagery tiles (no API key or billing required).
- **Installable PWA:** Add to Home Screen on iPhone Safari or Android Chrome for quick one-tap access during walks.
- **Optional Neighborhood PIN:** Set `POST_PIN` in the Google Sheet's `Settings` tab to require a PIN before neighbors can post new sightings.

## 60-Second Free Backend Connection (Google Sheets + Apps Script)

The app works immediately in Local Mode on your device. To share live sightings across all neighbors for free:

1. Open your [CoyoteTracker Neighborhood Sightings Google Sheet](https://docs.google.com/spreadsheets/d/1Fl5f96mYc9ODW3x9NXVbL6k3JBAAruDe7y-9A7BBsuA/edit).
2. Click **Extensions → Apps Script**, replace the editor code with [`backend/Code.gs`](backend/Code.gs), and click **Save**.
3. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Authorize when prompted and copy the Web App URL (ends in `/exec`).
5. Open **CoyoteTracker → Local Mode / Sync → Test & Connect** and paste the URL. Use **Copy Neighbor Share Link** to send a one-tap link (`?api=...`) that auto-connects every neighbor's phone!
   - *(Optional)* Paste your `/exec` URL into `DEFAULT_API_URL` in `src/config.ts` and push to `main` so even the bare `https://jembid.github.io/coyote-tracker/` URL connects automatically for everyone.

## Local Development

```bash
npm install
npm test
npm run dev
```
