# SignalK Stowage Companion

Capture and identify items with your phone, then file them into
[signalk-stowage-mgmt](https://github.com/BoatHacks/signalk-stowage-mgmt):
scan a barcode or take a photo, review the pre-filled name, category,
description and manual, confirm, and the item is created.

See [SPEC.md](SPEC.md) for what this does and why, and
[ARCHITECTURE.md](ARCHITECTURE.md) for how it's built.

## Status

Version 0.1.0, not yet published to npm. The capture, identify, review and
create flow works end to end. Photo-based reverse image search is out of
scope for now (SPEC.md §11): SerpApi's Google Lens API needs a publicly
hosted image URL.

## How it works

1. **Capture.** Scan an item's barcode, or take a photo of an item without
   one. Both use the phone's camera through a file input
   (`capture="environment"`). Barcodes are decoded in the browser with a
   vendored `barcode-detector` ponyfill (ZXing-C++ compiled to
   WebAssembly), so scanning works on Safari/iOS and needs no CDN. The
   `.wasm` file is served by this plugin at
   `/plugins/signalk-stowage-companion/wasm/zxing_reader.wasm`.
2. **Identify.** A barcode is looked up through UPCItemDB, which fills in
   name, description and a suggested category. For items whose category
   looks electric or electronic, a manual PDF is searched for through
   SerpApi.
3. **Review.** The draft screen lets you edit the name and description,
   pick an existing category or confirm a new one, add a photo, and choose
   a location. The location list is ordered as the location tree. Scanning
   a signalk-stowage-mgmt location QR label fills in the location, and
   opening the webapp with `?location=<id>` presets it.
4. **Create.** The item is created with `POST /items` on signalk-stowage-mgmt.
   New categories, the thumbnail and the manual PDF follow as separate
   steps. If one of them fails, the item stays created and that step is
   reported on its own.

## Requires

- Signal K server.
- [signalk-stowage-mgmt](https://github.com/BoatHacks/signalk-stowage-mgmt)
  installed and enabled on the same server. This plugin has no data model of
  its own. The webapp calls signalk-stowage-mgmt's REST API same-origin from
  the browser, using these endpoints:

  | Method & path | Used for |
  |---|---|
  | `GET /locations` | Location picker |
  | `GET /categories` | Matching and picking categories |
  | `POST /categories` | Creating a new category after you confirm it |
  | `POST /items` | Creating the item |
  | `POST /items/:id/categories` | Attaching new categories to the item |
  | `PATCH /items/:id/thumbnail` | Setting the item photo |
  | `POST /items/:id/attachments` | Uploading the manual PDF |

  `POST /items`, `PATCH /items/:id/thumbnail` and
  `POST /items/:id/attachments` are documented as a stable API in
  signalk-stowage-mgmt.

### Signal K security

With security enabled you have to be logged in, since the webapp calls
signalk-stowage-mgmt with your browser session; the webapp shows a note when
it detects this. signalk-stowage-mgmt 1.4.1 or later on Signal K server
2.31.0 or later accepts these calls from a Read/Write user; older versions
require an admin login. On Signal K server 2.31.0 or later this plugin's
own routes need Read Only for `GET /status` and the `.wasm` file, and
Read/Write for `POST /status/refresh` and the `/identify/*` routes; on older
servers they need an admin login. The levels are defined in
`plugin/routeAccess.js`.

On startup the plugin checks that signalk-stowage-mgmt is reachable at
`127.0.0.1` on the server's own port, over http or https per its SSL
setting (`/plugins/signalk-stowage-mgmt`). A 401 or 403 there counts
as reachable. If the check fails, the webapp shows the URL it tried and a
Retry button (`POST /status/refresh`).

## Installation

Until it is on npm, install it from GitHub in the server's data directory,
then restart the server:

```
cd ~/.signalk
npm install BoatHacks/signalk-stowage-companion
```

Enable it under Admin UI → Server → Plugin Config ("Stowage Companion"). The
webapp is at `http://{skserver}:3000/signalk-stowage-companion/`.

## Configuration

| Option | Purpose |
|---|---|
| UPCItemDB API key | Barcode lookup. Free tier: 100 lookups/day ([upcitemdb.com](https://www.upcitemdb.com)). |
| SerpApi API key | Manual-PDF search. Free tier: 250 searches/month ([serpapi.com](https://serpapi.com)). Without a key, manual search is skipped and item creation still works. |
| signalk-stowage-mgmt base URL override | Absolute URL for the startup reachability check, for setups where the derived URL doesn't work (e.g. behind a reverse proxy). The webapp ignores it. |

Found manuals are downloaded through `GET /identify/manual/fetch` (http and
https URLs only, 50 MB limit), so the browser can upload them to
signalk-stowage-mgmt without a cross-origin fetch.

## Development

```
npm install
npm test
```

Runs `node --test` against `test/backend` (real HTTP requests against the
mounted plugin, external lookups mocked) and `test/frontend` (pure
data-layer logic, no DOM).
