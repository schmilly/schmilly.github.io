# Struggle Map

[Struggle Map](https://struggle-map.schmilly.xyz) maps strikes, lockouts, rallies, ballots and other union actions across
Australia, from 2025 onwards. Mostly sourced from the [Disputes Report](https://disputesreport.substack.com/), union news and
FWC protected action ballots. Background on the disputes, unions and campaigns lives on the
[Struggle Wiki](https://struggle-wiki.schmilly.xyz/index.php/Main_Page).

This folder is part of [schmilly.github.io](https://github.com/schmilly/schmilly.github.io) (as `StruggleMap/`) and is also
published on its own as [Struggle-Map](https://github.com/schmilly/Struggle-Map). Make changes in the main repo: each push
there updates this one. Contact: **schmilly@proton.me**

## Pages

- **Map** (`index.html`): every dispute on a flat map or a 3D globe, with a themed or satellite base map. Filters (union, state,
  industry, type, tags, dates) are kept in the URL, and each dispute has its own link.
- **Disputes**: each dispute shows a timeline of its entries, the date and time of rallies and protests, and links that open
  each location in your maps app. Selecting one shows all of its locations, with earlier ones greyed out.
- **Stats** (`stats.html`): breakdowns by union, state, industry, type and workers, as bars or pie charts. Clicking a bar opens that view on the map.
- **Calendar** (`calendar.html`), **About** (`about.html`) and the **Road map** (`roadmap.html`): what's done and what's planned.
- **Editor** (`editor/editor.html`): a form for writing new entries.

## Data

Entries live in `js/data.js`, and places in `js/locations.js`; new locations are added there and referenced from data.js
rather than written as raw coordinates. A rally or protest can give its time on the location:

```js
{ city: "Northcote", state: "VIC", lat: MELB["Book Grocer Northcote"][0], lng: MELB["Book Grocer Northcote"][1],
  name: "The Book Grocer Northcote, 263 High St", event: "Rally", date: "2026-12-05", time: "14:00" }
```

## Scripts and checks

Node 18+, no installs needed. Paths are from the root of schmilly.github.io (in this repo on its own, drop the `StruggleMap/`):

- `node StruggleMap/scripts/validate.js`: checks data.js and locations.js (duplicate IDs, unknown fields or types, bad dates and
  times, missing locations). `--verbose` lists every warning.
- `node StruggleMap/scripts/check-site.js`: checks every script parses and every local link on the pages exists.
- `node StruggleMap/scripts/build-dispute-pages.js`: writes `d/<actionId>/index.html` for every dispute, so links like
  `/d/twu-centurion-2026/` work and show the dispute's title in link previews. Old `/#<actionId>` links are redirected to these.
- `node StruggleMap/scripts/archive-sources.js`: saves source links to the Wayback Machine and records them as `archive:` on each source. Safe to re-run.

In schmilly.github.io, `sh Scripts/install-hooks.sh` installs a pre-commit hook that runs the first two checks and rebuilds
the dispute pages whenever these files change. GitHub rebuilds the dispute pages whenever data.js changes
(`struggle-map-pages.yml`), runs the first two checks on every push (`struggle-map-checks.yml`), and archives new sources
weekly, committing them back (`struggle-map-archive.yml`), so `git pull` before committing after it runs.
