# 2PP Net – updating the data

Everything the pages need is pulled by `wikipull.py` (needs `pip install requests beautifulsoup4`).
Run it from this folder:

| Command | What it does |
|---|---|
| `python3 wikipull.py update` | Latest polls + current MPs (Wikipedia). Run this whenever you want fresh numbers. |
| `python3 wikipull.py update --all` | Also rebuilds the archived 2022–25 polls and the 2025 seat-by-seat results (AEC). |
| `python3 wikipull.py polls 2025` / `members 2025` / `seats 2025` | One piece at a time (`--json` prints instead of writing). |
| `python3 wikipull.py table "<any Wikipedia page>" --list` | Lists every table on a page. |
| `python3 wikipull.py table "<page>" --index 2 --csv out.csv` | Dumps one table (rowspans/colspans expanded, footnotes stripped). |

Files it writes:

- `2022.js`, `2025.js` – net 2PP points for the "Compare polling across the years" chart.
- `Fed Parliament Mode/Polls_<term>.js` – every national poll for a term (+ events like leadership changes and by-elections, shown as markers on the chart).
- `Fed Parliament Mode/Members_2025.js` – sitting MP and party for each seat (map colours).
- `Fed Parliament Mode/Seats_2025.js` – 2025 first-preference results by seat (AEC tally room download).

## After the next federal election

1. In `wikipull.py`, add a new entry to `TERMS` (copy `"2025"`), change the old term's `polls_page` to its
   archived name (e.g. `Opinion_polling_for_the_2028_Australian_federal_election`), and set `CURRENT_TERM`.
2. Fill in the new AEC event number once results are final, then run `python3 wikipull.py update --all`.
3. Add the new map option in `Fed Parliament Mode/Datasets.js`, and the new `<script>` tags in
   `Parliament.html` / `2PP.html` (plus a colour in `2PP.html`). New boundaries need new SVGs.

## Testing locally

The pages load the SVG maps with `fetch`, so open them through a web server rather than as files:
`python3 -m http.server` in the repo root, then visit http://localhost:8000/2PP%20Net/Fed%20Parliament%20Mode/Parliament.html

`Raw_Data.js` in `Fed Parliament Mode` is the old hand-made poll list and is no longer loaded.
