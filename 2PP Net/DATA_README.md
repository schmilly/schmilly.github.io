# 2PP Net – updating the data

Everything the pages need is pulled by `wikipull.py` (needs `pip install requests beautifulsoup4`).
Run it from this folder:

| Command | What it does |
|---|---|
| `python3 wikipull.py update` | Latest polls + current MPs (Wikipedia). Run this whenever you want fresh numbers. |
| `python3 wikipull.py update --all` | Also rebuilds the archived 2022–25 polls and the 2025 seat-by-seat results (AEC). |
| `python3 wikipull.py polls 2025` / `members 2025` / `seats 2025` | One piece at a time (`--json` prints instead of writing). |
| `python3 wikipull.py maps` | Rebuilds the `.svg.js` copies of the maps. Run it after editing an `.svg`. |
| `python3 wikipull.py table "<any Wikipedia page>" --list` | Lists every table on a page. |
| `python3 wikipull.py table "<page>" --index 2 --csv out.csv` | Dumps one table (rowspans/colspans expanded, footnotes stripped). |

Files it writes:

- `2022.js`, `2025.js` – net 2PP points for the "Compare polling across the years" chart.
- `Fed Parliament Mode/Polls_<term>.js` – every national poll for a term (+ events like leadership changes and by-elections, shown as markers on the chart).
- `Fed Parliament Mode/Members_2025.js` – sitting MP and party for each seat (map colours).
- `Fed Parliament Mode/Seats_2025.js` – 2025 first-preference results by seat (AEC tally room download).

## The other states and territories (`statepull.py`)

`python3 statepull.py data <STATE>` (NSW, VIC, QLD, SA, TAS, ACT, NT, or `all`) writes into `<STATE> Parliament Mode/`:

- `Seats_<key>.js`: first preferences by district (Wikipedia's "Results by electoral district" tables), the winner of each
  seat (from the two-candidate count, or the "hold" / "gain" line), and `StatePrefFlows`, the preference table. Labor's share
  of Greens, One Nation, independent and other preferences against the Coalition is fitted to the two-party counts by least
  squares (like WA); the rest are defaults, and every row gets a share for each minor party running in that state.
- `Members_<key>.js`: current members, from the "Members of the ... Legislative Assembly" page. Rows whose term has ended
  (resigned, changed party) are skipped. For Hare-Clark electorates, the list of members.
- `Polls_<key>.js`: voting intention polls since the election (council, leader, demographic and seat tables are skipped),
  with the election result as the last row, worked out from the district results.
- `<key>_Chamber.svg`: the seating plan (one circle per member; Hare-Clark circles have `data-seat` = electorate).
- `StateConfig.js`: dataset, colours and names for new parties, the Coalition label, and `DefaultExhaust` for NSW.

`python3 statepull.py maps <STATE>` draws `<key>_Boundaries.svg` from the boundaries (GeoJSON from an ArcGIS feature
service), simplified to about a third of a pixel, with each path's id set to the district. Seats near the capital
that are city-sized (under 700 km²) are drawn again, bigger, in an inset on the right, as `<use data-seat>` copies.
Lord Howe Island is left off the NSW map.

Checks after pulling: each state's seat totals are printed (they should match the election), and the members file warns
about districts without a current member.

## Western Australia (`WA Parliament Mode/`)

`python3 wikipull.py wa` refreshes the WA polls and current MLAs; `python3 wikipull.py wa --all` also rebuilds the
2025 seat results (`Seats_W2025.js`), the preference flows and the chamber diagram. It needs `numpy` and `scipy` for the flows.

- The WA page runs the same code as the federal one (from `Fed Parliament Mode/`), with `WAConfig.js` pointing it at the WA files.
- WA has no published seat-by-seat preference tables, so `PrefFlowsWA2025` is estimated from the 2025 two-candidate
  counts: for each seat, the winner's final share minus their primary vote must come from the other parties' preferences.
  Replaying the 2025 election gets 57 of 59 seats and the exact party totals.
- `WA2025_Boundaries.svg` is "2025 Western Australian state election" by PoliticsMaps on Wikimedia Commons
  (CC BY-SA 4.0), with the district names added as ids. Keep the credit if you change or reuse it.
  The names were matched to the shapes once, using Landgate's boundaries for comparison; Landgate's data itself isn't published here.
- The files from the old WA prototype (`FirstPref.js`, `Raw_Data.js`, `2021_*.svg` and so on) are no longer used.

## Coalition preferences to One Nation

The 2022 flow tables have almost no Coalition to One Nation data, so the seat predictions use an estimate: 70%,
set by `CoalitionToOneNationDefault` in `Fed Parliament Mode/PrefFlowProcess.js` and adjustable in
the Preference Flows window (Tools > Preference flows). If you change the default, also update the "70%" text in `build_pages.py`. Replace it
with real flows once a federal election gives enough Labor v One Nation counts.

## After the next federal election

1. In `wikipull.py`, add a new entry to `TERMS` (copy `"2025"`), change the old term's `polls_page` to its
   archived name (e.g. `Opinion_polling_for_the_2028_Australian_federal_election`), and set `CURRENT_TERM`.
2. Fill in the new AEC event number once results are final, then run `python3 wikipull.py update --all`.
3. Add the new map option in `Fed Parliament Mode/Datasets.js`, and the new `<script>` tags in
   `Parliament.html` / `2PP.html` (plus a colour in `2PP.html`). New boundaries need new SVGs.

## Testing locally

You can open the pages straight from disk. In that case the maps come from the `.svg.js` copies, so run
`python3 wikipull.py maps` after editing an `.svg`. The bug list still needs a web server:
`python3 -m http.server` in the repo root, then visit http://localhost:8000/2PP%20Net/Fed%20Parliament%20Mode/Parliament.html

`Raw_Data.js` in `Fed Parliament Mode` is the old hand-made poll list and is no longer loaded.
