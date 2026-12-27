#!/usr/bin/env python3
"""
build_pages.py - builds the Political Tool's pages from one layout.

    python3 build_pages.py            # every Parliament page + the home screen (index.html), and syncs shared/
    python3 build_pages.py --sync     # just copy menu.js / menubar.css / icons.css from the site root into shared/

Writes:
    index.html                              home screen: the clickable map of Australia (uses Australia.svg)
    Fed Parliament Mode/Parliament.html     federal House of Representatives
    WA Parliament Mode/Parliament.html      ...and one per state and territory (folders from statepull.py)

The pages share their scripts: the engine lives in "Fed Parliament Mode/", each state folder only has its own
data (Seats_/Members_/Polls_<key>.js, StateConfig.js, the map and the chamber). Change the layout here, not in
the generated .html files, then run this script again.

shared/ holds copies of the site's window chrome (menu bar, icons) so this folder also works on its own, e.g. as
the Schmilly-Political-Tool repo. In the full site they're copied from the site root each time this runs.
"""
import json
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
SITE_HOME = "https://schmilly.github.io/"

# --------------------------------------------------------------------------------------------
# The parliaments, in the order they appear in the menus and on the home screen
# --------------------------------------------------------------------------------------------
FED_DATA = ["FirstPref.js", "Seats_2025.js", "Members_2025.js", "Polls_2022.js", "Polls_2025.js", "PrefFlowData.js", "ElectorateFlows.js"]
PARLIAMENTS = [
    {"code": "FED", "name": "Federal", "long": "Federal House of Representatives", "folder": "Fed Parliament Mode",
     "icon": "parliament", "query": "?map=2025", "seats": 150, "election": "2025", "key": "M2025",
     "datasets": [("M2025", "2025 Election (current term)"), ("M2024", "2024 Redistribution (notional 2022 results, 2022-25 polls)"),
                  ("M2022", "2022 Election (2022-25 polls)")],
     "data": FED_DATA, "config": None, "coalition": "Coalition",
     "flows": "Preference flows: 2022 House of Reps flows by division (AEC), with national flows as a fallback."},
    {"code": "NSW", "name": "New South Wales", "folder": "NSW Parliament Mode", "icon": "map", "coalition": "Lib + Nat"},
    {"code": "VIC", "name": "Victoria", "folder": "VIC Parliament Mode", "icon": "map", "coalition": "Lib + Nat"},
    {"code": "QLD", "name": "Queensland", "folder": "QLD Parliament Mode", "icon": "map", "coalition": "LNP"},
    {"code": "WA", "name": "Western Australia", "long": "WA Legislative Assembly", "folder": "WA Parliament Mode",
     "icon": "swan", "seats": 59, "election": "2025", "key": "W2025", "datasets": [("W2025", "2025 WA Election (current term)")],
     "data": ["Seats_W2025.js", "Members_W2025.js", "Polls_W2025.js"], "config": "WAConfig.js", "coalition": "Lib + Nat",
     "flows": "Preference flows: estimated from the 2025 WA two-candidate counts."},
    {"code": "SA", "name": "South Australia", "folder": "SA Parliament Mode", "icon": "map", "coalition": "Liberal"},
    {"code": "TAS", "name": "Tasmania", "folder": "TAS Parliament Mode", "icon": "map", "coalition": "Liberal"},
    {"code": "ACT", "name": "Australian Capital Territory", "short": "ACT", "folder": "ACT Parliament Mode", "icon": "map", "coalition": "Liberal"},
    {"code": "NT", "name": "Northern Territory", "short": "NT", "folder": "NT Parliament Mode", "icon": "map", "coalition": "CLP"},
]


def fill_states():
    """Take election, dataset key and seat count for each state from statepull.py and its data files."""
    import statepull
    for p in PARLIAMENTS:
        st = statepull.STATES.get(p["code"])
        if not st:
            continue
        key = st["key"]
        p.update({"long": "%s %s" % (st["name"] if p["code"] not in ("ACT", "NT") else p["code"], st["house"]),
                  "election": st["election"][:4], "key": key, "query": "",
                  "datasets": [(key, "%s %s election (current term)" % (st["election"][:4], p.get("short", p["code"])))],
                  "data": ["Seats_%s.js" % key, "Members_%s.js" % key, "Polls_%s.js" % key], "config": "StateConfig.js",
                  "multi": bool(st.get("magnitude")),
                  "flows": ("Hare-Clark: %d members per electorate, counted by quota. " % st["magnitude"] if st.get("magnitude") else "") +
                           "Preference flows: estimated from the %s two-party counts%s." % (st["election"][:4], "" if not st.get("magnitude") else " (defaults)")})
        seats = os.path.join(HERE, p["folder"], "Seats_%s.js" % key)
        if os.path.exists(seats):
            m = re.search(r'"electedCount": (\{.*?\})', open(seats, encoding="utf-8").read(), re.S)
            p["seats"] = sum(json.loads(m.group(1)).values()) if m else None
        p["available"] = os.path.exists(seats)
    for p in PARLIAMENTS:
        p.setdefault("available", True)


def href(p, frm="mode"):
    base = "../" if frm == "mode" else ""
    return base + p["folder"].replace(" ", "%20") + "/Parliament.html" + p.get("query", "")


# --------------------------------------------------------------------------------------------
# Window chrome (same look as the site's front page: ../shared/menu.js drives it)
# --------------------------------------------------------------------------------------------
def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def strip(t):
    return re.sub("<[^>]+>", "", t).replace("...", "").strip()


def ico(i):
    return '<span class="mi-icon" aria-hidden="true"><span class="ico ico-%s"></span></span>' % i


def key(k):
    return '<span class="mi-key" aria-hidden="true">%s</span>' % k if k else ""


def link(i, label, url, k=""):
    return '<li role="none"><a class="menu-item" role="menuitem" href="%s">%s<span class="mi-label">%s</span>%s</a></li>' % (url, ico(i), label, key(k))


def act(i, label, a, k=""):
    return '<li role="none"><button class="menu-item" role="menuitem" data-action="%s">%s<span class="mi-label">%s</span>%s</button></li>' % (a, ico(i), label, key(k))


def dis(i, label, k=""):
    return '<li role="none"><button class="menu-item" role="menuitem" aria-disabled="true">%s<span class="mi-label">%s</span>%s</button></li>' % (ico(i), label, key(k))


def check(label, a, on=False, toggle=False):
    attr = 'data-toggle="%s"' % a if toggle else 'data-action="%s"' % a
    return ('<li role="none"><button class="menu-item" role="menuitemcheckbox" aria-checked="%s" %s><span class="mi-icon mi-check" '
            'aria-hidden="true"></span><span class="mi-label">%s</span></button></li>' % (str(on).lower(), attr, label))


def radio(label, a, on=False):
    return ('<li role="none"><button class="menu-item" role="menuitemradio" aria-checked="%s" data-action="%s"><span class="mi-icon '
            'mi-radio" aria-hidden="true"></span><span class="mi-label">%s</span></button></li>' % (str(on).lower(), a, label))


def sub(i, label, items):
    return ('<li class="has-sub" role="none"><button class="menu-item" role="menuitem" aria-haspopup="true" aria-expanded="false">%s'
            '<span class="mi-label">%s</span><span class="mi-arrow" aria-hidden="true">&#9654;</span></button><ul class="menu submenu" '
            'role="menu" aria-label="%s">%s</ul></li>' % (ico(i), label, strip(label), "".join(items)))


SEP = '<li class="menu-sep" role="separator"></li>'


def menubar(menus):
    out = ['    <nav class="menubar" aria-label="Site menu">', '      <span class="menubar-grip" aria-hidden="true"></span>',
           '      <ul class="menubar-list" role="menubar">']
    for lab, items, extra in menus:
        aria = extra.get("aria", strip(lab))
        out.append('        <li class="menubar-entry" role="none">\n          <button class="menu-top" role="menuitem" aria-haspopup="true" '
                   'aria-expanded="false" aria-label="%s">%s</button>\n          <ul class="menu" role="menu" aria-label="%s"%s>%s</ul>\n        </li>'
                   % (aria, lab, aria, " data-window-list" if extra.get("windows") else "", "".join(items)))
    out += ["      </ul>", "    </nav>"]
    return "\n".join(out)


def toolbar(groups, theme=True):
    out = ['    <div class="toolbar" id="toolbar" role="toolbar" aria-label="Quick links">', '      <span class="menubar-grip" aria-hidden="true"></span>']
    for gi, g in enumerate(groups):
        if gi:
            out.append('      <span class="tb-sep" aria-hidden="true"></span>')
        out.append('      <div class="tb-group">')
        for b in g:
            i, lab, target = b[:3]
            text = '<span class="tb-text">%s</span>' % lab if len(b) > 3 and b[3] else ""
            cur = ' aria-current="page"' if len(b) > 4 and b[4] else ""
            if target.startswith("action:"):
                out.append('        <button class="tb-btn" type="button" data-action="%s" title="%s" aria-label="%s"><span class="ico ico-%s" aria-hidden="true"></span>%s</button>'
                           % (target[7:], lab, lab, i, text))
            else:
                out.append('        <a class="tb-btn" href="%s" title="%s" aria-label="%s"%s><span class="ico ico-%s" aria-hidden="true"></span>%s</a>' % (target, lab, lab, cur, i, text))
        out.append("      </div>")
    if theme:
        out.append('      <button class="tb-btn" type="button" data-action="theme-toggle" title="Switch to light mode" aria-label="Switch between dark and light mode"><span class="ico ico-sun" aria-hidden="true"></span></button>')
    out.append('      <button class="tb-btn tb-pin" type="button" data-action="pin" aria-pressed="true" title="Unpin the toolbar" aria-label="Pin the toolbar to the top of the window"><span class="ico ico-pin" aria-hidden="true"></span></button>')
    out.append("    </div>")
    return "\n".join(out)


def titlebar(title, icon, close_label):
    return '''    <div class="app-titlebar">
      <img src="%s" alt="" class="app-icon" width="16" height="16">
      <span class="app-title">%s</span>
      <div class="title-controls">
        <button class="btn-min" data-action="app-min" title="Minimise" aria-label="Minimise (jump to the top)"></button>
        <button class="btn-exp" data-action="fullscreen" title="Maximise" aria-label="Maximise (full screen)"></button>
        <button class="btn-close" data-action="app-close" title="Close" aria-label="%s"></button>
      </div>
    </div>''' % (icon, title, close_label)


def view_menu(extra=()):
    return [check("<u>T</u>oolbar", "toolbar", True, toggle=True), check("<u>P</u>in toolbar to the top", "pin", True), SEP,
            radio("<u>D</u>ark mode", "theme-dark", True), radio("Li<u>g</u>ht mode", "theme-light"), SEP,
            act("zoomin", "Zoom <u>i</u>n", "zoom-in", "Ctrl++"), act("zoomout", "Zoom <u>o</u>ut", "zoom-out", "Ctrl+-"),
            act("actualsize", "<u>A</u>ctual size", "zoom-reset", "Ctrl+0"), SEP, act("monitor", "<u>F</u>ull screen", "fullscreen", "F11")] + list(extra)


def parliament_items(cur, frm="mode"):
    items = [link("home", "Political Tool <u>h</u>ome", "../index.html" if frm == "mode" else "index.html"), SEP]
    for p in PARLIAMENTS:
        if p.get("available"):
            label = p["name"] if p["code"] != cur else "<b>%s</b>" % p["name"]
            items.append(link(p["icon"], label, href(p, frm)))
    items += [SEP, link("chart", "Net <u>2</u>PP chart", ("../" if frm == "mode" else "") + "2PP.html")]
    return items


def mode_chrome(p):
    cur = p["code"]
    data_items = [sub("map", "<u>M</u>ap and vote data", [radio(esc(lab), "map-" + k, i == 0) for i, (k, lab) in enumerate(p["datasets"])]), SEP,
                  act("bars", "Use the <u>l</u>atest poll", "latest-poll"), act("ballot", "Use the <u>e</u>lection result (no swing)", "election-poll"), SEP,
                  dis("refresh", "<u>R</u>efresh data (run wikipull.py / statepull.py)")]
    menus = [
        ("<u>F</u>ile", [link("home", "Political Tool <u>h</u>ome", "../index.html"), link("chart", "<u>C</u>ompare polling across the years", "../2PP.html"),
                         link("globe", "Schmilly Systems <u>w</u>ebsite", SITE_HOME), SEP, dis("save", "<u>S</u>ave", "Ctrl+S"),
                         act("print", "<u>P</u>rint...", "print", "Ctrl+P"), SEP, link("door", "E<u>x</u>it", "../index.html")], {}),
        ("<u>E</u>dit", [dis("undo", "<u>U</u>ndo", "Ctrl+Z"), act("copy", "<u>C</u>opy page link", "copy-link", "Ctrl+C"), dis("paste", "<u>P</u>aste", "Ctrl+V"),
                         SEP, act("find", "<u>F</u>ind...", "find", "Ctrl+F")], {}),
        ("<u>V</u>iew", view_menu([SEP, check("Show the count, <u>s</u>tep by step", "check:checkbox-2"),
                                   check("<u>G</u>roup votes under 2%", "check:checkbox-1", True)]), {}),
        ("<u>D</u>ata", data_items, {}),
        ("<u>T</u>ools", [act("parliament", "<u>P</u>redict every seat", "render", "F5"), act("palette", "Show <u>c</u>urrent members", "reset-colours"), SEP,
                          check("Use a <u>c</u>ustom swing", "check:checkbox-3"), check("<u>P</u>roportional swing (scale each seat&#39;s vote)", "check:terms"),
                          check("Swing from <u>0</u> (new candidates where a party didn&#39;t run)", "check:SwingFromZero", True), SEP,
                          act("people", "Preference <u>f</u>lows...", "flow-editor"), act("undo", "Reset preferences to One Nation to <u>7</u>0%", "reset-flow")], {}),
        ("<u>P</u>arliament", parliament_items(cur), {}),
        ("<u>W</u>indow", [], {"windows": True}),
        ("<u>H</u>elp", [act("info", "<u>A</u>bout this tool...", "about-tool", "F1"), act("books", "<u>W</u>here does 70% come from?", "flow-sources"),
                         act("bug", "<u>K</u>nown bugs", "bugs"), SEP,
                         link("mail", "<u>R</u>eport a bug...", "mailto:schmilly@proton.me?subject=Political%20Tool%20bug")], {}),
        ("?", [act("bulb", "<u>T</u>ip of the Day...", "tip"), act("keyboard", "<u>K</u>eyboard shortcuts...", "shortcuts"), SEP,
               act("info", "<u>A</u>bout Schmilly Systems...", "about")], {"aria": "Question mark menu"}),
    ]
    tb = [[("home", "Political Tool home", "../index.html"), ("print", "Print", "action:print"), ("copy", "Copy page link", "action:copy-link")],
          [("parliament", "Predict every seat", "action:render", True), ("palette", "Show current members", "action:reset-colours"),
           ("bars", "Use the latest poll", "action:latest-poll"), ("people", "Preference flows", "action:flow-editor")],
          [("chart", "Net 2PP chart", "../2PP.html")]]
    return ('  <!-- APP CHROME: title bar, menu bar (../shared/menu.js) and toolbar -->\n  <header class="app-chrome">\n%s\n%s\n%s\n  </header>'
            % (titlebar("Schmilly's Political Tool - %s" % p["long"], "../Icon.svg", "Close and go back to the Political Tool home screen"),
               menubar(menus), toolbar(tb)))


# --------------------------------------------------------------------------------------------
# Parliament page body
# --------------------------------------------------------------------------------------------
I = lambda n: '<span class="ico ico-%s" aria-hidden="true"></span>' % n


def panel(icon, title, body, area, pid=""):
    return '''      <section class="panel" data-area="%s"%s>
        <h2 class="panel-title">%s %s</h2>
        <div class="panel-body">
%s
        </div>
      </section>''' % (area, ' id="%s"' % pid if pid else "", I(icon), title, body)


def swing_rows(p):
    rows = []
    names = [("LaP", p["coalition"]), ("ALP", "Labor"), ("Grn", "Greens"), ("One", "One Nation"), ("UAP", "UAP / ToP"), ("Oth", "Other")]
    for g, name in names:
        rows.append('''            <div class="swing-row">
              <span class="swing-swatch" id="{g}swinglabel"></span>
              <span class="swing-name" id="{g}swingname">{name}</span>
              <div class="swing-track" data-group="{g}" title="Drag to set a custom swing"><span class="swing-zero"></span><span class="swing-bar"></span></div>
              <span class="swing-input" id="{g}Swing"><input autocomplete="off" onchange="ChangeCustomSwing(this)" type="number" value="0.00" step="0.10" readonly aria-label="{name} swing in percentage points"></span>
              <span class="swing-unit">pts</span>
              <span class="swing-new" id="{g}SwingNew"></span>
              <button type="button" class="swing-lock" data-group="{g}" aria-pressed="false" title="Lock {name}&#39;s swing" aria-label="Lock {name}&#39;s swing"><span class="ico ico-unlock" aria-hidden="true"></span></button>
            </div>'''.format(g=g, name=esc(name)))
    return "\n".join(rows)


def parl_tabs(cur):
    out = []
    for p in PARLIAMENTS:
        if not p.get("available"):
            continue
        lab = p.get("short", p["code"]) if p["code"] != "FED" else "Federal"
        out.append('<a class="parl-tab" href="%s"%s title="%s">%s</a>' % (href(p), ' aria-current="page"' if p["code"] == cur else "", esc(p["long"]), lab))
    return "\n              ".join(out)


def mode_body(p):
    fed = p["code"] == "FED"
    year = p["election"]
    multi = p.get("multi")
    maps = "\n".join('                <li><a href="#" onclick="SetMap(\'%s\');return false;">%s</a></li>' % (k, esc(lab)) for k, lab in p["datasets"])
    header = '''    <section class="panel tool-header">
      <div class="panel-body">
        <div class="tool-header-grid">
          <div class="tool-heading">
            <h1>{h1}</h1>
            <p class="hint">Pick a poll or set your own swing, then click a seat on the map or in the chamber. <a href="../index.html">All parliaments</a> &middot; <a href="../2PP.html">Polling across the years</a></p>
          </div>
          <nav class="parl-tabs" aria-label="Parliaments">
              {tabs}
          </nav>
          <div class="tool-data">
            <label class="field-label">Map and vote data</label>
            <details id="MapDropDown" class="dropdown">
              <summary role="button" class="secondary"><span id="CurrentMap">{cur}</span></summary>
              <ul>
{maps}
              </ul>
            </details>
            <small id="HolderNote"></small>
            <small class="tool-notes">{flows} {coal} to One Nation is an estimate you can change. <span id="PollSource"></span></small>
          </div>
        </div>
      </div>
    </section>'''.format(h1="Schmilly's Political Tool" + ("" if fed else ": " + p["name"]), tabs=parl_tabs(p["code"]),
                         cur=esc(p["datasets"][0][1].replace(" (current term)", "")), maps=maps, flows=p["flows"],
                         coal="Coalition" if fed else esc(p["coalition"]))
    mapp = panel("map", "Map", '''          <div id="topcontainer" class="map-box">
            <object id="container1"></object>
          </div>
          <div class="btn-row-xp">
            <button class="xp-btn" onclick="MapZoom(1)" title="Zoom in">{zi} Zoom in</button>
            <button class="xp-btn" onclick="MapZoom(0)" title="Zoom out">{zo} Zoom out</button>
            <button class="xp-btn" onclick="MapZoom(-1)" title="Reset zoom">{za} Reset</button>
            <small class="hint">{inset}</small>
          </div>'''.format(zi=I("zoomin"), zo=I("zoomout"), za=I("actualsize"),
                            inset="" if fed or p["code"] in ("TAS", "ACT", "WA") else "The box on the right is the capital city, drawn bigger."), "map")
    chamber = panel("parliament", "Parliament", '''          <div class="btn-row-xp">
            <button class="xp-btn xp-primary" onclick="renderParliment(ElectorateList,DataYear)">{ip} Predict every seat</button>
            <button class="xp-btn" onclick="SetupSVG(ElectorateList,true,DataYear);SetupSVG(ElectorateList,false,DataYear);ShowCurrentComposition()">{pal} Show current members</button>
          </div>
          <small id="SeatCountTitle"></small>
          <div class="parl-split">
            <object id="container2"></object>
            <details class="seat-list" open>
              <summary>Seats by party</summary>
              <table id="SeatCount"></table>
            </details>
          </div>'''.format(ip=I("parliament"), pal=I("palette")), "parl")
    who = "Members" if multi else "MP"
    seat = panel("info", "Electorate", '''          <table class="seat-facts">
            <tr><td colspan="3"><b>Electorate:</b> <span id="ElcName">None selected</span></td></tr>
            <tr>
              <td><b>State/Territory</b><br><span id="ElcState"></span></td>
              <td><b>{who}</b><br><span id="ElcMoP"></span></td>
              <td><b>{party}</b><br><span id="ElcPrtyIcon">&#9632;</span> <span id="ElcPrty"></span></td>
            </tr>
          </table>
          <h3 class="sub-title">Primary vote, <span class="baseYear">{y}</span> election</h3>
          <div class="bar-box"><canvas height="60%" width="100%" id="PrimaryVote"></canvas></div>
          <h3 class="sub-title">Predicted primary vote <small>(after the swing since <span class="baseYear">{y}</span>)</small></h3>
          <label class="check-label" for="checkbox-1"><input type="checkbox" id="checkbox-1" name="checkbox-1" checked onchange="UpdatePollBar()"> Group votes under 2%</label>
          <div class="bar-box"><canvas height="60%" width="100%" id="PredictedSeatPrimaryVote"></canvas></div>
          <h3 class="sub-title">{after} <abbr data-tooltip="Swing plus estimated preference flows - a rough guide">(Beta)</abbr></h3>
          <div id="FinalVoteBox">
            <div class="final-box"><canvas height="100%" width="100%" id="PredictedWinner"></canvas></div>
          </div>
          <p class="winner-line">{wl}: <kbd id="Winner">_</kbd></p>
          <label class="check-label" for="checkbox-2"><input type="checkbox" id="checkbox-2" name="checkbox-2" onchange="ShowVote(this)"> Show the count, step by step</label>
          <div id="FlowSteps" class="flow-steps" hidden>
            <div class="flow-steps-head"><b>{how}</b>
              <button type="button" class="xp-btn" onclick="PlayFlowSteps()">{film} Play</button></div>
            <div id="FlowStepsChart"></div>
            <details class="flow-steps-text"><summary><small>As text</small></summary><div id="PrefHistory"></div></details>
          </div>'''.format(who=who, party="Most members" if multi else "Party", y=year, film=I("film"),
                           after="Predicted members (share of the electorate&#39;s seats)" if multi else "Predicted result after preferences",
                           wl="Predicted members" if multi else "Predicted winner",
                           how="How the count fills the seats" if multi else "How preferences flow"), "seat")
    polls = panel("chart", "Polls", '''          <div class="poll-chart"><canvas id="SmoothCircle"></canvas></div>
          <small class="hint">Net 2PP in each poll (Labor lead in points), with a 100 day rolling average. Click a dot to use that poll.</small>''', "polls")
    swing = panel("bars", "Poll and swing", '''          <table class="poll-facts">
            <tr><th>Poll date</th><th>Pollster</th><th>Net 2PP: Labor lead (points)</th></tr>
            <tr><td><b id="SelectPollDate">-</b></td><td><b id="PllPollster">-</b></td><td><b id="Pll2PP">-</b></td></tr>
          </table>
          <label class="field-label" for="PollSelect">Pick a poll (or click a dot on the chart)</label>
          <select id="PollSelect" onchange="SelectPoll(this.value)"></select>
          <h3 class="sub-title">Poll primary vote</h3>
          <div class="bar-box"><canvas height="50%" width="100%" id="PollGPrimaryVote"></canvas></div>

          <fieldset id="SwingPanel" class="swing-panel">
            <legend>Swing since the <span class="baseYear">{y}</span> election, in percentage points</legend>
            <label class="check-label" for="checkbox-3"><input type="checkbox" id="checkbox-3" name="checkbox-3" onchange="CustomSwingToggle(this)"> Use a custom swing</label> <small class="hint">Type a number or drag a bar. Until you tick this, the poll swing is shown greyed out.</small>
            <div class="swing-row swing-scale-row" aria-hidden="true"><span></span><span></span><div class="swing-scale" title="The bars&#39; scale grows to fit the biggest swing"><span id="SwingScaleLo">&minus;15</span><span>0</span><span id="SwingScaleHi">+15</span></div></div>
{rows}
            <p id="SwingOverNote" class="swing-warn" role="status" hidden></p>
            <div class="swing-split-pick">
              <label for="SplitPick">Give its own swing:</label>
              <select id="SplitPick" title="Parties normally counted in Other, with their vote at the election"></select>
              <button id="SplitAdd" type="button" class="xp-btn" title="Take this party out of Other and set its swing separately">{people} Add</button>
              <small class="hint">Takes a party normally counted in Other and gives it its own row. Other&#39;s swing is shared between them by vote, and the party then swings evenly across the {where} (so a strong local independent no longer takes most of Other&#39;s swing in their seat). Press &times; to put it back.</small>
            </div>
            <div class="swing-foot">
              <label class="check-label" for="LiveSwing" title="As you drag or type, the other unlocked parties balance out and the predictions update straight away"><input type="checkbox" id="LiveSwing"> Live mode</label>
              <span class="swing-total"><abbr data-tooltip="0 means votes only move between the parties listed. Any other total is scaled out in every seat.">Net total</abbr> <span id="SwingSum" class="valid">0.00</span></span>
            </div>
            <p id="SwingSumNote" class="swing-note" hidden></p>
            <label class="check-label" for="SwingFromZero" title="On: a party with a positive swing also picks up votes in seats it didn&#39;t contest last time (a new candidate). Off: its swing only applies where it ran."><input type="checkbox" id="SwingFromZero" checked onchange="SetSwingFromZero(this.checked)"> Swing from 0: parties gaining votes stand new candidates in seats they didn&#39;t contest</label>
            <div class="btn-row-xp">
              <button id="FixSwing" type="button" class="xp-btn" title="Make the total 0 by spreading the difference across the unlocked parties, in proportion to their vote">{wrench} Fix swing</button>
              <button id="ResetSwing" type="button" class="xp-btn" title="Set every unlocked party back to 0">{undo} Clear swing</button>
              <button id="ApplySwing" class="xp-btn xp-primary" onclick="UpdatePollBar()">{tick} Update this seat</button>
            </div>
          </fieldset>
          <label class="check-label switch-row" for="terms">
            <abbr data-tooltip="Uniform swing: add the swing to every seat, e.g. 30% + 2 points = 32%">Uniform swing</abbr>
            <input type="checkbox" role="switch" id="terms" name="terms" onchange="SwingModeChanged(this)">
            <abbr data-tooltip="Proportional swing: scale each seat&#39;s vote by the party&#39;s overall change, e.g. 30% to 33% is 10% more, so a seat&#39;s 40% becomes 44%">Proportional swing</abbr>
          </label>

          <div class="flow-line">
            <small id="FlowsStatus">Preferences: the page&#39;s flow tables</small>
            <button class="xp-btn xp-primary" onclick="OpenFlowEditor()">{people} Preference flows and settings...</button>
          </div>
'''.format(y=year, rows=swing_rows(p), people=I("people"), wrench=I("wrench"), undo=I("undo"), tick=I("check"),
                           coal="Coalition" if fed else esc(p["coalition"]), where="country" if fed else "state" if p["code"] not in ("ACT", "NT") else "territory"), "swing")
    other = " &middot; ".join('<a href="%s">%s</a>' % (href(q), q["name"]) for q in PARLIAMENTS if q["code"] != p["code"] and q.get("available"))
    info = '''      <section class="panel info-panel" data-area="info">
        <h2 class="panel-title">{help} Information</h2>
        <div class="panel-body">
          <div class="tab-strip" role="tablist" aria-label="Information">
            <button type="button" role="tab" id="tab-about" aria-controls="InfoAbout" aria-selected="true">{help} About</button>
            <button type="button" role="tab" id="tab-bugs" aria-controls="InfoBugs" aria-selected="false">{bug} Known bugs</button>
            <button type="button" role="tab" id="tab-msgs" aria-controls="InfoMessages" aria-selected="false">{mon} Messages</button>
          </div>
          <div class="tab-page" id="InfoAbout" role="tabpanel" aria-labelledby="tab-about">
            <p>Pick a poll or set your own swing, and see what it could mean seat by seat. Each seat&#39;s primary vote starts from the election
              picked at the top, then moves by the swing and is counted with preferences{mm}. Map colours show who holds each seat.
              Data is refreshed with <code>{cmd}</code>.</p>
            <p><b>Swings</b> are in percentage points: a party going from 30% to 32% is a 2 point swing. With a <b>uniform swing</b> every
              seat moves by the same number of points; a <b>proportional swing</b> scales each seat&#39;s vote by the party&#39;s overall change instead.</p>
            <p><b>Net 2PP</b> is Labor&#39;s two-party-preferred vote minus its opponent&#39;s, in points: 53.5% to 46.5% is a net 2PP of +7 points.
              <b>Preference shares</b>, like the One Nation slider, are percentages: 70% means 70 out of every 100 of those preferences.</p>
            <p>Please send bugs or ideas to <a href="mailto:schmilly@proton.me">schmilly@proton.me</a>.</p>
            <p><small>Other parliaments: {other} &middot; <a href="../2PP.html">Polling average chart</a></small></p>
          </div>
          <div class="tab-page" id="InfoBugs" role="tabpanel" aria-labelledby="tab-bugs" hidden><div id="BugReportText"></div></div>
          <div class="tab-page" id="InfoMessages" role="tabpanel" aria-labelledby="tab-msgs" hidden><code class="code" id="Console"></code></div>
        </div>
      </section>'''.format(help=I("help"), bug=I("bug"), mon=I("monitor"), other=other,
                            cmd="python3 wikipull.py update" if fed else "python3 wikipull.py wa" if p["code"] == "WA" else "python3 statepull.py data %s" % p["code"],
                            mm=" (Hare-Clark: each electorate elects several members by quota)" if multi else "")
    return '''  <main class="tool-page">
{header}
    <div class="tool-grid">
{mapp}
{chamber}
{seat}
{swing}
{polls}
{info}
    </div>
  </main>'''.format(header=header, mapp=mapp, chamber=chamber, seat=seat, swing=swing, polls=polls, info=info)


def mode_scripts(p):
    fed = p["code"] == "FED"
    eng = "./" if fed else "../Fed Parliament Mode/"
    data = "\n".join('<script src="./%s"></script>' % f for f in p["data"])
    cfg = '\n<script src="./%s"></script>' % p["config"] if p.get("config") else ""
    engine = "\n".join('<script src="%s%s"></script>' % (eng, f) for f in
                       ["ParliamentFunc.js", "SVGFunctions.js", "PollChartInteraction.js", "PrefFlowProcess.js", "renderParl.js", "CustomSwing.js"])
    multi = '\n<script src="../MultiMember.js"></script>' if p.get("multi") else ""
    return '''<script src="https://cdn.jsdelivr.net/npm/chart.js@4"></script>
<script src="https://cdn.jsdelivr.net/npm/hammerjs@2.0.8/hammer.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-zoom@2.0.1/dist/chartjs-plugin-zoom.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/chartjs-plugin-annotation/3.0.1/chartjs-plugin-annotation.min.js" integrity="sha512-Hn1w6YiiFw6p6S2lXv6yKeqTk0PLVzeCwWY9n32beuPjQ5HLcvz5l2QsP+KilEr1ws37rCTw3bZpvfvVIeTh0Q==" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/showdown/2.1.0/showdown.min.js"></script>
<script src="../ChartStyle.js"></script>
<script>
var TwoPPBool = false;
var CustomSwing = false;
var DataYear = "{key}";
var Filelist = ["{year}"];
var ConsoleLog = document.getElementById("Console");
var Colors = [];
var DataSets = [];
var RawData = [];
var mixedChart, ChartData, SelectedPoll, SelectedPollPos, PollTermInfo, BaselineCount;
window.SiteRoot = "../";   /* the close button goes back to the Political Tool home screen */
</script>
<script src="{eng}ParliamentData.js"></script>
{data}
<script src="{eng}Datasets.js"></script>{cfg}
<script src="../2PPFunctions.js"></script>
<script src="../AdvanceMode.js"></script>
{engine}{multi}
<script src="../ReadBugList.js"></script>
<script>
  document.getElementById("checkbox-2").checked = false;
  document.getElementById("checkbox-3").checked = false;
  document.getElementById("terms").checked = false;

  FirstPrefData = CreateHorConfig();
  BarsFirstPref = new Chart(document.getElementById("PrimaryVote"), FirstPrefData);
  PollPrefData = CreateHorConfig();
  PollBarFirstPref = new Chart(document.getElementById("PollGPrimaryVote"), PollPrefData);
  PredictedPrimData = CreateHorConfig();
  BarPredictedPref = new Chart(document.getElementById("PredictedSeatPrimaryVote"), PredictedPrimData);
  PredictFinal = CreateHorConfig();
  FinalPredictPref = new Chart(document.getElementById("PredictedWinner"), PredictFinal);

  for (const key of Object.keys(Swing)) {{
    document.getElementById(key + "swinglabel").style.backgroundColor = PartyColor[key];
  }}
  SetMap(StartDataset());
</script>
<script src="../SwingBars.js"></script>
<script src="../ToolMenu.js"></script>
<script src="../FlowEditor.js"></script>
<script src="../shared/menu.js"></script>'''.format(key=p["key"], year=p["election"], eng=eng, data=data, cfg=cfg, engine=engine, multi=multi)


HEAD = '''<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8" />
    <script>try {{ document.documentElement.dataset.theme = localStorage.getItem("toolTheme") || "dark"; }} catch (e) {{ document.documentElement.dataset.theme = "dark"; }}</script>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>{title}</title>
    <meta name="description" content="{desc}" />
    <link rel="icon" href="{up}Icon.svg" type="image/svg+xml">
    <link href="{up}styles.css" rel="stylesheet">
    <link rel="stylesheet" href="{up}custom.pico.min.css"/>
    <link rel="stylesheet" href="{up}shared/menubar.css">
    <link rel="stylesheet" href="{up}shared/icons.css">
    <link rel="stylesheet" href="{up}tool.css">
  </head>
'''
GENERATED = "<!-- Generated by build_pages.py - edit that, not this file -->\n"


def mode_page(p):
    head = HEAD.format(title="Schmilly's Political Tool: %s" % p["long"], up="../",
                       desc="%s polls and seat-by-seat predictions for the %s" % (p["name"] if p["code"] != "FED" else "Federal", p["long"]))
    return (head.replace("<!DOCTYPE html>\n", "<!DOCTYPE html>\n" + GENERATED, 1) + '  <body class="tool">\n' + mode_chrome(p) + "\n" +
            mode_body(p) + "\n" + mode_scripts(p) + "\n</body>\n</html>\n")


# --------------------------------------------------------------------------------------------
# Home screen: the map of Australia
# --------------------------------------------------------------------------------------------
def home_page():
    svg = open(os.path.join(HERE, "Australia.svg"), encoding="utf-8").read()
    svg = re.sub(r"<!--.*?-->", "", svg, flags=re.S)
    by = {p["code"]: p for p in PARLIAMENTS}
    # each state shape becomes a link to its Parliament Mode
    def state_link(m):
        code = m.group(1)
        p = by.get(code)
        return ('<a href="%s" class="state-link" data-code="%s" aria-label="%s">%s</a>' %
                (href(p, "home"), code, esc(p["long"]), m.group(0))) if p and p.get("available") else m.group(0)
    svg = re.sub(r'<path id="([A-Z]+)" class="state"[^>]*/>', state_link, svg)
    svg = re.sub(r'<text class="state-label" data-for="([A-Z]+)"', r'<text class="state-label" data-for="\1" pointer-events="none"', svg)
    cards = []
    for p in PARLIAMENTS:
        if not p.get("available"):
            continue
        seats = "%s seats" % p["seats"] if p.get("seats") else ""
        cards.append('''        <a class="parl-card" href="{h}" data-code="{c}">
          <span class="parl-card-icon">{ic}</span>
          <span class="parl-card-name">{n}</span>
          <span class="parl-card-meta">{house}<br>{y} election &middot; {s}{mm}</span>
        </a>'''.format(h=href(p, "home"), c=p["code"], ic=I(p["icon"]), n=esc(p["name"]), house=esc(p["long"]), y=p["election"], s=seats,
                       mm=" &middot; Hare-Clark" if p.get("multi") else ""))
    menus = [
        ("<u>F</u>ile", [link("globe", "Schmilly Systems <u>w</u>ebsite", SITE_HOME), SEP, act("print", "<u>P</u>rint...", "print", "Ctrl+P"), SEP,
                         act("door", "E<u>x</u>it", "app-close")], {}),
        ("<u>E</u>dit", [dis("undo", "<u>U</u>ndo", "Ctrl+Z"), act("copy", "<u>C</u>opy page link", "copy-link", "Ctrl+C"), SEP, act("find", "<u>F</u>ind...", "find", "Ctrl+F")], {}),
        ("<u>V</u>iew", view_menu(), {}),
        ("<u>P</u>arliament", parliament_items(None, "home")[2:], {}),
        ("<u>W</u>indow", [], {"windows": True}),
        ("<u>H</u>elp", [link("mail", "<u>R</u>eport a bug...", "mailto:schmilly@proton.me?subject=Political%20Tool%20bug"), SEP,
                         act("info", "<u>A</u>bout Schmilly Systems...", "about")], {}),
        ("?", [act("bulb", "<u>T</u>ip of the Day...", "tip"), act("keyboard", "<u>K</u>eyboard shortcuts...", "shortcuts")], {"aria": "Question mark menu"}),
    ]
    tb = [[("globe", "Schmilly Systems website", SITE_HOME), ("print", "Print", "action:print"), ("copy", "Copy page link", "action:copy-link")],
          [(p["icon"], p["name"], href(p, "home")) for p in PARLIAMENTS if p.get("available")],
          [("chart", "Net 2PP chart", "2PP.html", True)]]
    chrome = ('  <header class="app-chrome">\n%s\n%s\n%s\n  </header>' %
              (titlebar("Schmilly's Political Tool", "Icon.svg", "Close and go back to the Schmilly Systems front page"), menubar(menus), toolbar(tb)))
    head = HEAD.format(title="Schmilly's Political Tool", up="",
                       desc="Polls, swings and seat-by-seat predictions for every Australian parliament: federal, states and territories")
    return (head.replace("<!DOCTYPE html>\n", "<!DOCTYPE html>\n" + GENERATED, 1) + '  <body class="tool tool-home">\n' + chrome + '''
  <main class="tool-page home-page">
    <section class="panel tool-header">
      <div class="panel-body">
        <h1>Schmilly&#39;s Political Tool</h1>
        <p class="hint">Polls, swings and seat-by-seat predictions for every Australian parliament. Pick one on the map, or from the list.</p>
      </div>
    </section>
    <div class="home-grid">
      <section class="panel home-map-panel">
        <h2 class="panel-title">{mapi} Pick a parliament</h2>
        <div class="panel-body">
          <div class="home-map">
            {svg}
          </div>
          <div class="home-map-foot">
            <a class="xp-btn xp-primary" href="{fed}">{pi} Federal Parliament (all of Australia)</a>
            <small id="HomeHover" class="hint" aria-live="polite">Hover over a state or territory.</small>
          </div>
        </div>
      </section>
      <section class="panel home-list-panel">
        <h2 class="panel-title">{pi} Parliaments</h2>
        <div class="panel-body parl-cards">
{cards}
        </div>
      </section>
      <section class="panel home-about">
        <h2 class="panel-title">{help} About</h2>
        <div class="panel-body">
          <p>Each Parliament Mode starts from that parliament&#39;s last election, seat by seat. Pick a poll (or set your own swing) and
            the tool moves every seat&#39;s primary vote, counts preferences and fills the chamber. Tasmania and the ACT elect several members per
            electorate (Hare-Clark), so their seats are shared out by quota.</p>
          <p>Data: election results, members and polls from Wikipedia (which takes them from each electoral commission), pulled with
            <code>wikipull.py</code> and <code>statepull.py</code>. State maps: Digital Atlas of Australia (Administrative Boundaries &copy; Geoscape
            Australia, CC BY 4.0) and the Queensland Government (CC BY 4.0); WA map: PoliticsMaps, Wikimedia Commons (CC BY-SA 4.0).</p>
          <p><a href="2PP.html">Net 2PP polling chart</a> &middot; <a href="https://github.com/schmilly/Schmilly-Political-Tool">Source on GitHub</a> &middot;
            <a href="mailto:schmilly@proton.me">schmilly@proton.me</a></p>
        </div>
      </section>
    </div>
  </main>
<script>
  // close button: back to the Schmilly Systems front page (the site root when this folder is part of it)
  window.SiteRoot = /\\/2PP(%20| )Net\\//.test(location.pathname) || location.protocol === "file:" ? "../" : "{site}";
  (function () {{
    var hover = document.getElementById("HomeHover");
    document.querySelectorAll(".state-link, .parl-card").forEach(function (a) {{
      var code = a.dataset.code;
      function on() {{
        document.querySelectorAll('[data-code="' + code + '"]').forEach(function (x) {{ x.classList.add("is-hover"); }});
        var t = a.getAttribute("aria-label") || a.querySelector(".parl-card-name").textContent;
        hover.textContent = t;
      }}
      function off() {{ document.querySelectorAll('[data-code="' + code + '"]').forEach(function (x) {{ x.classList.remove("is-hover"); }}); }}
      a.addEventListener("mouseenter", on); a.addEventListener("focus", on);
      a.addEventListener("mouseleave", off); a.addEventListener("blur", off);
    }});
  }})();
</script>
<script src="./ToolMenu.js"></script>
<script src="./shared/menu.js"></script>
</body>
</html>
'''.format(mapi=I("map"), pi=I("parliament"), help=I("help"), svg=svg.replace("\n", "\n            "), cards="\n".join(cards),
           fed=href(PARLIAMENTS[0], "home"), site=SITE_HOME))


# --------------------------------------------------------------------------------------------
def sync_shared():
    """Copy the site's window chrome into shared/, so this folder also works on its own."""
    os.makedirs(os.path.join(HERE, "shared"), exist_ok=True)
    root = os.path.dirname(HERE)
    copied = []
    for f in ("menu.js", "menubar.css", "icons.css"):
        src = os.path.join(root, f)
        dst = os.path.join(HERE, "shared", f)
        if os.path.exists(src):
            if not os.path.exists(dst) or open(src, "rb").read() != open(dst, "rb").read():
                shutil.copyfile(src, dst)
                copied.append(f)
        elif not os.path.exists(dst):
            print("WARNING: shared/%s is missing and there's no site copy to take it from" % f)
    print("shared/: %s" % ("updated " + ", ".join(copied) if copied else "up to date"))


def patch_2pp():
    """2PP.html isn't generated, but its Parliament menu lists the parliaments: keep that up to date."""
    p = os.path.join(HERE, "2PP.html")
    t = open(p, encoding="utf-8").read()
    t2 = re.sub(r'(<ul class="menu" role="menu" aria-label="Parliament">).*?(</ul>\s*</li>)',
                lambda m: m.group(1) + "".join(parliament_items(None, "home")) + m.group(2), t, count=1, flags=re.S)
    t2 = t2.replace('href="../index.html"', 'href="index.html"').replace(
        'Back to the <a href="Fed%20Parliament%20Mode/Parliament.html?map=2025">Political Tool</a>', 'Back to the <a href="index.html">Political Tool</a>')
    if t2 != t:
        open(p, "w", encoding="utf-8").write(t2)
        print("updated 2PP.html menus")


def main():
    sync_shared()
    if "--sync" in sys.argv:
        return
    fill_states()
    for p in PARLIAMENTS:
        if not p.get("available"):
            print("skipping %s: no data yet (python3 statepull.py data %s)" % (p["code"], p["code"]))
            continue
        out = os.path.join(HERE, p["folder"], "Parliament.html")
        open(out, "w", encoding="utf-8").write(mode_page(p))
        print("wrote", os.path.relpath(out, HERE))
    patch_2pp()
    if os.path.exists(os.path.join(HERE, "Australia.svg")):
        open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(home_page())
        print("wrote index.html")
    else:
        print("no Australia.svg yet (python3 statepull.py australia) - skipped index.html")


if __name__ == "__main__":
    main()
