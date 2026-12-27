#!/usr/bin/env python3
"""
statepull.py - data for the state and territory Parliament Modes (lower houses).

Run from the "2PP Net" folder (or through wikipull.py, which forwards these commands):

    python3 statepull.py list                 # the parliaments this script knows about
    python3 statepull.py data NSW             # results, members, preference flows, polls, chamber for one state
    python3 statepull.py data all             # ... for every state and territory
    python3 statepull.py polls all            # just refresh the polls (quick, run whenever)
    python3 statepull.py members all          # just refresh the current members (after by-elections, defections)
    python3 statepull.py maps NSW             # draw the district map from the official boundaries (needs shapely)
    python3 statepull.py maps all
    python3 statepull.py australia            # the clickable Australia map on the tool's home screen

Everything is written into "<STATE> Parliament Mode/" next to this file. After pulling, run
`python3 build_pages.py` to rebuild the pages and `python3 wikipull.py maps` to refresh the .svg.js copies.

Sources
  Results, members, polls: English Wikipedia (CC BY-SA 4.0), which takes them from each electoral commission.
  Boundaries: "State Electorate Boundaries", Digital Atlas of Australia - incorporates Administrative Boundaries
  (c) Geoscape Australia, licensed by the Commonwealth of Australia under CC BY 4.0. Queensland uses the State
  electoral boundaries 2017 (Queensland Government, CC BY 4.0), because the 2024 election was held on those.

Requires: python3, requests, beautifulsoup4 (data); shapely 2 (maps):  pip install requests beautifulsoup4 shapely

Adding the next election in a state: change its entry in STATES below (election date, page names, data key),
run `python3 statepull.py data <STATE>` and `python3 statepull.py maps <STATE>`, then `python3 build_pages.py`.
"""
import argparse
import datetime as dt
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import wikipull as W   # noqa: E402  (fetching, table parsing, date parsing, seat ids)

log = W.log

# --------------------------------------------------------------------------------------------
# One entry per parliament. "key" is the dataset key the pages use (letter + election year).
# --------------------------------------------------------------------------------------------
STATES = {
    "NSW": {
        "name": "New South Wales", "house": "Legislative Assembly", "key": "N2023", "election": "2023-03-25",
        "results_pages": ["Results_of_the_2023_New_South_Wales_Legislative_Assembly_election"],
        "members_page": "Members_of_the_New_South_Wales_Legislative_Assembly,_2023–2027",
        "polls_pages": ["Opinion_polling_for_the_2027_New_South_Wales_state_election", "2027_New_South_Wales_state_election"],
        "state_pid": "1", "capital": ("Sydney", 151.05, -33.83, 62), "default_seat": "Newtown",
        "clip": (140.0, -38.0, 154.0, -28.0),   # leave out Lord Howe Island (part of Port Macquarie)
        "coalition": "Liberal/National", "optional_preferential": True,
    },
    "VIC": {
        "name": "Victoria", "house": "Legislative Assembly", "key": "V2026", "election": "2026-11-28",
        "results_pages": ["Results_of_the_2026_Victorian_Legislative_Assembly_election_(districts_A–L)",
                          "Results_of_the_2026_Victorian_Legislative_Assembly_election_(districts_M–Z)"],
        "members_page": "Members_of_the_Victorian_Legislative_Assembly,_2026–2030",
        "polls_pages": ["Opinion_polling_for_the_2030_Victorian_state_election", "2030_Victorian_state_election",
                        "Next_Victorian_state_election"],
        "state_pid": "2", "capital": ("Melbourne", 145.05, -37.85, 52), "default_seat": "Richmond",
        "coalition": "Liberal/National",
    },
    "QLD": {
        "name": "Queensland", "house": "Legislative Assembly", "key": "Q2024", "election": "2024-10-26",
        "results_pages": ["Results_of_the_2024_Queensland_state_election"],
        "members_page": "Members_of_the_Queensland_Legislative_Assembly,_2024–2028",
        "polls_pages": ["Opinion_polling_for_the_2028_Queensland_state_election", "2028_Queensland_state_election"],
        "state_pid": "3", "capital": ("Brisbane", 153.03, -27.62, 60), "default_seat": "Maiwar",
        "coalition": "Liberal National",
        # The 2024 election used the 2017 boundaries; the Digital Atlas layer already holds the 2028 ones.
        "boundaries": ("https://services1.arcgis.com/HrMiNYsSqqPpLTDE/arcgis/rest/services/"
                       "State_Electoral_Boundaries_2017/FeatureServer/0", "1=1"),
        "boundaries_credit": "State electoral boundaries 2017, Queensland Government, CC BY 4.0",
    },
    "SA": {
        "name": "South Australia", "house": "House of Assembly", "key": "S2026", "election": "2026-03-21",
        "results_pages": ["2026_South_Australian_House_of_Assembly_election"],
        "members_page": "Members_of_the_South_Australian_House_of_Assembly,_2026–2030",
        "polls_pages": ["Opinion_polling_for_the_2030_South_Australian_state_election", "2030_South_Australian_state_election"],
        "state_pid": "4", "capital": ("Adelaide", 138.62, -34.92, 30), "default_seat": "Adelaide",
        "coalition": "Liberal",
    },
    "TAS": {
        "name": "Tasmania", "house": "House of Assembly", "key": "T2025", "election": "2025-07-19",
        "results_pages": ["Results_of_the_2025_Tasmanian_state_election"],
        "members_page": "Members_of_the_Tasmanian_House_of_Assembly,_2025–2029",
        "polls_pages": ["Next_Tasmanian_state_election", "Opinion_polling_for_the_next_Tasmanian_state_election"],
        "state_pid": "6", "capital": None, "default_seat": "Clark", "magnitude": 7,
        "coalition": "Liberal", "secl_code": "1",
    },
    "ACT": {
        "name": "Australian Capital Territory", "short": "ACT", "house": "Legislative Assembly", "key": "A2024",
        "election": "2024-10-19",
        "results_pages": ["Results_of_the_2024_Australian_Capital_Territory_election"],
        "members_page": "Members_of_the_Australian_Capital_Territory_Legislative_Assembly,_2024–2028",
        "polls_pages": ["Next_Australian_Capital_Territory_election"],
        "state_pid": "8", "capital": None, "default_seat": "Kurrajong", "magnitude": 5,
        "coalition": "Liberal",
    },
    "NT": {
        "name": "Northern Territory", "short": "NT", "house": "Legislative Assembly", "key": "D2024",
        "election": "2024-08-24",
        "results_pages": ["Results_of_the_2024_Northern_Territory_general_election"],
        "members_page": "Members_of_the_Northern_Territory_Legislative_Assembly,_2024–2028",
        "polls_pages": ["2028_Northern_Territory_general_election", "Next_Northern_Territory_general_election"],
        "state_pid": "7", "capital": ("Darwin", 130.93, -12.45, 28), "default_seat": "Fannie_Bay",
        "coalition": "Country Liberal",
    },
}
ATLAS = "https://services-ap1.arcgis.com/ypkPEy1AmwPKGNNv/arcgis/rest/services/State_Electoral_Polygon/FeatureServer/19"
ATLAS_CREDIT = ("Boundaries: Digital Atlas of Australia, incorporating Administrative Boundaries "
                "\u00a9 Geoscape Australia, CC BY 4.0")


def folder(code):
    return os.path.join(HERE, "%s Parliament Mode" % code)


# --------------------------------------------------------------------------------------------
# Parties: Wikipedia's party names -> the IDs the pages use (shared with the federal data where possible)
# --------------------------------------------------------------------------------------------
PARTY = [
    # (match at start of the lower-cased name, id) - first match wins, so longer names first
    ("liberal national", "LNP"), ("liberal democrat", "LDP"), ("libertarian", "LDP"), ("country liberal", "CLP"),
    ("liberal", "Lib"), ("national", "Nat"), ("labor", "ALP"), ("greens", "Grn"), ("green", "Grn"),
    ("one nation", "One"), ("pauline hanson", "One"), ("independents for canberra", "IFC"), ("independent", "Ind"),
    ("katter", "KAP"), ("shooters", "SFF"), ("animal justice", "AJP"), ("legalise cannabis", "LCA"),
    ("family first", "FFP"), ("australian family", "AFP"), ("sustainable australia", "SPP"),
    ("victorian socialists", "VNS"), ("socialist alliance", "SAL"), ("jacqui lambie", "JLN"), ("lambie", "JLN"),
    ("australian christians", "AC"), ("christians", "AC"), ("fusion", "FUS"), ("trumpet of patriots", "TOP"),
    ("united australia", "UAP"), ("democrats", "AUD"), ("first nation", "FNP"), ("belco", "BEL"),
    ("reason", "REAS"), ("great australian", "GAP"), ("freedom", "FRE"), ("gerard rennick", "GRP"),
    ("health australia", "HAP"), ("informed medical", "IMO"), ("better together", "BTP"), ("territory alliance", "TA"),
    ("libertarians", "LDP"), ("new liberals", "TNL"), ("revive", "RTP"), ("strata", "SOP"),
    ("restore democracy", "RDP"), ("the local", "TLOC"), ("legalise", "LCA"), ("community", "IND"),
    ("group ", "IND"), ("ungrouped", "IND"), ("public education", "PEP"), ("small business", "SBP"), ("ind. ", "IND"), ("riverina", "IND"),
    ("socialist", "SAL"), ("citizens", "CEC"), ("ajp", "AJP"),
]
# Colour and full name for the IDs the federal data doesn't already have
EXTRA = {
    "IFC": ("#1e88a8", "Independents for Canberra"), "SFF": ("#8b5a2b", "Shooters, Fishers and Farmers"),
    "LCA": ("#7cb342", "Legalise Cannabis"), "FFP": ("#7a3e9d", "Family First"), "AFP": ("#7a3e9d", "Australian Family Party"),
    "AC": ("#5b4fbf", "Australian Christians"), "FUS": ("#b06ad8", "Fusion"), "TOP": ("#ffd400", "Trumpet of Patriots"),
    "FNP": ("#c26a2a", "First Nation Party"), "BEL": ("#2f9e8f", "Belco Party"), "GAP": ("#2d7a3a", "Great Australian Party"),
    "FRE": ("#6d4c41", "Freedom Party"), "GRP": ("#355e3b", "Gerard Rennick People First"), "HAP": ("#4a8c5c", "Health Australia Party"),
    "BTP": ("#3d6bb3", "Better Together"), "TA": ("#cc7a00", "Territory Alliance"), "TNL": ("#1565c0", "The New Liberals"),
    "RTP": ("#6a1b9a", "Revive Tasmania"), "SOP": ("#78909c", "Strata Owners"), "RDP": ("#8d6e63", "Restore Democracy"),
    "LDP": ("#f5b301", "Libertarians"), "PEP": ("#e57373", "Public Education Party"),
    "SBP": ("#607d8b", "Small Business Party"), "SAL": ("#b71c1c", "Socialist Alliance"), "AJP": ("#00a39b", "Animal Justice"), "SPP": ("#999999", "Sustainable Australia"),
}
COALITION = {"Lib", "Nat", "LNP", "CLP"}


def party_id(name):
    n = re.sub(r"\[.*?\]|\(.*?\)", "", name or "").strip().lower()
    n = re.sub(r"^the\s+", "", n)
    if not n:
        return "Oth"
    abbr = {"alp": "ALP", "lnp": "LNP", "clp": "CLP", "lib": "Lib", "nat": "Nat", "nats": "Nat", "grn": "Grn", "grns": "Grn",
            "onp": "One", "on": "One", "phon": "One", "kap": "KAP", "ind": "Ind", "ind.": "Ind", "sff": "SFF", "jln": "JLN",
            "ifc": "IFC", "lca": "LCA", "ffp": "FFP", "vns": "VNS", "lib dem": "LDP", "ldp": "LDP", "ajp": "AJP", "grn.": "Grn"}
    if n in abbr:
        return abbr[n]
    for k, pid in PARTY:
        if n.startswith(k) or (" " + k) in (" " + n):
            return "Ind" if pid == "IND" else pid
    log("  unknown party '%s' - counted as Other" % name)
    return "Oth"


def votes_of(cell):
    v = re.sub(r"[^\d]", "", cell or "")
    return int(v) if v else None


# --------------------------------------------------------------------------------------------
# Results: one table per district (h3 = district name), the same layout in every state
# --------------------------------------------------------------------------------------------
def pull_results(code):
    st = STATES[code]
    multi = bool(st.get("magnitude"))
    seats = {}
    for page in st["results_pages"]:
        soup = W.wiki_html(page)
        for t in soup.find_all("table"):
            hs = W.headings_for(t)
            if not re.search(r"results by (electoral )?(district|division|electorate)", hs.get("h2", "").lower()):
                continue
            name = re.sub(r"\s*\[.*?\]", "", hs.get("h3", "")).strip()
            if not name or name in seats:
                continue
            g = W.table_grid(t)
            seats[name] = parse_multi(g) if multi else parse_single(g)
    log("  %s: %d %s" % (code, len(seats), "electorates" if multi else "districts"))
    return seats


def _row_party(r):
    return r[1]["text"] if len(r) > 1 else ""


def parse_single(g):
    """Candidates, then the two-party count (often notional Labor v Coalition) and/or the actual
    two-candidate count. "final" = Labor v Coalition count (for fitting preferences), "tcp" = the real one."""
    cands, final, winner, mode = [], [], None, "cands"
    counts = {}
    for r in g[1:]:
        first = r[0]["text"].lower() if r else ""
        if first.startswith(("two-", "notional two", "two candidate", "2pp", "2cp")):
            mode = "final"
            final = counts.setdefault("tcp" if "candidate" in first else "tpp", [])
            continue
        if first.startswith(("total", "informal", "turnout", "quota", "enrolled")):
            if mode == "cands":
                mode = "done"
            continue
        p = _row_party(r)
        m = re.match(r"(.*?)\s+(hold|gain from|win|notional gain)\b", p, re.I)
        if m and not p.lower().startswith("member changed"):
            winner = party_id(m.group(1))
            continue
        if p.lower().startswith("member changed"):
            continue
        v = votes_of(r[3]["text"]) if len(r) > 3 else None
        if v is None:
            continue
        if mode == "cands":
            cands.append((party_id(p), r[2]["text"].strip(), v))
        elif mode == "final" and len(final) < 2:
            final.append((party_id(p), v))
    tcp, tpp = counts.get("tcp") or counts.get("tpp") or [], counts.get("tpp") or counts.get("tcp") or []
    if tcp and len(tcp) == 2:   # the actual count decides the seat, whatever the last line says
        winner = max(tcp, key=lambda c: c[1])[0]
    return {"cands": cands, "final": tpp, "tcp": tcp, "winner": winner}


def parse_multi(g):
    """Hare-Clark: every candidate with '(elected N)'; party totals at the bottom."""
    cands, totals, elected, mode, quota = [], [], [], "cands", None
    for r in g[1:]:
        first = r[0]["text"].lower() if r else ""
        if first.startswith("quota"):
            quota = votes_of(r[3]["text"]) if len(r) > 3 else None
            continue
        if first.startswith("party total"):
            mode = "totals"
            continue
        if first.startswith(("total", "informal", "turnout")):
            continue
        p = _row_party(r)
        if re.search(r"\b(hold|gain from)\b", p, re.I):
            continue
        v = votes_of(r[3]["text"]) if len(r) > 3 else None
        if v is None:
            continue
        name = r[2]["text"].strip()
        if mode == "cands":
            m = re.search(r"\(elected\s*(\d+)\)", name, re.I)
            pid = party_id(p)
            cands.append((pid, re.sub(r"\s*\(elected.*$", "", name), v))
            if m:
                elected.append((int(m.group(1)), pid, re.sub(r"\s*\(elected.*$", "", name)))
        else:
            totals.append((party_id(p), name if party_id(p) == "Ind" else p, v))
    elected.sort()
    return {"cands": totals or cands, "candidates": cands, "elected": [(p, n) for _, p, n in elected], "quota": quota}


def numbered(pairs):
    """[(party, label, votes)] -> {id: (label, votes)} with Ind, Ind2, Ind3..."""
    out = {}
    for p, label, v in sorted(pairs, key=lambda c: -c[2]):
        pid, n = p, 1
        while pid in out:
            n += 1
            pid = "%s%d" % (p, n)
        out[pid] = (label, v)
    return out


# --------------------------------------------------------------------------------------------
# Preference flows: fitted to the two-party counts (single-member houses), defaults for Hare-Clark
# --------------------------------------------------------------------------------------------
def fit_flows(seats):
    import numpy as np
    from scipy.optimize import lsq_linear
    groups = ["Grn", "One", "Ind", "Oth"]
    rows, y = [], []
    for s in seats.values():
        f = [p for p, _ in s["final"]]
        if len(f) != 2 or "ALP" not in f or not (set(f) - {"ALP"}) <= COALITION:
            continue
        tot = sum(v for _, _, v in s["cands"]) or 1
        alp = sum(v for p, _, v in s["cands"] if p == "ALP") / tot
        x = dict.fromkeys(groups, 0.0)
        for p, _, v in s["cands"]:
            if p == "ALP" or p in COALITION:
                continue
            x[p if p in groups else "Oth"] += v / tot
        fin = dict(s["final"])
        other = [v for p, v in fin.items() if p != "ALP"][0]
        rows.append([x[g] for g in groups])
        y.append(fin["ALP"] / (fin["ALP"] + other) - alp)
    share = {"Grn": 0.8, "One": 0.25, "Ind": 0.5, "Oth": 0.45}
    if len(rows) >= 8:
        A, b = np.array(rows), np.array(y)
        used = A.sum(axis=0) > 0.05
        sol = lsq_linear(A[:, used], b, bounds=(0, 1))
        share.update(dict(zip([g for g, u in zip(groups, used) if u], (float(v) for v in sol.x))))
        resid = A[:, used] @ sol.x - b
        log("  preference fit over %d seats, RMS error %.2f points" % (len(b), 100 * float(np.sqrt((resid ** 2).mean()))))
    else:
        log("  too few Labor v Coalition counts to fit preferences - using defaults")
    return {g: round(v, 3) for g, v in share.items()}


def flow_table(share, st, used=()):
    """Same shape as PrefFlows2022House: % of a party's preferences going to each other party."""
    coal = ["Lib", "Nat", "LNP", "CLP"]
    def row(to_alp, coal_share=None, extra=None):
        r = {"ALP": round(100 * to_alp, 1)}
        for c in coal:
            r[c] = round(100 * (1 - to_alp) if coal_share is None else coal_share, 1)
        r.update(extra or {})
        return r
    t = {p: row(share.get(p, share["Oth"]), extra={"Grn": round(20 * share.get(p, 0.5), 1), "One": round(25 * (1 - share.get(p, 0.5)), 1)})
         for p in ("Grn", "One", "Ind", "Oth")}
    t["Grn"]["Grn"] = 0
    t["One"]["One"] = 0
    t["ALP"] = {"Grn": 80.0, "Ind": 50.0, "One": 5.0, "Lib": 12.0, "Nat": 12.0, "LNP": 12.0, "CLP": 12.0}
    for c in coal:   # Coalition partners swap preferences; the rest is the One Nation slider's job
        t[c] = {"Lib": 85.0, "Nat": 85.0, "LNP": 85.0, "CLP": 85.0, "ALP": 15.0, "One": 30.0, "Ind": 25.0, "Grn": 5.0}
        t[c][c] = 0
    for p in EXTRA:
        t.setdefault(p, t["Oth"])
    for p in ("KAP", "JLN", "IFC", "SFF", "FFP", "AC", "LCA", "AJP", "VNS", "SPP"):
        t[p] = dict(t["Oth"])
    for p in ("VNS", "AJP", "LCA", "SAL", "FUS"):
        t.setdefault(p, dict(t["Oth"]))
        t[p].update({"Grn": 45.0, "ALP": 70.0})
    for p in ("KAP", "SFF", "FFP", "AC", "LDP", "TOP", "UAP"):
        t.setdefault(p, dict(t["Oth"]))
        t[p].update({"One": 40.0, "ALP": 25.0})
    t["VNS"].update({"Grn": 60.0, "ALP": 35.0})
    if st.get("magnitude"):   # no Coalition in Tasmania or the ACT: Liberals and Nationals are separate parties
        for c in coal:
            t[c] = {"ALP": 15.0, "One": 30.0, "Ind": 30.0, "Grn": 8.0, "Lib": 20.0, "Nat": 20.0, "LNP": 20.0, "CLP": 20.0}
            t[c][c] = 0
    # every row needs a share for each minor party running in this state, or they never get preferences
    right = {"KAP", "SFF", "FFP", "AC", "LDP", "TOP", "UAP", "One", "JLN"}
    minors = [p for p in sorted(set(used)) if p not in ("ALP", "Grn", "One", "Lib", "Nat", "LNP", "CLP", "Oth")]
    for src, row in t.items():
        for p in minors + ["Ind"]:
            if p == src or p in row:
                continue
            if p in right and (src in right or src in coal):
                row[p] = 40.0   # Katter's, Shooters... from the Coalition and One Nation
            elif p in right:
                row[p] = 15.0
            else:
                row[p] = 25.0   # independents, Independents for Canberra...
        if src == "Ind":
            row["Ind"] = 30.0
    return t   # NSW's optional preferential voting is handled by DefaultExhaust (StateConfig.js), not here


# --------------------------------------------------------------------------------------------
# Members (current) from Wikipedia
# --------------------------------------------------------------------------------------------
def pull_members(code):
    st = STATES[code]
    soup = W.wiki_html(st["members_page"])
    best = None
    for t in soup.find_all("table"):
        g = W.table_grid(t)
        if not g:
            continue
        hdr = [c["text"].strip().lower() for c in g[0]]
        col = lambda *names: next((i for i, h in enumerate(hdr) if any(h.startswith(n) for n in names)), None)
        i_d, i_n = col("district", "electorate", "division", "seat"), col("member", "name")
        # the "Party" column with names in it (some tables have a second, colour-only one)
        pcols = [i for i, h in enumerate(hdr) if h.startswith("party")]
        i_p = max(pcols, key=lambda i: sum(1 for r in g[1:] if len(r) > i and r[i]["text"].strip()), default=None)
        i_t = col("term", "years")
        if None not in (i_d, i_n, i_p) and (best is None or len(g) > len(best[0])):
            best = (g, i_d, i_n, i_p, i_t)
    if not best:
        raise SystemExit("ERROR: no members table on %s" % st["members_page"])
    g, i_d, i_n, i_p, i_t = best
    out = []
    for r in g[1:]:
        if len(r) <= max(i_d, i_n, i_p):
            continue
        term = r[i_t]["text"].strip().lower() if i_t is not None and len(r) > i_t else ""
        if term and "present" not in term and "current" not in term and not re.search(r"[–-]\s*$", term) and re.search(r"\d{4}", term):
            continue   # a former member or an earlier party (the term has ended: resigned, died, changed party...)
        d = re.sub(r"\[.*?\]", "", r[i_d]["text"]).strip()
        if not d or r[i_d]["th"] and d.lower() in ("district", "electorate", "division"):
            continue
        name = re.sub(r"\[.*?\]|\(born[^)]*\)|^(Hon|Dr|Mr|Ms|Mrs)\.?\s+", "", r[i_n]["text"]).strip()
        out.append((d, name, party_id(r[i_p]["text"])))
    log("  %s: %d members" % (code, len(out)))
    return out


# --------------------------------------------------------------------------------------------
# Polls (Wikipedia voting-intention tables). Each state's table names its columns a bit differently.
# --------------------------------------------------------------------------------------------
POLL_COL = [
    (r"^(l/?-?np|lnp|lib/nat|lib-nat|coal|coalition|l\+np|clp|lib\s*\+\s*nat)$", "LaP"),
    (r"^(alp|lab|labor)$", "ALP"), (r"^(lib|liberal)$", "Lib"), (r"^(nat|nats|national)$", "Nat"),
    (r"^(grn|grns|greens?)$", "Grn"), (r"^(on|onp|one nation|phon)$", "One"),
    (r"^(oth|others?|ind|inds?|independents?)$", "Oth"), (r"^(kap|jln|sff|ifc|lca|ffp|vns|ta|ac)$", "Oth"),
]


def poll_col(label):
    l = re.sub(r"[^a-z/+\- ]", "", label.lower()).strip(" .")
    for pat, gid in POLL_COL:
        if re.match(pat, l):
            return gid
    return None


def pull_polls(code):
    st = STATES[code]
    rows = []
    for page in st["polls_pages"]:
        try:
            soup = W.wiki_html(page)
        except Exception as e:   # page not written yet (no polls since the election)
            log("  no page %s (%s)" % (page, str(e)[:60]))
            continue
        for t in soup.find_all("table"):
            g = W.table_grid(t)
            hdr = [r for r in g[:3] if r and any(c["th"] for c in r)]
            if not hdr or not any("date" in c["text"].lower() for c in hdr[0]):
                continue
            if re.search(r"council|preferred premier|satisfaction|approval|demographic|by gender|by age|by region|by area|by state|by electorate|seat polling|individual seat|leadership|hypothetical|preferred|referendum|issues", " ".join(W.headings_for(t).values()).lower()):
                continue
            ncol = max(len(h) for h in hdr)
            labels = [" ".join(h[i]["text"] for h in hdr if i < len(h)) for i in range(ncol)]
            lasts = [next((h[i]["text"] for h in reversed(hdr) if i < len(h) and h[i]["text"].strip()), "") for i in range(ncol)]
            low = [l.lower() for l in labels]
            if not any("2pp" in l or "tpp" in l or "two-party" in l or "primary" in l for l in low) and \
                    not any(poll_col(x) for x in lasts):
                continue
            for r in g[len(hdr):]:
                if len(r) < len(labels) or all(c["th"] for c in r):
                    continue
                prim, tpp, firm, sample = {}, {}, "", None
                for i, c in enumerate(r[:len(labels)]):
                    lab, last = low[i], lasts[i]
                    if "firm" in lab or "pollster" in lab or "brand" in lab:
                        firm = c["text"]
                    elif "sample" in lab:
                        sample = int(W.num(c["text"])) if W.num(c["text"]) else None
                    elif "2pp" in lab or "tpp" in lab or "two-party" in lab:
                        gid = poll_col(last)
                        if gid == "ALP":
                            tpp["alp"] = W.num(c["text"])
                        elif gid in ("LaP", "Lib", "Nat") or poll_col(last) == "LaP":
                            tpp["coal"] = W.num(c["text"])
                    else:
                        gid = poll_col(last)
                        if gid and W.num(c["text"]) is not None:
                            prim[gid] = (prim.get(gid) or 0) + W.num(c["text"]) if gid == "Oth" else W.num(c["text"])
                date = r[0]["text"]
                if "election" in (firm + date).lower() or not firm:
                    continue
                d = W.parse_end_date(date, int(st["election"][:4]))
                if d is None or d.isoformat() <= st["election"]:
                    continue
                lap = prim.get("LaP")
                if lap is None and prim.get("Lib") is not None:
                    lap = round(prim["Lib"] + (prim.get("Nat") or 0), 2)
                vals = [lap, prim.get("ALP"), prim.get("Grn"), prim.get("One"), prim.get("Oth")]
                if sum(v or 0 for v in vals) < 90 or sum(v or 0 for v in vals) > 106:
                    continue
                rows.append([d.isoformat(), re.sub(r"\s+", " ", firm).strip(), "", sample, lap, prim.get("ALP"),
                             prim.get("Grn"), prim.get("One"), None, prim.get("Oth"), None, tpp.get("alp"),
                             tpp.get("coal"), None, None, "", prim.get("Lib"), prim.get("Nat")])
        if rows:
            st["_polls_source"] = page
            break
    seen, out = set(), []
    rows.sort(key=lambda r: (r[11] is None or r[12] is None))   # Labor v Coalition 2PP line first for each poll
    for r in sorted(rows, key=lambda r: r[0], reverse=True):
        k = (r[0], r[1], r[4], r[5])
        if k not in seen:
            seen.add(k)
            out.append(r)
    log("  %s: %d polls since the election" % (code, len(out)))
    return out


def election_row(code, seats, tpp):
    """The bottom row of the poll table: the statewide first-preference result."""
    tot, g = 0, {}
    for s in seats.values():
        for p, _, v in s["cands"]:
            tot += v
            k = "LaP" if p in COALITION else p if p in ("ALP", "Grn", "One") else "Oth"
            g[k] = g.get(k, 0) + v
    pc = lambda k: round(100.0 * g.get(k, 0) / tot, 2)
    lib = sum(v for s in seats.values() for p, _, v in s["cands"] if p in ("Lib", "LNP", "CLP"))
    nat = sum(v for s in seats.values() for p, _, v in s["cands"] if p == "Nat")
    return [STATES[code]["election"], "Election", "", tot, pc("LaP"), pc("ALP"), pc("Grn"), pc("One"), None, pc("Oth"),
            None, tpp[0] if tpp else None, tpp[1] if tpp else None, None, None, "",
            round(100.0 * lib / tot, 2), round(100.0 * nat / tot, 2)]


def statewide_tpp(seats):
    a = c = 0
    for s in seats.values():
        f = dict(s.get("final") or [])
        if "ALP" in f and len(f) == 2 and (set(f) - {"ALP"}) <= COALITION:
            a += f["ALP"]
            c += [v for p, v in f.items() if p != "ALP"][0]
    return (round(100.0 * a / (a + c), 2), round(100.0 * c / (a + c), 2)) if a + c else None


# --------------------------------------------------------------------------------------------
# Writing the .js data files
# --------------------------------------------------------------------------------------------
def header(f, what, src):
    f.write("// %s - generated by statepull.py on %s from %s\n" % (what, dt.date.today().isoformat(), src))


def write_results(code, seats):
    st, key = STATES[code], STATES[code]["key"]
    multi = bool(st.get("magnitude"))
    first, names, elected, counts, members = {}, {}, {}, {}, {}
    for name, s in seats.items():
        sid = W.seat_id(name)
        nb = numbered(s["cands"])
        tot = sum(v for _, v in nb.values()) or 1
        first[sid] = {pid: round(100.0 * v / tot, 2) for pid, (_, v) in nb.items()}
        names[sid] = {pid: lab for pid, (lab, _) in nb.items()}
        if multi:
            members[sid] = [p for p, _ in s["elected"]]
            for p in members[sid]:
                counts[p] = counts.get(p, 0) + 1
            elected[sid] = top_party(members[sid], first[sid])
        else:
            w = s["winner"] or (max(s["final"], key=lambda c: c[1])[0] if s["final"] else max(nb, key=lambda k: nb[k][1]))
            elected[sid] = w
            counts[w] = counts.get(w, 0) + 1
    share = fit_flows(seats) if not multi else {"Grn": 0.75, "One": 0.25, "Ind": 0.5, "Oth": 0.45}
    used = {re.sub(r"\d+$", "", pid) for s in first.values() for pid in s}
    table = flow_table(share, st, used)
    data = {"candidates": names, "elected": elected, "electedCount": counts,
            "state": {W.seat_id(n): code for n in seats}, "names": {W.seat_id(n): n for n in seats},
            "election": st["election"]}
    if multi:
        data["magnitude"] = {W.seat_id(n): st["magnitude"] for n in seats}
        data["electedMembers"] = members
        data["electedNames"] = {W.seat_id(n): [m for _, m in s["elected"]] for n, s in seats.items()}
    p = os.path.join(folder(code), "Seats_%s.js" % key)
    with open(p, "w", encoding="utf-8") as f:
        header(f, "%s %s %s results" % (st["election"][:4], code, st["house"]),
               ", ".join("https://en.wikipedia.org/wiki/" + x for x in st["results_pages"]))
        f.write("// Preference shares to Labor (v the %s), estimated from the two-party counts: %s\n" % (st["coalition"], json.dumps(share)))
        f.write("var FirstPref = window.FirstPref || {};\nvar SeatData = window.SeatData || {};\n")
        f.write("FirstPref[%s] = %s;\n" % (json.dumps(key), json.dumps(first, indent=1, sort_keys=True)))
        f.write("SeatData[%s] = Object.assign(SeatData[%s] || {}, %s);\n" % (json.dumps(key), json.dumps(key),
                json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True)))
        f.write("var StatePrefFlows = %s;\n" % json.dumps(table, indent=1, sort_keys=True))
    log("  wrote", os.path.relpath(p, HERE), "-", ", ".join("%s %d" % kv for kv in sorted(counts.items(), key=lambda kv: -kv[1])))
    return data


def top_party(parties, prim):
    """The party with the most members in an electorate; a tie goes to the bigger first-preference vote."""
    if not parties:
        return None
    return max(sorted(set(parties)), key=lambda p: (parties.count(p), (prim or {}).get(p, 0)))


def write_members(code, members, seat_names, prims=None):
    st, key = STATES[code], STATES[code]["key"]
    multi = bool(st.get("magnitude"))
    norm = {re.sub(r"[^a-z]", "", n.lower()): W.seat_id(n) for n in seat_names}
    holder, mps, lists = {}, {}, {}
    for d, name, pid in members:
        sid = norm.get(re.sub(r"[^a-z]", "", d.lower()))
        if not sid:
            log("  member %s: unknown district '%s'" % (name, d))
            continue
        if multi:
            lists.setdefault(sid, []).append((pid, name))
        else:
            holder[sid], mps[sid] = pid, name
    if multi:
        for sid, l in lists.items():
            ps = [p for p, _ in l]
            holder[sid] = top_party(ps, (prims or {}).get(sid))
            mps[sid] = ", ".join("%s (%s)" % (n, p) for p, n in l)
    missing = sorted(set(norm.values()) - set(holder))
    if missing:
        log("  no current member found for:", ", ".join(missing))
    data = {"holder": holder, "mp": mps, "membersFetched": dt.date.today().isoformat()}
    if multi:
        data["members"] = {sid: [p for p, _ in l] for sid, l in lists.items()}
    p = os.path.join(folder(code), "Members_%s.js" % key)
    with open(p, "w", encoding="utf-8") as f:
        header(f, "current %s members" % code, "https://en.wikipedia.org/wiki/" + st["members_page"])
        f.write("var SeatData = window.SeatData || {};\n")
        f.write("SeatData[%s] = Object.assign(SeatData[%s] || {}, %s);\n" % (json.dumps(key), json.dumps(key),
                json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True)))
    log("  wrote", os.path.relpath(p, HERE))
    return data


def write_polls(code, rows, erow):
    st, key = STATES[code], STATES[code]["key"]
    meta = {"election": st["election"], "fetched": dt.date.today().isoformat(),
            "source": "https://en.wikipedia.org/wiki/" + st.get("_polls_source", st["polls_pages"][0]), "events": []}
    p = os.path.join(folder(code), "Polls_%s.js" % key)
    with open(p, "w", encoding="utf-8") as f:
        header(f, "%s polls since the %s election (newest first, election result last)" % (code, st["election"][:4]), meta["source"])
        f.write("// Row layout as in Polls_2025.js: LaP = Coalition (Lib + Nat, or LNP / CLP), then [16] Lib and [17] Nat\n")
        f.write("var PollTerms = window.PollTerms || {};\n")
        f.write("PollTerms[%s] = %s\n" % (json.dumps(key), json.dumps(meta)[:-1] + ', "rows": ['))
        f.write(",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in rows + [erow]))
        f.write("\n]};\n")
    log("  wrote", os.path.relpath(p, HERE), "(%d polls)" % len(rows))


def write_chamber(code, holders, members=None):
    """Semicircle seating plan, Labor on the left. Hare-Clark chambers get one circle per member,
    with id "<electorate>__<n>" and data-seat="<electorate>"."""
    st = STATES[code]
    order = {"ALP": 0, "Grn": 1, "VNS": 1, "IFC": 2, "Ind": 3, "KAP": 4, "JLN": 4, "SFF": 5, "One": 6, "Nat": 7, "CLP": 8, "LNP": 8, "Lib": 8}
    seats = []
    if members:
        for sid, l in members.items():
            for i, p in enumerate(l, 1):
                seats.append(("%s__%d" % (sid, i), sid, p))
    else:
        seats = [(sid, sid, p) for sid, p in holders.items()]
    seats.sort(key=lambda s: (order.get(re.sub(r"\d+$", "", s[2]), 3), s[1], s[0]))
    n = len(seats)
    nrows = max(2, int(round(math.sqrt(n / 3.0))))
    radii = [60 + k * (80.0 / max(1, nrows - 1)) for k in range(nrows)]
    tot_r = sum(radii)
    cnt = [max(3, int(round(n * r / tot_r))) for r in radii]
    while sum(cnt) > n:
        cnt[cnt.index(max(cnt))] -= 1
    while sum(cnt) < n:
        cnt[-1] += 1
    pos = []
    for r, c in zip(radii, cnt):
        for j in range(c):
            a = math.pi * (1 - j / (c - 1.0))
            pos.append((a, 150 + r * math.cos(a), 155 - r * math.sin(a)))
    pos.sort(key=lambda p: -p[0])
    gap = 80.0 / max(1, nrows - 1)
    dot = min(8.5, 0.42 * math.pi * radii[0] / max(1, cnt[0] - 1), 0.46 * gap)
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 182">']
    for (cid, sid, _), (_, x, y) in zip(seats, pos):
        extra = ' data-seat="%s"' % sid if members else ""
        out.append('<circle id="%s"%s cx="%.1f" cy="%.1f" r="%.1f" fill="#ccc" stroke="#333" stroke-width="0.6"><title>%s</title></circle>'
                   % (cid, extra, x, y, dot, sid.replace("_", " ")))
    maj = n // 2 + 1
    out.append('<text x="150" y="176" text-anchor="middle" font-size="11" font-family="sans-serif" fill="#888">%d seats, %d for a majority</text></svg>' % (n, maj))
    p = os.path.join(folder(code), "%s_Chamber.svg" % st["key"])
    open(p, "w", encoding="utf-8").write("\n".join(out))
    log("  wrote", os.path.relpath(p, HERE))


def write_config(code, results):
    """StateConfig.js: everything the shared Political Tool code needs to know about this parliament."""
    st, key = STATES[code], STATES[code]["key"]
    used = set()
    for s in results["candidates"].values():
        used |= {re.sub(r"\d+$", "", p) for p in s}
    colors = {p: EXTRA[p][0] for p in sorted(used) if p in EXTRA}
    names = {p: EXTRA[p][1] for p in sorted(used) if p in EXTRA}
    poll_group = {p: "Oth" for p in sorted(used) if p not in ("ALP", "Grn", "One", "Lib", "Nat", "LNP", "CLP", "Ind")}
    credit = st.get("boundaries_credit", ATLAS_CREDIT.replace("Boundaries: ", ""))
    title = "%s %s %s Election" % (st["election"][:4], st.get("short", code), "General" if code in ("NT",) else "")
    ds = {
        "name": re.sub(r"\s+", " ", title).strip(),
        "map": "%s_Boundaries.svg" % key, "layout": "%s_Chamber.svg" % key, "pollTerm": key,
        "baseYear": st["election"][:4], "defaultSeat": st["default_seat"],
        "holderNote": "Map colours show the current member's party%s. Map: %s"
                      % (" (the party with the most members, for each electorate)" if st.get("magnitude") else " (incl. defections)", credit),
    }
    p = os.path.join(folder(code), "StateConfig.js")
    with open(p, "w", encoding="utf-8") as f:
        f.write("// %s settings for the shared Political Tool code in ../Fed Parliament Mode/.\n" % st["name"])
        f.write("// Generated by statepull.py (\"python3 statepull.py data %s\") - edit STATES in statepull.py, not this file.\n" % code)
        f.write("var StateCode = %s;\n" % json.dumps(code))
        f.write("var MapDatasets = %s;\n" % json.dumps({key: ds}, indent=1, ensure_ascii=False))
        f.write("var DefaultDataset = %s;\nvar CoalitionLabel = %s;\n" % (json.dumps(key), json.dumps(st["coalition"])))
        f.write("var PrefFlows2022House = StatePrefFlows;\nvar DivisonPrefrences2022House = {};\n")
        if st.get("magnitude"):
            f.write("var MultiMember = true;   // Hare-Clark: several members per electorate (see ../MultiMember.js)\n")
        f.write("Object.assign(PartyColor, %s);\n" % json.dumps(colors))
        f.write("Object.assign(PartyNameArray, %s);\n" % json.dumps(names))
        f.write("Object.assign(PollIDConvert, %s);\n" % json.dumps(poll_group))
        f.write("PollIDConvert.LNP = PollIDConvert.CLP = \"LaP\";\n")
        f.write("var CoalitionNewCandidate = %s;   // the party a new Coalition candidate stands for (swing from 0)\n"
                % json.dumps({"QLD": "LNP", "NT": "CLP"}.get(code, "Lib")))
        if st.get("optional_preferential"):
            f.write("var DefaultExhaust = 40;   // optional preferential voting: many ballots stop before the final count\n")
    log("  wrote", os.path.relpath(p, HERE))


def data(code, what=("results", "members", "polls")):
    st = STATES[code]
    os.makedirs(folder(code), exist_ok=True)
    log("== %s (%s %s election)" % (code, st["election"][:4], st["house"]))
    seats = pull_results(code)
    if "results" in what:
        res = write_results(code, seats)
        write_config(code, res)
    else:
        res = {"candidates": {W.seat_id(n): {} for n in seats}}
    if "members" in what:
        prims = {W.seat_id(n): {p: v for p, (_, v) in numbered(s["cands"]).items()} for n, s in seats.items()}
        mem = write_members(code, pull_members(code), list(seats), prims)
        if "results" in what:
            write_chamber(code, mem["holder"], mem.get("members"))
    if "polls" in what:
        write_polls(code, pull_polls(code), election_row(code, seats, statewide_tpp(seats)))


# --------------------------------------------------------------------------------------------
# Maps: draw each district from the official boundaries (GeoJSON from an ArcGIS feature service)
# --------------------------------------------------------------------------------------------
def fetch_features(url, where, offset):
    s = W.session() if hasattr(W, "session") else None
    import requests
    sess = s or requests.Session()
    sess.headers.setdefault("User-Agent", W.UA)
    feats, start = [], 0
    while True:
        r = sess.get(url + "/query", params={"where": where, "outFields": "*", "outSR": "4326", "f": "geojson",
                                             "maxAllowableOffset": offset, "geometryPrecision": 5,
                                             "resultOffset": start, "resultRecordCount": 200}, timeout=120)
        r.raise_for_status()
        j = r.json()
        feats += j.get("features", [])
        if not j.get("properties", {}).get("exceededTransferLimit") and len(j.get("features", [])) < 200:
            break
        start += len(j.get("features", []))
    return feats


def svg_path(geom, proj, tol):
    from shapely.geometry import MultiPolygon, Polygon
    g = geom.simplify(tol, preserve_topology=True) if tol else geom
    polys = list(g.geoms) if isinstance(g, MultiPolygon) else [g] if isinstance(g, Polygon) else []
    out = []
    for poly in polys:
        for ring in [poly.exterior] + list(poly.interiors):
            pts = [proj(x, y) for x, y in ring.coords]
            if len(pts) < 4:
                continue
            d, last = ["M%.1f %.1f" % pts[0]], pts[0]
            for p in pts[1:]:
                if abs(p[0] - last[0]) < 0.05 and abs(p[1] - last[1]) < 0.05:
                    continue
                d.append("l%.1f %.1f" % (p[0] - last[0], p[1] - last[1]))
                last = (last[0] + round(p[0] - last[0], 1), last[1] + round(p[1] - last[1], 1))
            out.append("".join(d) + "z")
    return "".join(out)


def valid(g):
    try:
        from shapely import make_valid
        g = make_valid(g)
    except ImportError:   # shapely 1.x
        g = g.buffer(0)
    from shapely.geometry import GeometryCollection, MultiPolygon, Polygon
    if isinstance(g, GeometryCollection) and not isinstance(g, MultiPolygon):
        polys = [x for x in g.geoms if isinstance(x, (Polygon, MultiPolygon))]
        from shapely.ops import unary_union
        g = unary_union(polys)
    return g


def clip(g, box):
    if not box:
        return g
    from shapely.geometry import box as mkbox
    return g.intersection(mkbox(*box))


def km2(g):
    c = g.centroid
    return g.area * 111.32 * math.cos(math.radians(c.y)) * 110.57


def bounds(gs):
    b = [g.bounds for g in gs]
    return min(x[0] for x in b), min(x[1] for x in b), max(x[2] for x in b), max(x[3] for x in b)


def build_map(code):
    from shapely.geometry import shape
    from shapely.ops import unary_union
    st = STATES[code]
    url, where = st.get("boundaries", (ATLAS, "date_retired IS NULL AND state_pid='%s' AND secl_code='%s'"
                                       % (st["state_pid"], st.get("secl_code", "2"))))
    log("== %s map" % code)
    feats = fetch_features(url, where, 0.0002)
    # match the boundary names to the district names in the results data
    names = json.loads(re.search(r'"names": (\{.*?\})', open(os.path.join(folder(code), "Seats_%s.js" % st["key"]),
                                                                    encoding="utf-8").read(), re.S).group(1))
    norm = lambda s: re.sub(r"[^a-z]", "", s.lower().replace("mount", "mt").replace("saint", "st"))
    want = {norm(n): sid for sid, n in names.items()}
    geoms = {}
    for f in feats:
        pr = {k.lower(): v for k, v in f["properties"].items()}
        nm = pr.get("name") or pr.get("adminareaname") or pr.get("electorate") or pr.get("district") or pr.get("ced_name") or ""
        sid = want.get(norm(nm))
        if not sid:
            log("  boundary '%s' doesn't match a district in the results" % nm)
            continue
        geoms.setdefault(sid, []).append(clip(valid(shape(f["geometry"])), st.get("clip")))
    geoms = {sid: valid(unary_union(g)) for sid, g in geoms.items()}
    missing = sorted(set(names) - set(geoms))
    if missing:
        log("  WARNING: no boundary for", ", ".join(missing))
    x0, y0, x1, y1 = bounds(geoms.values())
    lat0 = math.radians((y0 + y1) / 2)
    kx = math.cos(lat0)
    W_MAIN = 1000.0
    scale = W_MAIN / ((x1 - x0) * kx)
    H_MAIN = (y1 - y0) * scale
    proj = lambda x, y: ((x - x0) * kx * scale, (y1 - y) * scale)
    # capital-city inset: seats whose centre is within R km of the centre point, drawn again bigger
    inset, ip = [], None
    if st.get("capital"):
        cname, clon, clat, rkm = st["capital"]
        for sid, g in geoms.items():
            c = g.representative_point()
            dx = (c.x - clon) * 111.32 * math.cos(math.radians(clat))
            dy = (c.y - clat) * 110.57
            # only city-sized seats: the big outer ones are easy enough to click on the main map
            if math.hypot(dx, dy) <= rkm and km2(g) <= st.get("inset_km2", 700):
                inset.append(sid)
        ib = bounds(geoms[s] for s in inset)
        iw = (ib[2] - ib[0]) * kx
        ih = (ib[3] - ib[1])
        box = max(H_MAIN, 520.0) * 0.98
        iscale = min(box / ih, box / iw)
        ip = (ib, iscale * scale ** -1 if False else iscale)
    pad = 12
    width = W_MAIN + (pad * 3 + (ip and (ip[0][2] - ip[0][0]) * kx * ip[1]) if ip else 0)
    height = max(H_MAIN, (ip[0][3] - ip[0][1]) * ip[1] + 40 if ip else 0)
    out = ['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 %.0f %.0f">'
           % (width + (pad if ip else 0), height + 4),
           '<!-- %s. Generated by statepull.py -->' % (st.get("boundaries_credit") or ATLAS_CREDIT),
           '<style>path{stroke:#333;stroke-width:0.5;stroke-linejoin:round;vector-effect:non-scaling-stroke}'
           '.inset-frame{fill:none;stroke:#7f9db9;stroke-width:1.5}.inset-label{font:bold 16px sans-serif;fill:#7f9db9}</style>',
           '<g id="Seats">']
    # tolerance: about a third of a pixel at the scale each seat is drawn
    for sid in sorted(geoms):
        tol = (0.35 / scale) if sid not in inset else (0.35 / ip[1])
        out.append('<path id="%s" d="%s"><title>%s</title></path>' % (sid, svg_path(geoms[sid], proj, tol), names[sid]))
    out.append("</g>")
    if ip:
        ib, iscale = ip
        ox = W_MAIN + pad * 2
        oy = 28
        iw, ih = (ib[2] - ib[0]) * kx * iscale, (ib[3] - ib[1]) * iscale
        t = iscale / scale
        tx = ox - (ib[0] - x0) * kx * scale * t
        ty = oy - (y1 - ib[3]) * scale * t
        out.append('<g class="inset"><rect class="inset-frame" x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="4"/>' % (ox - 6, oy - 6, iw + 12, ih + 12))
        out.append('<text class="inset-label" x="%.1f" y="%.1f">%s</text>' % (ox - 4, oy - 12, st["capital"][0]))
        out.append('<g transform="translate(%.2f %.2f) scale(%.4f)">' % (tx, ty, t))
        for sid in sorted(inset):
            out.append('<use href="#%s" xlink:href="#%s" data-seat="%s"/>' % (sid, sid, sid))
        out.append("</g></g>")
    out.append("</svg>")
    p = os.path.join(folder(code), "%s_Boundaries.svg" % st["key"])
    open(p, "w", encoding="utf-8").write("\n".join(out))
    log("  wrote %s (%d districts, %d in the %s inset, %d KB)" % (os.path.relpath(p, HERE), len(geoms), len(inset),
                                                               st["capital"][0] if st.get("capital") else "-", os.path.getsize(p) // 1024))
    W.write_maps([folder(code)])   # the .svg.js copy for pages opened straight from disk


def build_australia():
    """index.html's clickable map: each state's outline, dissolved from its electorates."""
    from shapely.geometry import shape
    from shapely.ops import unary_union
    log("== Australia map")
    pid_code = {"1": "NSW", "2": "VIC", "3": "QLD", "4": "SA", "5": "WA", "6": "TAS", "7": "NT", "8": "ACT"}
    feats = fetch_features(ATLAS, "date_retired IS NULL AND secl_code IN ('1','2')", 0.02)
    parts = {}
    for f in feats:
        code = pid_code.get(str(f["properties"].get("state_pid")))
        if code and f["geometry"]:
            parts.setdefault(code, []).append(clip(valid(shape(f["geometry"])), STATES.get(code, {}).get("clip")))
    geoms = {c: unary_union(g).buffer(0.01).buffer(-0.01) for c, g in parts.items()}
    x0, y0, x1, y1 = bounds(geoms.values())
    kx = math.cos(math.radians(-27))
    scale = 1000.0 / ((x1 - x0) * kx)
    proj = lambda x, y: ((x - x0) * kx * scale, (y1 - y) * scale)
    h = (y1 - y0) * scale
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 1008 %.0f" role="img" aria-label="Map of Australia: pick a state or territory">' % (h + 8),
           "<!-- %s. Generated by statepull.py australia -->" % ATLAS_CREDIT]
    for code in ("WA", "NT", "SA", "QLD", "NSW", "VIC", "TAS", "ACT"):
        g = geoms[code]
        c = g.representative_point() if code != "ACT" else g.centroid
        lx, ly = proj(c.x, c.y)
        out.append('<path id="%s" class="state" d="%s"/>' % (code, svg_path(g, proj, 0.6 / scale)))
        out.append('<text class="state-label" data-for="%s" x="%.0f" y="%.0f">%s</text>' % (code, lx, ly, code))
    out.append("</svg>")
    p = os.path.join(HERE, "Australia.svg")
    open(p, "w", encoding="utf-8").write("\n".join(out))
    log("  wrote Australia.svg (%d KB)" % (os.path.getsize(p) // 1024))


# --------------------------------------------------------------------------------------------
def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["list", "data", "polls", "members", "maps", "australia"])
    ap.add_argument("state", nargs="?", default="all", help="NSW, VIC, QLD, SA, TAS, ACT, NT or all")
    a = ap.parse_args(argv)
    if a.cmd == "list":
        for c, s in STATES.items():
            print("%-4s %-28s %s %s election, dataset %s, folder '%s Parliament Mode'" % (c, s["name"], s["election"][:4], s["house"], s["key"], c))
        return
    if a.cmd == "australia":
        build_australia()
        return
    codes = list(STATES) if a.state.lower() == "all" else [a.state.upper()]
    for c in codes:
        if c not in STATES:
            raise SystemExit("unknown state %s (try: %s)" % (c, ", ".join(STATES)))
        if a.cmd == "maps":
            build_map(c)
        else:
            data(c, {"data": ("results", "members", "polls"), "polls": ("polls",), "members": ("members",)}[a.cmd])
            if a.cmd == "data":
                W.write_maps([folder(c)])   # the chamber's .svg.js copy


if __name__ == "__main__":
    main()
