#!/usr/bin/env python3
"""
wikipull.py - pull the data the 2PP Net site needs, and write it out as .js files.

Usage (run from the "2PP Net" folder):

    python3 wikipull.py update              # refresh everything for the current term (polls, members, 2PP chart)
    python3 wikipull.py update --all        # also rebuild archived terms and the AEC seat results
    python3 wikipull.py polls 2025          # just the polls for one term
    python3 wikipull.py members 2025        # current MPs + party for each seat (Wikipedia)
    python3 wikipull.py seats 2025          # per-seat first preferences from the AEC results download
    python3 wikipull.py wa                  # Western Australia: polls + current MLAs (--all: results, flows, chamber)
    python3 wikipull.py maps                # rebuild the .svg.js map copies after editing an .svg (every Parliament Mode)
    python3 wikipull.py state data NSW      # the other states and territories (same as statepull.py, see its help)
    python3 wikipull.py table "Opinion polling for the next Australian federal election" --list
    python3 wikipull.py table "<page>" --index 2 --csv out.csv       # dump any Wikipedia table to CSV

Requires: python3, requests, beautifulsoup4   (pip install requests beautifulsoup4)

Adding a new term after the next federal election: add an entry to TERMS below (copy the "2025"
entry), point the old term's polls_page at its archived page name ("Opinion_polling_for_the_2028_..."),
and run `python3 wikipull.py update --all`.
"""
import argparse
import csv
import datetime as dt
import json
import os
import re
import sys
import urllib.parse

try:
    import requests
except ImportError:  # pragma: no cover
    requests = None
from bs4 import BeautifulSoup

HERE = os.path.dirname(os.path.abspath(__file__))
FED = os.path.join(HERE, "Fed Parliament Mode")
UA = "2PPNet-data-puller/2.0 (https://schmilly.github.io; schmilly@proton.me)"

# --------------------------------------------------------------------------------------------
# Configuration: one entry per parliamentary term, keyed by the election that started it.
# --------------------------------------------------------------------------------------------
TERMS = {
    "2022": {
        "election": "2022-05-21",
        "government": "ALP",
        "polls_page": "Opinion_polling_for_the_2025_Australian_federal_election",
        "members_page": "Members_of_the_Australian_House_of_Representatives,_2022–2025",
        "aec_event": 27966,
        "data_key": "M2022",
    },
    "2025": {
        "election": "2025-05-03",
        "government": "ALP",
        "polls_page": "Opinion_polling_for_the_next_Australian_federal_election",
        "members_page": "Members_of_the_Australian_House_of_Representatives,_2025–2028",
        "aec_event": 31496,
        "data_key": "M2025",
        # AEC re-used some abbreviations for different parties at this election
        "aec_party_overrides": {"CYA": "TOP"},
        # Extra markers for the polling chart (event rows in the polling tables are added automatically)
        "extra_events": [],   # e.g. {"date": "2026-05-09", "text": "Farrer by-election"}
    },
}
CURRENT_TERM = "2025"

# --------------------------------------------------------------------------------------------
# Party ID mapping (to the IDs the site uses in ParliamentData.js)
# --------------------------------------------------------------------------------------------
AEC_PARTY = {
    "ALP": "ALP", "LP": "Lib", "LNP": "LNP", "NP": "Nat", "CLP": "CLP",
    "GRN": "Grn", "GVIC": "Grn", "ON": "One", "IND": "Ind", "NAFD": "Ind",
    "KAP": "KAP", "JLN": "JLN", "XEN": "XEN", "LTP": "LDP", "LDP": "LDP",
    "UAPP": "UAP", "UAP": "UAP", "TNL": "TNL",
}
WIKI_PARTY = {
    "labor": "ALP", "liberal": "Lib", "national": "Nat", "nationals": "Nat",
    "liberal national": "LNP", "country liberal": "CLP", "greens": "Grn",
    "independent": "Ind", "one nation": "One", "katter's australian": "KAP",
    "centre alliance": "XEN", "community strong": "CSA", "jacqui lambie network": "JLN",
    "united australia": "UAP", "trumpet of patriots": "TOP",
}
STATE_ID = {"VIC": "Vic"}  # everything else stays as-is (NSW, QLD, ...)

# Poll column label -> canonical field
POLL_COL = {
    "alp": "ALP", "l/np": "LaP", "lnp": "LaP", "lib": "LaP", "nat": "LaP", "lib/nat": "LaP",
    "grn": "Grn", "onp": "One", "uap": "UAP", "top": "UAP", "ind": "Ind",
    "oth": "Oth", "others": "Oth", "und": "Und",
}
TPP_COL = {"alp": "ALP", "l/np": "LaP", "lnp": "LaP", "onp": "One"}

MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


def log(*a):
    print(*a, file=sys.stderr)


# --------------------------------------------------------------------------------------------
# Fetching
# --------------------------------------------------------------------------------------------
def fetch(url):
    if requests is None:
        import urllib.request
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.read().decode("utf-8", "replace")
    r = requests.get(url, headers={"User-Agent": UA}, timeout=60)
    r.raise_for_status()
    r.encoding = r.encoding or "utf-8"
    return r.text


def wiki_html(page, html_file=None):
    """Return parsed HTML for a Wikipedia page (title or URL)."""
    if html_file:
        return BeautifulSoup(open(html_file, encoding="utf-8").read(), "html.parser")
    if page.startswith("http"):
        page = urllib.parse.unquote(page.rsplit("/wiki/", 1)[-1])
    title = page.replace(" ", "_")
    url = "https://en.wikipedia.org/w/rest.php/v1/page/%s/html" % urllib.parse.quote(title, safe="")
    log("fetching", url)
    return BeautifulSoup(fetch(url), "html.parser")


# --------------------------------------------------------------------------------------------
# Generic wikitable -> grid (handles rowspan / colspan, strips footnotes)
# --------------------------------------------------------------------------------------------
def cell_text(el):
    el = BeautifulSoup(str(el), "html.parser")
    for s in el.find_all(["sup", "style", "script"]):
        s.decompose()
    for s in el.find_all(class_=re.compile(r"reference|mw-ref|sortkey|noprint")):
        s.decompose()
    t = el.get_text(" ", strip=True).replace("\xa0", " ")
    t = re.sub(r"\[[^\]]{0,6}\]", "", t)  # leftover [a], [12]
    t = re.sub(r"\s+([,.;:)])", r"\1", t)
    t = re.sub(r"\(\s+", "(", t)
    return re.sub(r"\s+", " ", t).strip()


def _int(v, default=1):
    v = re.sub(r"\D", "", v or "")
    return int(v) if v else default


def table_grid(table):
    """Return rows as lists of dicts {text, span, th, first, id}. Spanned cells are repeated,
    `first` marks the left-most / top-most copy and `id` is shared by all copies."""
    grid, pending, cid = [], {}, 0
    for ri, tr in enumerate(table.find_all("tr")):
        if tr.find_parent("table") is not table:
            continue
        out, c = {}, 0
        for cell in tr.find_all(["td", "th"], recursive=False):
            while (ri, c) in pending:
                out[c] = pending.pop((ri, c)); c += 1
            cs, rs = _int(cell.get("colspan")), _int(cell.get("rowspan"))
            cid += 1
            txt = cell_text(cell)
            for k in range(cs):
                d = dict(text=txt, span=cs, th=cell.name == "th", first=k == 0, id=cid)
                out[c + k] = d
                for r in range(1, rs):
                    pending[(ri + r, c + k)] = dict(d, first=False)
            c += cs
        while (ri, c) in pending:
            out[c] = pending.pop((ri, c)); c += 1
        grid.append([out[k] for k in sorted(out)])
    # drop the pending rowspans of a finished table
    return grid


def headings_for(table):
    """Nearest h2/h3/h4 headings above a table."""
    hs = {}
    for tag in ("h2", "h3", "h4"):
        h = table.find_previous(tag)
        if h:
            hs[tag] = cell_text(h)
    return hs


def list_tables(soup):
    out = []
    for i, t in enumerate(soup.find_all("table")):
        g = table_grid(t)
        if not g:
            continue
        hs = headings_for(t)
        hdr = " | ".join(c["text"] for c in g[0])[:120]
        out.append((i, len(g), " > ".join(hs.get(k, "") for k in ("h2", "h3", "h4") if k in hs), hdr))
    return out


# --------------------------------------------------------------------------------------------
# Polls
# --------------------------------------------------------------------------------------------
def num(s):
    if s is None:
        return None
    s = s.replace(",", "").replace("%", "").strip()
    m = re.match(r"^[-+]?\d+(\.\d+)?$", s)
    return float(m.group(0)) if m else None


def parse_end_date(s, default_year):
    """'23 Nov - 3 Dec' -> 3 Dec; '30 Dec – 5 Jan 2025' -> 5 Jan 2025; '21-may-2022'."""
    s = s.replace("–", "-").replace("—", "-").replace("−", "-")
    m = re.match(r"^\s*(\d{1,2})-([A-Za-z]{3,})-(\d{4})\s*$", s)
    if m:
        return dt.date(int(m.group(3)), MONTHS[m.group(2)[:3].lower()], int(m.group(1)))
    part = s.split("-")[-1].strip()
    m = re.match(r"^(early|mid|late)\s+([A-Za-z]{3,})\s*(\d{4})?$", part, re.I)  # "Late July": approximate
    if m:
        part = "%d %s %s" % ({"early": 5, "mid": 15, "late": 25}[m.group(1).lower()], m.group(2), m.group(3) or "")
        part = part.strip()
    m = re.match(r"^(\d{1,2})\s+([A-Za-z]{3,})\.?\s*(\d{4})?$", part)
    if not m:
        m2 = re.match(r"^([A-Za-z]{3,})\s+(\d{4})$", part)  # "Jun 2025"
        if m2 and m2.group(1)[:3].lower() in MONTHS:
            return dt.date(int(m2.group(2)), MONTHS[m2.group(1)[:3].lower()], 15)
        return None
    mon = m.group(2)[:3].lower()
    if mon not in MONTHS:
        return None
    year = int(m.group(3)) if m.group(3) else default_year
    if year is None:
        return None
    return dt.date(year, MONTHS[mon], int(m.group(1)))


def parse_poll_table(table, default_year):
    g = table_grid(table)
    hdr_rows = [r for r in g if r and r[0]["th"] and r[0]["text"].lower() == "date"]
    if not hdr_rows:
        return [], []
    width = max(len(r) for r in hdr_rows)
    group, label = [""] * width, [""] * width
    for r in hdr_rows:
        for i, c in enumerate(r):
            if not group[i]:
                group[i] = c["text"].lower()
            if c["text"]:
                label[i] = c["text"].lower()
    cols = {}
    for i in range(width):
        grp, lab = group[i], label[i].rstrip(". ")  # Wikipedia uses both "Oth" and "Oth."
        if lab in ("date",):
            cols[i] = ("meta", "date")
        elif "firm" in lab or lab == "brand":
            cols[i] = ("meta", "firm")
        elif lab == "client":
            cols[i] = ("meta", "client")
        elif "mode" in lab:
            cols[i] = ("meta", "mode")
        elif "sample" in lab:
            cols[i] = ("meta", "sample")
        elif "primary" in grp and lab in POLL_COL:
            cols[i] = ("prim", POLL_COL[lab])
        elif "2pp" in grp and lab in TPP_COL:
            cols[i] = ("tpp", TPP_COL[lab])
        elif "primary" in grp or "2pp" in grp:
            log("  WARNING: unknown poll column '%s' - add it to POLL_COL / TPP_COL" % lab)
    if not any(k == "prim" for k, _ in cols.values()):
        return [], []

    rows, events = [], []
    for r in g[len(hdr_rows):]:
        if not r or r[0]["th"] and r[0]["text"].lower() == "date":
            continue
        if len(r) > 1 and r[1]["span"] >= 6:  # event row ("X replaces Y as leader")
            d = parse_end_date(r[0]["text"], default_year)
            if d and r[1]["text"]:
                events.append({"date": d.isoformat(), "text": r[1]["text"]})
            continue
        rec = {"prim": {}, "tpp": {}, "client": "", "mode": "", "sample": None}
        seen = set()
        for i, c in enumerate(r):
            if i not in cols:
                continue
            kind, key = cols[i]
            if kind == "meta":
                rec[key] = c["text"]
            elif kind == "prim":
                v = num(c["text"])
                if c["id"] in seen or v is None:
                    continue
                seen.add(c["id"])
                rec["prim"][key] = round(rec["prim"].get(key, 0) + v, 2)
            elif kind == "tpp":
                v = num(c["text"])
                if v is not None and c["first"]:
                    rec["tpp"][key] = v
        if not rec["prim"] or "date" not in rec:
            continue
        d = parse_end_date(rec["date"], default_year)
        if d is None:
            log("  skipping row with unreadable date:", rec["date"], rec.get("firm"))
            continue
        rec["date"] = d.isoformat()
        rec["firm"] = re.sub(r"\s+", " ", rec.get("firm", "")).strip()
        rec["election"] = "election" in rec["firm"].lower()
        if rec["election"]:
            rec["firm"] = "Election"
            rec["client"] = rec["mode"] = ""
        s = rec.get("sample")
        rec["sample"] = int(num(s)) if isinstance(s, str) and num(s) else None
        if rec["client"] in ("— N/a", "N/a", "—"):
            rec["client"] = ""
        rows.append(rec)
    return rows, events


def pull_polls(term_key, html_file=None):
    term = TERMS[term_key]
    soup = wiki_html(term["polls_page"], html_file)
    elec = dt.date.fromisoformat(term["election"])
    all_rows, all_events = [], []
    for t in soup.find_all("table"):
        hs = headings_for(t)
        if "voting intention" not in hs.get("h2", "").lower():
            continue
        if "hypothetical" in hs.get("h2", "").lower():
            continue
        m = re.search(r"\b(19|20)\d{2}\b", hs.get("h3", ""))
        year = int(m.group(0)) if m else None
        rows, events = parse_poll_table(t, year)
        all_events.extend(events)
        if rows:
            log("  table under '%s': %d polls" % (hs.get("h3", hs.get("h2")), len(rows)))
        all_rows.extend(rows)

    # merge rows that are the same poll with a different 2PP pairing (ALP v L/NP, ALP v ONP)
    merged, order = {}, []
    for r in all_rows:
        key = (r["date"], r["firm"].lower(), json.dumps(r["prim"], sort_keys=True))
        if key in merged:
            merged[key]["tpp_list"].append(r["tpp"])
            continue
        r["tpp_list"] = [r["tpp"]]
        merged[key] = r
        order.append(key)
    out = []
    for key in order:
        r = merged[key]
        if r["election"] and any(o["election"] and o["date"] == r["date"] for o in out):
            continue  # same election row repeated at the bottom of several year tables
        tpp = {"LaP": None, "One": None}
        for t in r["tpp_list"]:
            if "ALP" not in t:
                continue
            for opp in ("LaP", "One"):
                if opp in t and tpp[opp] is None:
                    tpp[opp] = [t["ALP"], t[opp]]
        d = dt.date.fromisoformat(r["date"])
        if d < elec:
            continue  # belongs to the previous term
        p = r["prim"]
        oth = None
        if "Oth" in p or "Ind" in p:
            oth = round(p.get("Oth", 0) + p.get("Ind", 0), 2)
        out.append({
            "date": r["date"], "firm": r["firm"], "mode": r.get("mode", ""), "sample": r["sample"],
            "client": r.get("client", ""), "election": r["election"],
            "LaP": p.get("LaP"), "ALP": p.get("ALP"), "Grn": p.get("Grn"), "One": p.get("One"),
            "UAP": p.get("UAP"), "Oth": oth, "Und": p.get("Und"),
            "tpp_LaP": tpp["LaP"], "tpp_One": tpp["One"],
        })
    out.sort(key=lambda r: (r["date"], not r["election"]), reverse=True)  # newest first, election last
    if not out or not out[-1]["election"]:
        log("  WARNING: no election baseline row found for term", term_key)
    seen, ev = set(), []
    for e in all_events + term.get("extra_events", []):
        if e["date"] >= term["election"] and (e["date"], e["text"]) not in seen:
            seen.add((e["date"], e["text"]))
            ev.append(e)
    ev.sort(key=lambda e: e["date"])
    POLL_EVENTS[term_key] = ev
    return out


POLL_EVENTS = {}


def poll_row_js(r):
    """Row layout kept compatible with the old RawData format (indexes 0-12) + extras."""
    a, b = (r["tpp_LaP"] or [None, None]), (r["tpp_One"] or [None, None])
    return [r["date"], r["firm"], r["mode"], r["sample"],
            r["LaP"], r["ALP"], r["Grn"], r["One"], r["UAP"], r["Oth"], r["Und"],
            a[0], a[1], b[0], b[1], r["client"]]


def net_2pp(r, gov):
    """Incumbent net 2PP (government minus Coalition/Labor opposition), normalised to 100."""
    if not r["tpp_LaP"]:
        return None
    alp, lnp = r["tpp_LaP"]
    tot = alp + lnp
    if tot <= 0:
        return None
    net = (alp - lnp) / tot
    return round(net if gov == "ALP" else -net, 4)


def check_polls(term_key, rows):
    """Stop before overwriting good data if a table change made us lose a column."""
    recent = [r for r in rows if not r["election"]][:20]
    def total(r):
        return sum(r[k] or 0 for k in ("LaP", "ALP", "Grn", "One", "UAP", "Oth", "Und"))
    short = [r for r in recent if total(r) < 96]
    if not recent or len(short) > len(recent) / 4:
        raise SystemExit("ERROR: %d of the latest %d polls for %s don't add up to about 100%%. The Wikipedia table "
                         "layout has probably changed (see POLL_COL). Nothing was written for this term."
                         % (len(short), len(recent), term_key))


def write_polls(term_key, rows, outdir=None):
    check_polls(term_key, rows)
    term = TERMS[term_key]
    outdir = outdir or HERE
    fetched = dt.date.today().isoformat()
    # Parliament mode data
    p = os.path.join(outdir, "Fed Parliament Mode", "Polls_%s.js" % term_key)
    with open(p, "w", encoding="utf-8") as f:
        f.write("// Generated by wikipull.py on %s - do not edit by hand, re-run the script instead.\n" % fetched)
        f.write("// Source: https://en.wikipedia.org/wiki/%s\n" % term["polls_page"])
        f.write("// Row: [endDate, firm, mode, sample, LaP, ALP, Grn, One, UAP/TOP, Oth(+Ind), Und,\n")
        f.write("//       ALP 2PP v L/NP, L/NP 2PP, ALP 2PP v ONP, ONP 2PP, client]  (null = not reported)\n")
        f.write("var PollTerms = window.PollTerms || {};\n")
        meta = {"election": term["election"], "government": term["government"], "fetched": fetched,
                "source": "https://en.wikipedia.org/wiki/" + term["polls_page"],
                "events": POLL_EVENTS.get(term_key, [])}
        f.write("PollTerms[%s] = %s\n" % (json.dumps(term_key), json.dumps(meta)[:-1] + ', "rows": ['))
        f.write(",\n".join("  " + json.dumps(poll_row_js(r), ensure_ascii=False) for r in rows))
        f.write("\n]};\n")
    log("wrote", p, "(%d polls)" % len(rows))
    # 2PP comparison chart data
    elec = dt.date.fromisoformat(term["election"])
    pts = []
    for r in rows:
        n = net_2pp(r, term["government"])
        if n is None:
            continue
        pts.append([(dt.date.fromisoformat(r["date"]) - elec).days, n])
    pts.sort()
    p2 = os.path.join(outdir, "%s.js" % term_key)
    with open(p2, "w", encoding="utf-8") as f:
        f.write("// Generated by wikipull.py on %s. [days since election, incumbent net 2PP]\n" % fetched)
        f.write("const Array_%s = [\n" % term_key)
        f.write(",\n".join("  [%d, %s]" % (d, v) for d, v in pts))
        f.write("\n];\n")
    log("wrote", p2, "(%d points with an ALP v L/NP 2PP)" % len(pts))


# --------------------------------------------------------------------------------------------
# Members (current seat holders) from Wikipedia
# --------------------------------------------------------------------------------------------
def seat_id(name):
    return re.sub(r"[-'’]", "", name.strip()).replace(" ", "_")


def pull_members(term_key, html_file=None):
    term = TERMS[term_key]
    soup = wiki_html(term["members_page"], html_file)
    best = None
    for t in soup.find_all("table"):
        g = table_grid(t)
        if len(g) > 100 and any(c["text"] == "Electorate" for c in g[0]):
            best = g
            break
    if best is None:
        raise SystemExit("Could not find the members table on " + term["members_page"])
    hdr = [c["text"] for c in best[0]]
    i_party = max(i for i, h in enumerate(hdr) if h == "Party")  # last copy of the spanned header
    i_elec, i_state = hdr.index("Electorate"), hdr.index("State")
    i_name = max(i for i, h in enumerate(hdr) if h == "Member")
    i_years = next((i for i, h in enumerate(hdr) if "years" in h.lower()), None)
    holders, mps, states, is_current = {}, {}, {}, {}
    for r in best[1:]:
        if len(r) <= max(i_party, i_elec, i_state):
            continue
        current = i_years is None or bool(re.search(r"current|present", r[i_years]["text"], re.I))
        if is_current.get(seat_id(r[i_elec]["text"])) and not current:
            continue  # a former member of a seat (resigned / by-election) - keep the sitting member
        is_current[seat_id(r[i_elec]["text"])] = current
        name = re.sub(r"\s*\(born \d{4}\)", "", r[i_name]["text"]).strip()
        party = re.sub(r"\[.*?\]", "", r[i_party]["text"]).strip()
        state = r[i_state]["text"].strip().upper()
        sid = seat_id(r[i_elec]["text"])
        pid = WIKI_PARTY.get(party.lower())
        if pid is None:
            log("  unknown party '%s' for %s - using 'Oth'" % (party, sid))
            pid = "Oth"
        if state == "QLD" and pid in ("Lib", "Nat"):
            pid = "LNP"
        holders[sid], mps[sid], states[sid] = pid, name, STATE_ID.get(state, state)
    log("  %d members" % len(holders))
    return {"holder": holders, "mp": mps, "state": states,
            "source": "https://en.wikipedia.org/wiki/" + term["members_page"]}


def write_members(term_key, data, outdir=None):
    key = TERMS[term_key]["data_key"]
    p = os.path.join(outdir or HERE, "Fed Parliament Mode", "Members_%s.js" % term_key)
    with open(p, "w", encoding="utf-8") as f:
        f.write("// Generated by wikipull.py on %s from %s\n" % (dt.date.today().isoformat(), data["source"]))
        f.write("var SeatData = window.SeatData || {};\n")
        f.write("SeatData[%s] = Object.assign(SeatData[%s] || {}, %s);\n" % (
            json.dumps(key), json.dumps(key),
            json.dumps({"holder": data["holder"], "mp": data["mp"], "state": data["state"],
                        "membersFetched": dt.date.today().isoformat()}, ensure_ascii=False, indent=1)))
    log("wrote", p)


# --------------------------------------------------------------------------------------------
# Seat first preferences from the AEC tally room download
# --------------------------------------------------------------------------------------------
def pull_seats(term_key, csv_file=None):
    term = TERMS[term_key]
    ev = term["aec_event"]
    if csv_file:
        text = open(csv_file, encoding="utf-8-sig").read()
    else:
        url = "https://results.aec.gov.au/%d/Website/Downloads/HouseFirstPrefsByCandidateByVoteTypeDownload-%d.csv" % (ev, ev)
        log("fetching", url)
        text = fetch(url)
    lines = text.splitlines()
    start = next(i for i, l in enumerate(lines) if l.startswith("StateAb,"))
    rows = list(csv.DictReader(lines[start:]))
    overrides = term.get("aec_party_overrides", {})
    seats, names, elected, states, party_names = {}, {}, {}, {}, {}
    for r in rows:
        if r["CandidateID"] == "999" or r["Surname"] == "Informal":
            continue
        sid = seat_id(r["DivisionNm"])
        ab = r["PartyAb"] or "IND"
        pid = overrides.get(ab, AEC_PARTY.get(ab, ab))
        if pid not in AEC_PARTY.values() and pid not in party_names and r["PartyNm"]:
            party_names[pid] = r["PartyNm"]
        seat = seats.setdefault(sid, {})
        base, n = pid, 1
        while pid in seat:
            n += 1
            pid = "%s%d" % (base, n)
        seat[pid] = int(r["TotalVotes"])
        names.setdefault(sid, {})[pid] = ("%s %s" % (r["GivenNm"], r["Surname"].title())).strip()
        states[sid] = STATE_ID.get(r["StateAb"], r["StateAb"])
        if r["Elected"] == "Y":
            elected[sid] = base
    first = {}
    for sid, c in seats.items():
        tot = sum(c.values())
        first[sid] = {k: round(100.0 * v / tot, 2) for k, v in sorted(c.items(), key=lambda kv: -kv[1])}
    counts = {}
    for p in elected.values():
        counts[p] = counts.get(p, 0) + 1
    log("  %d seats, winners: %s" % (len(first), counts))
    return {"first": first, "names": names, "elected": elected, "state": states,
            "counts": counts, "party_names": party_names}


def write_seats(term_key, data, outdir=None):
    term = TERMS[term_key]
    key = term["data_key"]
    p = os.path.join(outdir or HERE, "Fed Parliament Mode", "Seats_%s.js" % term_key)
    with open(p, "w", encoding="utf-8") as f:
        f.write("// Generated by wikipull.py on %s from the AEC results download (event %d)\n" % (
            dt.date.today().isoformat(), term["aec_event"]))
        f.write("var FirstPref = window.FirstPref || {};\nvar SeatData = window.SeatData || {};\n")
        f.write("FirstPref[%s] = %s;\n" % (json.dumps(key), json.dumps(data["first"], indent=1)))
        f.write("SeatData[%s] = Object.assign(SeatData[%s] || {}, %s);\n" % (
            json.dumps(key), json.dumps(key), json.dumps(
                {"candidates": data["names"], "elected": data["elected"], "electedCount": data["counts"],
                 "state": data["state"], "election": term["election"]}, ensure_ascii=False, indent=1)))
        f.write("var ExtraPartyNames = Object.assign(window.ExtraPartyNames || {}, %s);\n" % json.dumps(
            data["party_names"], ensure_ascii=False))
    log("wrote", p)


# --------------------------------------------------------------------------------------------
# Western Australia (state) - Legislative Assembly. Written to "WA Parliament Mode/".
#   python3 wikipull.py wa          polls + current MLAs
#   python3 wikipull.py wa --all    also the 2025 seat results, preference flows and chamber diagram
# --------------------------------------------------------------------------------------------
WA = os.path.join(HERE, "WA Parliament Mode")
WA_TERM = {
    "election": "2025-03-08",
    "government": "ALP",
    "results_page": "Results_of_the_2025_Western_Australian_state_election_(Legislative_Assembly)",
    "members_page": "Members_of_the_Western_Australian_Legislative_Assembly,_2025–2029",
    "polls_page": "Next_Western_Australian_state_election",
    "data_key": "W2025",
}
WA_PARTY = {
    "labor": "ALP", "liberal": "Lib", "national": "Nat", "greens": "Grn", "one nation": "One",
    "independent": "Ind", "christians": "AC", "legalise cannabis": "LCWA",
    "shooters, fishers, farmers": "SFF", "animal justice": "AJP", "libertarian": "LDP",
    "stop pedophiles": "SPP", "fusion": "FUS",
}
WA_PARTY_NAMES = {"AC": "Australian Christians", "LCWA": "Legalise Cannabis", "SFF": "Shooters, Fishers and Farmers",
                  "SPP": "Stop Pedophiles", "FUS": "Fusion", "AJP": "Animal Justice", "LDP": "Libertarians"}
WA_POLL_COL = {"alp": "ALP", "lib": "Lib", "nat": "Nat", "grn": "Grn", "onp": "One", "others": "Oth", "oth": "Oth"}


def wa_party(name):
    pid = WA_PARTY.get(name.strip().lower())
    if pid is None:
        log("  unknown WA party '%s' - using 'Oth'" % name)
        pid = "Oth"
    return pid


def wa_results():
    """First preferences and the final two-candidate count for every district."""
    soup = wiki_html(WA_TERM["results_page"])
    seats = {}
    for t in soup.find_all("table"):
        hs = headings_for(t)
        if "results by electoral district" not in hs.get("h2", "").lower() or not hs.get("h3"):
            continue
        name = hs["h3"].strip()
        g = table_grid(t)
        k = next((i for i, r in enumerate(g) if r and r[0]["text"].lower().startswith("two-")), len(g))
        def votes(r):
            v = r[3]["text"].replace(",", "") if len(r) > 3 else ""
            return int(v) if v.isdigit() else None
        cands = [(wa_party(r[1]["text"]), r[2]["text"], votes(r)) for r in g[1:k]
                 if votes(r) is not None and not r[1]["text"].lower().startswith(("total", "informal", "turnout"))]
        final = [(wa_party(r[1]["text"]), votes(r)) for r in g[k + 1:] if votes(r) is not None][:2]
        if name in seats:
            continue
        seats[name] = {"cands": cands, "final": final}
    log("  %d districts" % len(seats))
    return seats


def wa_fit_flows(seats):
    """Estimate how each party's preferences split, from the 2025 two-candidate counts.
    For a seat that ended A v B: A's final = A's primary + sum(share_p x primary_p) over the others.
    Solved by least squares, shares kept between 0 and 1. Returns {party: {finalist: share}}."""
    import numpy as np
    from scipy.optimize import lsq_linear
    groups = ["Grn", "One", "Ind", "AC", "LCWA", "SFF", "Oth", "Lib", "Nat"]
    def grp(p):
        return p if p in groups else "Oth"
    rows, y = [], []
    for s in seats.values():
        f = [p for p, _ in s["final"]]
        if sorted(f) not in (["ALP", "Lib"], ["ALP", "Nat"]):
            continue
        tot = sum(v for _, _, v in s["cands"])
        alp = sum(v for p, _, v in s["cands"] if p == "ALP") / tot
        x = dict.fromkeys(groups, 0.0)
        for p, _, v in s["cands"]:
            if p in f:
                continue
            x[grp(p)] += v / tot
        rows.append([x[g] for g in groups])
        fin = dict(s["final"])
        y.append(fin["ALP"] / (fin["ALP"] + [v for p, v in fin.items() if p != "ALP"][0]) - alp)
    A, b = np.array(rows), np.array(y)
    used = A.sum(axis=0) > 0.05
    sol = lsq_linear(A[:, used], b, bounds=(0, 1))
    share = dict(zip([g for g, u in zip(groups, used) if u], sol.x))
    resid = A[:, used] @ sol.x - b
    log("  flow fit over %d seats, RMS error %.2f points" % (len(b), 100 * float(np.sqrt((resid ** 2).mean()))))
    for g in groups:
        if g not in share:
            share[g] = 0.5
    return {g: round(float(v), 3) for g, v in share.items()}


def write_wa_results(seats):
    key = WA_TERM["data_key"]
    first, names, elected, holder, mps = {}, {}, {}, {}, {}
    counts = {}
    for name, s in seats.items():
        sid = seat_id(name)
        tot = sum(v for _, _, v in s["cands"])
        seat, cand = {}, {}
        for p, cname, v in sorted(s["cands"], key=lambda c: -c[2]):
            base, n, pid = p, 1, p
            while pid in seat:
                n += 1
                pid = "%s%d" % (base, n)
            seat[pid] = round(100.0 * v / tot, 2)
            cand[pid] = cname
        first[sid], names[sid] = seat, cand
        if s["final"]:
            w = max(s["final"], key=lambda c: c[1])[0]
            elected[sid] = w
            counts[w] = counts.get(w, 0) + 1
    flows = wa_fit_flows(seats)
    # Preference table in the same shape as PrefFlows2022House: share of each party's preferences
    # going to each other party. Labor gets `share`, the Liberals and Nationals split the rest.
    table = {}
    for p, sh in flows.items():
        row = {"ALP": round(100 * sh, 1)}
        if p == "Lib":
            row["Nat"] = round(100 * (1 - sh), 1)
        elif p == "Nat":
            row["Lib"] = round(100 * (1 - sh), 1)
        else:
            row["Lib"] = row["Nat"] = round(100 * (1 - sh), 1)
        row["Grn"] = round(20 * sh, 1) if p != "Grn" else 0   # next choice when Labor and Lib/Nat are still both in
        table[p] = row
    table["ALP"] = {"Grn": 80.0, "Lib": 10.0, "Nat": 10.0, "Ind": 50.0, "One": 3.0}
    table["Oth"] = table.get("Oth", {"ALP": 50, "Lib": 50, "Nat": 50})
    for p in ("Ind", "LDP", "AJP", "SPP", "FUS"):
        table.setdefault(p, table["Oth"])
    p = os.path.join(WA, "Seats_W2025.js")
    with open(p, "w", encoding="utf-8") as f:
        f.write("// Generated by wikipull.py on %s from https://en.wikipedia.org/wiki/%s\n" % (
            dt.date.today().isoformat(), WA_TERM["results_page"]))
        f.write("// PrefFlowsWA2025 is estimated from the 2025 two-candidate counts (see wikipull.py wa_fit_flows):\n")
        f.write("// %s\n" % json.dumps(flows))
        f.write("var FirstPref = window.FirstPref || {};\nvar SeatData = window.SeatData || {};\n")
        f.write("FirstPref[%s] = %s;\n" % (json.dumps(key), json.dumps(first, indent=1)))
        f.write("SeatData[%s] = Object.assign(SeatData[%s] || {}, %s);\n" % (json.dumps(key), json.dumps(key), json.dumps(
            {"candidates": names, "elected": elected, "electedCount": counts,
             "state": {seat_id(n): "WA" for n in seats}, "names": {seat_id(n): n for n in seats},
             "election": WA_TERM["election"]}, ensure_ascii=False, indent=1)))
        f.write("var PrefFlowsWA2025 = %s;\n" % json.dumps(table, indent=1))
        f.write("var ExtraPartyNames = Object.assign(window.ExtraPartyNames || {}, %s);\n" % json.dumps(WA_PARTY_NAMES))
    log("wrote", p, "winners:", counts)
    return counts


def wa_members():
    soup = wiki_html(WA_TERM["members_page"])
    g = table_grid(soup.find_all("table")[0])
    hdr = [c["text"] for c in g[0]]
    i_d, i_p, i_n = hdr.index("District"), max(i for i, h in enumerate(hdr) if h == "Party"), hdr.index("Name")
    holder, mps = {}, {}
    for r in g[1:]:
        if len(r) <= max(i_d, i_p, i_n) or not r[i_d]["text"]:
            continue
        sid = seat_id(r[i_d]["text"])
        holder[sid] = wa_party(re.sub(r"\[.*?\]", "", r[i_p]["text"]))
        mps[sid] = r[i_n]["text"]
    log("  %d members" % len(holder))
    key = WA_TERM["data_key"]
    p = os.path.join(WA, "Members_W2025.js")
    with open(p, "w", encoding="utf-8") as f:
        f.write("// Generated by wikipull.py on %s from https://en.wikipedia.org/wiki/%s\n" % (
            dt.date.today().isoformat(), WA_TERM["members_page"]))
        f.write("var SeatData = window.SeatData || {};\n")
        f.write("SeatData[%s] = Object.assign(SeatData[%s] || {}, %s);\n" % (json.dumps(key), json.dumps(key), json.dumps(
            {"holder": holder, "mp": mps, "membersFetched": dt.date.today().isoformat()}, ensure_ascii=False, indent=1)))
    log("wrote", p)


def wa_polls():
    soup = wiki_html(WA_TERM["polls_page"])
    rows = []
    for t in soup.find_all("table"):
        hs = headings_for(t)
        if "voting intention" not in (hs.get("h3", "") + hs.get("h2", "")).lower():
            continue
        g = table_grid(t)
        hdr = [c for c in g if c and c[0]["th"] and c[0]["text"] == "Date"]
        if len(hdr) < 2:
            continue
        group, label = [c["text"].lower() for c in hdr[0]], [c["text"].lower() for c in hdr[1]]
        for r in g[len(hdr):]:
            if len(r) < len(label) or r[0]["th"]:
                continue
            prim, tpp, firm, sample, date = {}, {}, "", None, r[0]["text"]
            for i, c in enumerate(r):
                lab = label[i].rstrip(". ")
                if "firm" in lab:
                    firm = c["text"]
                elif "sample" in lab:
                    sample = int(num(c["text"])) if num(c["text"]) else None
                elif "primary" in group[i] and lab in WA_POLL_COL:
                    prim[WA_POLL_COL[lab]] = num(c["text"])
                elif "2pp" in group[i] and lab in ("alp", "lib"):
                    tpp[lab] = num(c["text"])
            election = "election" in firm.lower()
            d = parse_end_date(re.sub(r"(?i)\s*election.*$", "", date), None)
            if d is None:
                log("  skipping WA poll with unreadable date:", date)
                continue
            lap = None if prim.get("Lib") is None else round(prim["Lib"] + (prim.get("Nat") or 0), 2)
            rows.append([d.isoformat(), "Election" if election else re.sub(r"\s+", " ", firm).strip(), "", sample,
                         lap, prim.get("ALP"), prim.get("Grn"), prim.get("One"), None, prim.get("Oth"), None,
                         tpp.get("alp"), tpp.get("lib"), None, None, "", prim.get("Lib"), prim.get("Nat")])
    rows.sort(key=lambda r: (r[0], r[1] != "Election"), reverse=True)
    if not rows or rows[-1][1] != "Election":
        raise SystemExit("ERROR: no 2025 election row at the bottom of the WA polling table")
    for r in rows[:-1]:
        tot = sum(v or 0 for v in (r[4], r[5], r[6], r[7], r[9]))
        if not 95 <= tot <= 105:
            raise SystemExit("ERROR: WA poll %s %s adds up to %s%% - table layout may have changed" % (r[0], r[1], tot))
    key = WA_TERM["data_key"]
    p = os.path.join(WA, "Polls_W2025.js")
    meta = {"election": WA_TERM["election"], "government": "ALP", "fetched": dt.date.today().isoformat(),
            "source": "https://en.wikipedia.org/wiki/" + WA_TERM["polls_page"], "events": []}
    with open(p, "w", encoding="utf-8") as f:
        f.write("// Generated by wikipull.py on %s - same row layout as Polls_2025.js, LaP = Liberal + National,\n" % meta["fetched"])
        f.write("// plus [16] Liberal and [17] National on their own.\n")
        f.write("var PollTerms = window.PollTerms || {};\n")
        f.write("PollTerms[%s] = %s\n" % (json.dumps(key), json.dumps(meta)[:-1] + ', "rows": ['))
        f.write(",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in rows))
        f.write("\n]};\n")
    log("wrote", p, "(%d polls)" % (len(rows) - 1))


def wa_chamber(holders):
    """A simple semicircle seating plan, one circle per district (id = district), Labor on the left."""
    import math
    order = {"ALP": 0, "Grn": 1, "Ind": 2, "One": 3, "Nat": 4, "Lib": 5}
    seats = sorted(holders, key=lambda s: (order.get(holders[s], 2), s))
    rows, n = [12, 14, 16, 17], len(seats)
    pos = []
    for k, cnt in enumerate(rows):
        r = 60 + k * 22
        for j in range(cnt):
            a = math.pi * (1 - j / (cnt - 1))
            pos.append((a, 150 + r * math.cos(a), 150 - r * math.sin(a)))
    pos.sort(key=lambda p: -p[0])
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 180">']
    for sid, (_, x, y) in zip(seats, pos[:n]):
        out.append('<circle id="%s" cx="%.1f" cy="%.1f" r="8.5" fill="#ccc" stroke="#333" stroke-width="0.6"><title>%s</title></circle>'
                   % (sid, x, y, sid.replace("_", " ")))
    out.append('<text x="150" y="174" text-anchor="middle" font-size="11" font-family="sans-serif" fill="#888">59 seats, 30 for a majority</text></svg>')
    p = os.path.join(WA, "WA2025_Chamber.svg")
    open(p, "w", encoding="utf-8").write("\n".join(out))
    log("wrote", p)


# --------------------------------------------------------------------------------------------
# Maps: browsers won't let a page opened straight from disk (file://) read an .svg, but they will
# run a .js file, so keep a copy of each map wrapped in a script.
# --------------------------------------------------------------------------------------------
def write_maps(folders=None):
    if folders is None:   # every "<X> Parliament Mode" folder
        folders = [os.path.join(HERE, d) for d in sorted(os.listdir(HERE)) if d.endswith(" Parliament Mode") and os.path.isdir(os.path.join(HERE, d))]
    for folder, name in [(d, n) for d in folders for n in sorted(os.listdir(d))]:
        if not name.endswith(".svg") or name.startswith("2021_") or name.startswith("Western_"):
            continue
        text = open(os.path.join(folder, name), encoding="utf-8").read()
        p = os.path.join(folder, name + ".js")
        with open(p, "w", encoding="utf-8") as f:
            f.write("// Generated by wikipull.py maps from %s - edit the .svg and re-run instead.\n" % name)
            f.write("(window.SvgFiles = window.SvgFiles || {})[%s] = %s;\n" % (
                json.dumps(name), json.dumps(text, ensure_ascii=False)))
        log("wrote", p)


# --------------------------------------------------------------------------------------------
# CLI
# --------------------------------------------------------------------------------------------
def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    u = sub.add_parser("update", help="refresh polls + members for the current term")
    u.add_argument("--all", action="store_true", help="also archived terms and AEC seat results")
    for name in ("polls", "members", "seats"):
        s = sub.add_parser(name)
        s.add_argument("term", nargs="?", default=CURRENT_TERM, choices=sorted(TERMS))
        s.add_argument("--file", help="read a saved HTML/CSV file instead of downloading")
        s.add_argument("--json", action="store_true", help="print JSON to stdout instead of writing .js files")
    wa = sub.add_parser("wa", help="Western Australia: polls + current MLAs (--all: 2025 results, flows, chamber)")
    wa.add_argument("--all", action="store_true")
    sub.add_parser("maps", help="rebuild the .svg.js copies of the maps (run after editing an .svg)")
    stp = sub.add_parser("state", help="the other states and territories: same as statepull.py (try: state list)")
    stp.add_argument("args", nargs=argparse.REMAINDER)
    t = sub.add_parser("table", help="list or dump any Wikipedia table")
    t.add_argument("page")
    t.add_argument("--list", action="store_true")
    t.add_argument("--index", type=int)
    t.add_argument("--csv", help="output CSV path (default: stdout)")
    t.add_argument("--file", help="read a saved HTML file instead of downloading")
    a = ap.parse_args(argv)

    if a.cmd == "table":
        soup = wiki_html(a.page, a.file)
        if a.list or a.index is None:
            for i, n, hs, hdr in list_tables(soup):
                print("[%d] %d rows  %s\n      %s" % (i, n, hs, hdr))
            return
        g = table_grid(soup.find_all("table")[a.index])
        out = open(a.csv, "w", newline="", encoding="utf-8") if a.csv else sys.stdout
        w = csv.writer(out)
        for r in g:
            w.writerow([c["text"] for c in r])
        if a.csv:
            out.close(); log("wrote", a.csv)
        return

    if a.cmd == "wa":
        log("== WA polls"); wa_polls()
        log("== WA members"); wa_members()
        if a.all:
            log("== WA results"); write_wa_results(wa_results())
            holders = re.search(r'"holder": (\{.*?\})', open(os.path.join(WA, "Members_W2025.js"), encoding="utf-8").read(), re.S)
            wa_chamber(json.loads(holders.group(1)))
        return

    if a.cmd == "maps":
        write_maps()
        return

    if a.cmd == "state":
        import statepull
        statepull.main(a.args or ["list"])
        return

    if a.cmd == "update":
        terms = sorted(TERMS) if a.all else [CURRENT_TERM]
        for k in terms:
            log("== polls", k); write_polls(k, pull_polls(k))
        log("== members", CURRENT_TERM); write_members(CURRENT_TERM, pull_members(CURRENT_TERM))
        if a.all:
            log("== seats", CURRENT_TERM); write_seats(CURRENT_TERM, pull_seats(CURRENT_TERM))
        return

    fn = {"polls": pull_polls, "members": pull_members, "seats": pull_seats}[a.cmd]
    data = fn(a.term, a.file)
    if a.json:
        print(json.dumps(data, indent=1, ensure_ascii=False))
        return
    {"polls": write_polls, "members": write_members, "seats": write_seats}[a.cmd](a.term, data)


if __name__ == "__main__":
    main()
