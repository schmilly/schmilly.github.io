# Schmilly Systems: schmilly.github.io

My personal website, plus the projects that live under it. Questions, bugs or work enquiries: **schmilly@proton.me**

The front page (`index.html`) is a 2000s-style desktop: an Office 2003 / Windows XP menu bar and toolbar (pin it to
the top or let it scroll away), and "windows" for each project that can be minimised, maximised (opens the project)
or closed (comes back on reload). It works on phones too. Dark blue pixel icons, a visitor counter, and a raised fist.

## What's here

| Folder / file | What it is |
|---|---|
| `index.html`, `styles.css` | The front page. |
| `menu.js`, `menubar.css`, `icons.css` | The window chrome shared by the front page and the Political Tool: menus, toolbar, pin/unpin, dialogs, retro window animations, pixel icons. |
| [`2PP Net/`](2PP%20Net/) | **Schmilly's Political Tool**: polls, swings and seat-by-seat predictions for every Australian parliament. Also published as its own repo, [Schmilly-Political-Tool](https://github.com/schmilly/Schmilly-Political-Tool). See [its README](2PP%20Net/README.md). |
| [`StruggleMap/`](StruggleMap/) | **Struggle Map**: strikes, lockouts, rallies and ballots across Australia, at [struggle-map.schmilly.xyz](https://struggle-map.schmilly.xyz). Also its own repo, [Struggle-Map](https://github.com/schmilly/Struggle-Map). See [its README](StruggleMap/README.md). |
| `MagpieRed/` | The [Magpie.Red](https://magpie.red) site: IT support, computer repair, web hosting and software development in Fremantle, run as a future worker co-op. |
| `HireMe/` | My resume. |
| `Blogs/` | Saved copies of blog posts (the rest are on my [wiki](https://wiki.schmilly.xyz/index.php/Category:Author_Schmilly)). |
| `CoalitonCalculator/`, `Groupchat BS/` | Coalition Builder: an older calculator for adding up seats and votes into coalitions. |
| `Top Level domain to words.html` | TLD Word Maker: every word you can spell with a domain ending. |
| `Hardhat/`, `MCA/`, `Dispute Map/`, `LiberalTwtScape/`, `Misc/` | Older experiments, templates and archives. |
| `Scripts/` | `install-hooks.sh` (see below) and an old poll-pulling script. |
| `.githooks/` | The repo's git hooks (see below). |
| `.github/workflows/` | Struggle Map checks and jobs on GitHub. |

Elsewhere on the front page: [Hang](https://hangwith.you) (an app I build for a client through Magpie.Red),
the [Struggle Wiki](https://struggle-wiki.schmilly.xyz/index.php/Main_Page), [Monchhichipedia](https://monchhichipedia.schmilly.xyz)
(a Monchhichi wiki I host for my girlfriend), and my [wiki](https://wiki.schmilly.xyz).

## Running it locally

It's plain HTML, CSS and JavaScript with no build step: open `index.html` in a browser. The Political Tool loads
its maps from `.svg.js` copies when opened straight from disk, so that works too. For the bits that need a server
(the Political Tool's bug list, for one), run `python3 -m http.server` in the repo root and open http://localhost:8000.

## Git hooks: pushing the Political Tool and the Struggle Map to their own repos

Set up once, from the repo root:

```sh
sh Scripts/install-hooks.sh
.githooks/pre-push origin --now     # first push of the two folders (only needed once)
```

After that, a normal `git add --all`, `git commit` and `git push` does everything:

- **pre-push** (`.githooks/pre-push`): when `main` is pushed to `origin`, it also pushes `2PP Net/` to
  [Schmilly-Political-Tool](https://github.com/schmilly/Schmilly-Political-Tool) and `StruggleMap/` to
  [Struggle-Map](https://github.com/schmilly/Struggle-Map), using `git subtree split`. Each folder becomes the root of its own
  repo with its full history, and only folders that changed are pushed. The folders and repos are listed in `.githooks/split-repos`.
  A failed folder push only prints a warning; the site push still goes through. Skip it with `SKIP_SPLIT_PUSH=1 git push`.
- **pre-commit** (`.githooks/pre-commit`): runs the Struggle Map checks when its files change, and copies `menu.js`,
  `menubar.css` and `icons.css` into `2PP Net/shared/` so the Political Tool also works on its own. Skip with `git commit --no-verify`.

Make changes to the Political Tool and the Struggle Map here, not in their own repos: those get overwritten by each push from here.
Commits that GitHub makes in this repo (the Struggle Map's weekly archive job) reach the Struggle-Map repo on your next push.

## Credits

- Political Tool data: Wikipedia (CC BY-SA 4.0), the AEC, and each state electoral commission via Wikipedia. State maps from the
  Digital Atlas of Australia (Administrative Boundaries © Geoscape Australia, CC BY 4.0) and the Queensland Government (CC BY 4.0);
  WA map by PoliticsMaps, Wikimedia Commons (CC BY-SA 4.0). Details in [`2PP Net/README.md`](2PP%20Net/README.md).
- Struggle Map sources are listed on each dispute; see [`StruggleMap/README.md`](StruggleMap/README.md).
- Pico.css (MIT) and Chart.js (MIT) on the Political Tool pages.
