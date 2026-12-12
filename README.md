# Schmilly's personal website

PLEASE SEND ANY ISSUES, OR CONTACT QUERIES to: schmilly@proton.me

My personal web page, couple different projects under this. 

See below for explanations of Each of them

## Struggle Map

[Struggle Map](https://schmilly.github.io/StruggleMap/) maps strikes, lockouts, rallies, ballots and other union actions across Australia, from 2025 onwards. Mostly sourced from the [Disputes Report](https://disputesreport.substack.com/), union news and FWC ballots.

- **Map** (`index.html`): every dispute on a flat map or a 3D globe, with a themed or satellite base map. Filters (union, state, industry, type, tags, dates) are kept in the URL, and each dispute has its own link.
- **Disputes**: each dispute shows a timeline of its entries, the date and time of rallies and protests, and links that open each location in your maps app. Selecting one shows all of its locations, with earlier ones greyed out.
- **Stats** (`stats.html`): breakdowns by union, state, industry, type and workers, as bars or pie charts. Clicking a bar opens that view on the map.
- **Road map** (`roadmap.html`): what's done and what's planned.

### Data

Entries live in `StruggleMap/js/data.js`, and places in `StruggleMap/js/locations.js`; new locations are added there and referenced from data.js rather than written as raw coordinates. A rally or protest can give its time on the location:

```js
{ city: "Northcote", state: "VIC", lat: MELB["Book Grocer Northcote"][0], lng: MELB["Book Grocer Northcote"][1],
  name: "The Book Grocer Northcote, 263 High St", event: "Rally", date: "2026-12-05", time: "14:00" }
```

### Scripts and checks

Run from the repo root (Node 18+, no installs needed):

- `node StruggleMap/scripts/validate.js`: checks data.js and locations.js (duplicate IDs, unknown fields or types, bad dates and times, missing locations). `--verbose` lists every warning.
- `node StruggleMap/scripts/check-site.js`: checks every script parses and every local link on the pages exists.
- `node StruggleMap/scripts/build-dispute-pages.js`: writes `StruggleMap/d/<actionId>/index.html` for every dispute, so links like `/d/twu-centurion-2026/` work and show the dispute's title in link previews. Old `/#<actionId>` links are redirected to these.
- `node StruggleMap/scripts/archive-sources.js`: saves source links to the Wayback Machine and records them as `archive:` on each source. Safe to re-run.
- Optional pre-commit hook: `cp StruggleMap/scripts/pre-commit .git/hooks/ && chmod +x .git/hooks/pre-commit`

GitHub rebuilds the dispute pages whenever data.js changes (`struggle-map-pages.yml`), and runs the first two checks on every push (`.github/workflows/struggle-map-checks.yml`). A weekly job archives new sources and commits them back (`struggle-map-archive.yml`), so `git pull` before committing after it runs.

## Australia Net 2PP Chart

Started out as a chart to show net 2PP in polls and their changes over times
Currently a work in progress with a lot of feature creep.

[Parliament Mode:](https://schmilly.github.io/2PP%20Net/Parliament%20Mode/Parliament.html)
Work in progress, currently shows seat by seat level Primary vote; Along with also allowing setting custom pref flows for polling data from 2022 and see resulting 2PP trends. Plans to implement ability to simulate flows and changes calculated from 2022 -> Poll in invidual seats as well to render flows and changes in Parliament map.

##### Known Bugs/Issues:
[comment]: <> (StartParlBug)
- [X] *Many* Spelling mistakes - thanks to @hindsight_apple on Twitter for pointing out the issues (https://twitter.com/hindsight_apple/status/1792376323551408563)
- [ ] Sometimes when calculating seat vote based certain polls can lead to negative values for other vote
      - Example Canberra Electorate with 25/08/2022 Roy Morgan Poll leas to a negative other count and breaks chart
- [ ] Can't Reset 2PP Chart Zoom
- [ ] Unchecking consolidation doesn't actually stop it from consolidating other vote
- [ ] If Other swing is too high causes program to freeze and crash

##### Planned features and further support:
- [X] Re-implement ability to view 2PP from multiple different terms (On Seperate page) 
  - [ ] Show just rolling averages or remove year with one click instead of two in both basic and advance mode.
  - [ ] Ability to filter out pollsters in Advance Mode - i.e. show only Roy Morgan or News Polls polls
- [ ] Add Parliamentary map and seats based calculation, with changes in primary vote reflected in Parliament
  - [X] Implementation of Seat level swings based on Poll
  - [X] Added Geographic and Seating based map
  - [X] Add abilitiy to calculate winner of Seat Based on Prefrences flows
      - [ ] Fix bugs with this
  - [X] Implementation of Parliament wide swings and rendering of such based on Poll
      - [X] Provide Seat Count of Parliament based on such swings.
      - [ ] Show Coaliton Results (i.e: As one Count) properly
- [X] Add abillity to Auto Pull Polling Data from Wikipedia on load or via script and convert to JS format as required.
      - [ ] Setup a server to auto pull and pload such data
- [ ] Improvements to calculation
      - [ ] Add abillity to use Senate instead of House Prefrence Flows

      
[comment]: <> (EndParlBug)


