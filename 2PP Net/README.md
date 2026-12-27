# Schmilly's Political Tool

Polls, swings and seat-by-seat predictions for every Australian parliament: pick a poll (or set your own swing) and
see what it could mean for each seat and the whole chamber. Live at
[schmilly.github.io/2PP Net](https://schmilly.github.io/2PP%20Net/index.html).

This folder is part of [schmilly.github.io](https://github.com/schmilly/schmilly.github.io) and is also published on
its own as [Schmilly-Political-Tool](https://github.com/schmilly/Schmilly-Political-Tool). Make changes in the main repo:
each push there updates this one. Bugs and ideas: **schmilly@proton.me**

## Pages

| Page | What it is |
|---|---|
| `index.html` | Home screen: a map of Australia. Click a state or territory (or Federal) to open its Parliament Mode. |
| `Fed Parliament Mode/Parliament.html` | Federal House of Representatives (2025 election; also the 2024 redistribution and 2022). |
| `NSW`, `VIC`, `QLD`, `WA`, `SA`, `TAS`, `ACT`, `NT Parliament Mode/Parliament.html` | Each state and territory's lower house. |
| `2PP.html` | Net 2PP polling average for every federal term since 2004. |

| Parliament | Election used | Seats | Notes |
|---|---|---|---|
| Federal House of Representatives | 2025 | 150 | AEC preference flows by division (2022) |
| NSW Legislative Assembly | 2023 | 93 | Optional preferential: 40% of preferences exhaust by default |
| Victorian Legislative Assembly | 2026 | 88 | Two-party counts are notional Labor v Liberal |
| Queensland Legislative Assembly | 2024 | 93 | 2017 boundaries (the 2024 election was held on them) |
| WA Legislative Assembly | 2025 | 59 | |
| SA House of Assembly | 2026 | 47 | |
| Tasmanian House of Assembly | 2025 | 35 | Hare-Clark, 5 electorates x 7 members |
| ACT Legislative Assembly | 2024 | 25 | Hare-Clark, 5 electorates x 5 members |
| NT Legislative Assembly | 2024 | 25 | |

## How a prediction works

1. Each seat starts from its first-preference result at the election.
2. **Swing**: the poll's change since the election (or your custom swing) is added to every seat. Swings are in
   **percentage points**: 30% to 32% is +2 points.
   - **Uniform swing** (default) adds the same number of points everywhere. If a party has several candidates in a
     seat (e.g. two independents), they share it in proportion to their vote.
   - **Proportional swing** instead scales each seat's vote by the party's overall change (30% to 33% is 10% more, so a
     seat's 40% becomes 44%). It's gentler on small parties: a uniform -3 points wipes out a 2% party everywhere.
   - **Swing from 0** (on by default, can be turned off): a party gaining votes also stands a new candidate, on its swing,
     in seats it didn't contest last time. Off, its swing only applies where it ran.
   - **Give its own swing**: take a party normally counted in "Other" (Independents, Katter's, Shooters...) and swing it separately.
   - **Net total**: a party can only gain what others lose, so a poll's swings add up to 0. Your own needn't. Every seat
     is scaled back to 100% after the swing, so a total above 0 takes votes from all parties in proportion to their vote
     (and below 0 gives them back). The page says so when it happens. **Fix swing** spreads the difference over the unlocked
     parties instead. A party can't fall below 0%: if its swing is bigger than its vote, the page warns you and the rest of the swing does nothing.
3. **Preferences**: candidates are knocked out from the bottom and their votes passed on until someone has a majority of
   the votes still in the count. The **Preference flows and settings** window sets how:
   - flow tables (each party's usual split, which you can override row by row), in proportion to the vote, or evenly;
   - how many ballots exhaust (stop) at each count, mainly for NSW's optional preferential voting;
   - the share of Coalition preferences going to One Nation when both are in the count (default 70%; sources in the window);
   - the share between Coalition partners, and (federal) whether to use each seat's own 2022 flows.
4. **Hare-Clark** (Tasmania, ACT): each electorate elects several members by quota (votes / (members + 1)). The count is
   done party by party: a party at or over the quota wins a seat and keeps counting (12% of its leftover votes leak to
   other parties each time, as they do in a real count); an independent can only win once. When nobody has a quota, the
   lowest is knocked out and their votes move by the preference settings above.

Replaying each election with no swing gets within a few seats of the real result in most parliaments: Queensland exactly,
Tasmania and the ACT within one seat. It's a rough guide, not a forecast.

## Updating the data

Run from this folder. Needs `python3` with `requests` and `beautifulsoup4`; the state preference fits also need `numpy`
and `scipy`, and the maps need `shapely`: `pip install requests beautifulsoup4 numpy scipy shapely`.

| Command | What it does |
|---|---|
| `python3 wikipull.py update` | Federal: latest polls + current MPs. |
| `python3 wikipull.py update --all` | Federal: also archived terms and the AEC seat results. |
| `python3 wikipull.py wa` (`--all`) | WA: polls and current MLAs (also the results, flows and chamber). |
| `python3 statepull.py data NSW` (or `all`) | A state: results, current members, fitted preference flows, polls, chamber diagram, StateConfig.js. |
| `python3 statepull.py polls all` / `members all` | Just the polls, or just the members (after a by-election or defection). |
| `python3 statepull.py maps NSW` (or `all`) | Draws the district map from the official boundaries, with a zoomed-in capital-city inset. |
| `python3 statepull.py australia` | The home screen's map of Australia. |
| `python3 wikipull.py maps` | Rebuilds the `.svg.js` copies of every map (for pages opened from disk). |
| `python3 build_pages.py` | Rebuilds every Parliament page and the home screen from one layout, and syncs `shared/`. |

`python3 wikipull.py state ...` is the same as `statepull.py ...`. After the next election in a state, update its entry
in `STATES` at the top of `statepull.py` (date, Wikipedia page names, dataset key), then run `data`, `maps` and `build_pages.py`.
More detail on the data files: [`DATA_README.md`](DATA_README.md).

## Files

- `Fed Parliament Mode/`: the engine (`ParliamentFunc.js`, `PollChartInteraction.js`, `PrefFlowProcess.js`, `renderParl.js`,
  `SVGFunctions.js`, `Datasets.js`...) plus the federal data. Every page loads the engine from here.
- `<STATE> Parliament Mode/`: `Seats_<key>.js` (results, flows), `Members_<key>.js`, `Polls_<key>.js`, `StateConfig.js`,
  `<key>_Boundaries.svg` (map), `<key>_Chamber.svg`. WA uses `WAConfig.js` and its own file names.
- `MultiMember.js` (Hare-Clark count), `SwingBars.js` (swing bars, locks, live mode, splitting parties out of Other),
  `FlowEditor.js` (Preference Flows window, count view), `ToolMenu.js` (menus, dark/light mode, tabs), `ChartStyle.js`, `tool.css`.
- `shared/`: copies of the site's menu bar, icons and window code, so this folder works on its own.

## Credits

- Results, members and polls: Wikipedia (CC BY-SA 4.0), which takes them from the AEC and each state electoral commission.
  Federal seat results and preference flows: Australian Electoral Commission.
- State and territory maps: "State Electorate Boundaries", Digital Atlas of Australia, incorporating Administrative Boundaries
  © Geoscape Australia, licensed by the Commonwealth of Australia under CC BY 4.0. Queensland: State electoral boundaries 2017,
  Queensland Government, CC BY 4.0.
- WA map: "2025 Western Australian state election" by PoliticsMaps, Wikimedia Commons, CC BY-SA 4.0.
- Pico.css and Chart.js (MIT).

## Known bugs and plans
[comment]: <> (StartParlBug)
- [X] *Many* spelling mistakes - thanks to @hindsight_apple on Twitter for pointing them out
- [X] Can't reset the 2PP chart zoom (there's a Reset zoom button now)
- [ ] Polls sometimes give a party a negative vote in a seat before rounding (it's floored at 0, with a warning for custom swings)
- [ ] Unticking "Group votes under 2%" doesn't always stop small parties being grouped
- [ ] Hare-Clark seats are counted party by party, so close races between candidates of the same party aren't modelled
- [ ] State preference flows are estimated from two-party counts (and defaults for Tasmania and the ACT), not published flow tables
- [ ] Victoria, SA, the ACT and the NT have no polls since their last election yet: set a custom swing to try a scenario

##### Planned
- [X] View the 2PP across several terms (2PP.html), and show or hide each term with one click
- [X] Seat-by-seat predictions from polls, with preferences, for every parliament
- [X] Pull polling data from Wikipedia with a script (`wikipull.py`, `statepull.py`)
- [ ] Filter pollsters on the 2PP chart (e.g. only Newspoll)
- [ ] Count the Coalition as one bloc in the seat totals (option)
- [ ] Use Senate preference flows as an alternative
- [ ] Upper houses
- [ ] A server to pull the data automatically
[comment]: <> (EndParlBug)
