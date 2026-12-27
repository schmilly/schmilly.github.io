// Custom preference flows for every party (the "Preference Flows" window) and the graphical
// count-by-count view of how preferences are distributed in the selected seat.
(function () {
  var COAL = window.CoalitionLabel || "Coalition";
  var GROUPS = [
    { id: "ALP", name: "Labor", rep: "ALP", color: "ALP" },
    { id: "Coal", name: COAL, rep: "Lib", color: "Lib" },
    { id: "Grn", name: "Greens", rep: "Grn", color: "Grn" },
    { id: "One", name: "One Nation", rep: "One", color: "One" },
    { id: "Ind", name: "Independents", rep: "Ind", color: "Ind" },
    { id: "Oth", name: "Others", rep: "Oth", color: "Oth" }
  ];
  var COAL_IDS = ["Lib", "LNP", "Nat", "CLP", "LaP"], IND_IDS = ["Ind", "IND", "CSA"];

  // Which group a candidate's party belongs to
  window.FlowGroup = function (pid) {
    var b = baseParty(pid);
    if (b === "ALP" || b === "Grn" || b === "One") { return b; }
    if (COAL_IDS.indexOf(b) >= 0) { return "Coal"; }
    if (IND_IDS.indexOf(b) >= 0) { return "Ind"; }
    return "Oth";
  };
  window.CustomFlows = {};   // from group -> {to group: share in %}, only for rows set to custom
  window.CustomFlowRow = function (pid) {
    var w = CustomFlows[FlowGroup(pid)];
    return w ? { __custom: true, w: w } : null;
  };

  // Starting values: the page's own flow data, added up by group and scaled to 100
  function defaults(g) {
    var row = lookupCI(PrefFlows2022House, g.rep) || lookupCI(PrefFlows2022House, (FlowAlias || {})[g.rep]) || PrefFlows2022House.Oth || {};
    var out = {};
    GROUPS.forEach(function (t) { out[t.id] = 0; });
    Object.keys(row).forEach(function (k) {
      var v = Number(row[k]) || 0, t = FlowGroup(k);
      if (t === g.id && t !== "Coal") { return; }   // can't give preferences to yourself
      out[t] += v;
    });
    if (g.id === "Coal") {   // use the One Nation slider for the Coalition row
      var rest = 0;
      GROUPS.forEach(function (t) { if (t.id !== "One") { rest += out[t.id]; } });
      var keep = 100 - CoalitionToOneNation;
      GROUPS.forEach(function (t) { out[t.id] = t.id === "One" ? CoalitionToOneNation : (rest ? out[t.id] / rest * keep : 0); });
    }
    var tot = GROUPS.reduce(function (s, t) { return s + out[t.id]; }, 0) || 1;
    GROUPS.forEach(function (t) { out[t.id] = Math.round(out[t.id] / tot * 1000) / 10; });
    return out;
  }

  function status() {
    var bits = [], n = Object.keys(CustomFlows).length, fs = window.FlowSettings || {};
    if (fs.model === "vote") { bits.push("split by vote"); } else if (fs.model === "even") { bits.push("split evenly"); }
    if (n && fs.model === "tables") { bits.push(n + " part" + (n === 1 ? "y" : "ies") + " custom"); }
    if (fs.exhaust) { bits.push(fs.exhaust + "% exhaust"); }
    bits.push(COAL + " to One Nation " + CoalitionToOneNation + "%");
    if (fs.partner !== null && fs.partner !== undefined) { bits.push("partner " + fs.partner + "%"); }
    return "Preferences: " + (bits.length === 1 && !fs.exhaust ? "the page's flow tables, " : "") + bits.join(", ");
  }
  function refresh() {
    if (window.ParliamentRendered) { renderParliment(ElectorateList, DataYear); } else { UpdatePollBar(); }
    var b = document.getElementById("FlowsStatus");
    if (b) { b.textContent = status(); }
  }
  window.RefreshFlows = refresh;
  document.addEventListener("DOMContentLoaded", function () { var b = document.getElementById("FlowsStatus"); if (b) { b.textContent = status(); } });

  function settingsHTML() {
    var seatFlows = window.DivisonPrefrences2022House && Object.keys(DivisonPrefrences2022House).length;
    return '<fieldset class="flow-settings"><legend>How preferences move when a candidate is knocked out</legend>' +
      '<div class="flow-models">' +
      '<label><input type="radio" name="FlowModel" value="tables"> Flow tables <small>(each party&#39;s usual split, plus your custom rows below)</small></label>' +
      '<label><input type="radio" name="FlowModel" value="vote"> In proportion to the vote <small>(of the candidates still in the count)</small></label>' +
      '<label><input type="radio" name="FlowModel" value="even"> Evenly <small>(an equal share to each candidate left)</small></label></div>' +
      '<label class="flow-slider">Ballots that stop (exhaust) at each count: <b id="FlowExhaustValue"></b>' +
      '<input type="range" id="FlowExhaust" min="0" max="80" step="1"><small>0% under full preferential voting; NSW has optional preferential, so a lot stop.</small></label>' +
      '<label class="flow-slider">' + COAL + ' preferences going to One Nation: <b id="OneNationFlowValue"></b>' +
      '<input type="range" id="OneNationFlow" min="0" max="100" step="1"><small>Used when a ' + COAL + ' candidate is knocked out and One Nation is still in the count. <a href="#" data-sources>Where does 70% come from?</a></small></label>' +
      '<label class="flow-slider"><span><input type="checkbox" id="PartnerOn"> Set the share between Coalition partners (Liberal &harr; National): <b id="PartnerValue"></b></span>' +
      '<input type="range" id="PartnerShare" min="0" max="100" step="1"><small>Off: the flow tables decide. Only matters where both run.</small></label>' +
      (seatFlows ? '<label><input type="checkbox" id="SeatFlowsOn"> Use each seat&#39;s own 2022 flows where there are some (otherwise the national ones)</label>' : '') +
      '<p><button type="button" class="xp-btn" data-reset-settings>Reset these settings</button></p></fieldset>' +
      '<details id="FlowSources" class="flow-sources"><summary>Where does 70% come from?</summary><small>It&#39;s an estimate. Published figures:<ul>' +
      '<li>83% of Nationals voters in Hunter, 2025 (<a href="https://antonygreen.com.au/statistics-on-preference-flows-between-the-coalition-and-one-nation/" target="_blank" rel="noopener">Antony Green</a>)</li>' +
      '<li>75.6% in the 2025 Senate count (<a href="https://theconversation.com/one-nation-surges-into-second-place-in-two-polls-but-labor-remains-well-ahead-after-preferences-274104" target="_blank" rel="noopener">Kevin Bonham, via The Conversation</a>)</li>' +
      '<li>About two thirds at the 2026 SA election (<a href="https://www.tallyroom.com.au/64676" target="_blank" rel="noopener">Tally Room</a>)</li>' +
      '<li>73-75% in two seats at the 2026 Victorian election (<a href="https://www.tallyroom.com.au/69399" target="_blank" rel="noopener">Tally Room</a>)</li>' +
      '<li>61% inner metro, 68% outer metro, 71% rural in DemosAU&#39;s 2026 polling (<a href="https://acestrategies.au/polling/federal/mrp-july-2026/" target="_blank" rel="noopener">ACE Strategies</a>)</li>' +
      '</ul></small></details>';
  }
  function fillSettings() {
    var fs = FlowSettings;
    dlg.querySelectorAll('input[name="FlowModel"]').forEach(function (r) { r.checked = r.value === fs.model; });
    dlg.querySelector("#FlowExhaust").value = fs.exhaust || 0;
    dlg.querySelector("#FlowExhaustValue").textContent = (fs.exhaust || 0) + "%";
    dlg.querySelector("#OneNationFlow").value = CoalitionToOneNation;
    dlg.querySelector("#OneNationFlowValue").textContent = CoalitionToOneNation + "%";
    var on = fs.partner !== null && fs.partner !== undefined;
    dlg.querySelector("#PartnerOn").checked = on;
    dlg.querySelector("#PartnerShare").disabled = !on;
    dlg.querySelector("#PartnerShare").value = on ? fs.partner : 85;
    dlg.querySelector("#PartnerValue").textContent = on ? fs.partner + "%" : "flow tables";
    var sf = dlg.querySelector("#SeatFlowsOn");
    if (sf) { sf.checked = fs.seatFlows !== false; }
    dlg.querySelector(".flows-table").classList.toggle("is-off", fs.model !== "tables");
  }
  function settingsChanged(t) {
    var fs = FlowSettings;
    if (t.name === "FlowModel") { fs.model = t.value; }
    else if (t.id === "FlowExhaust") { fs.exhaust = Number(t.value); }
    else if (t.id === "OneNationFlow") { CoalitionToOneNation = Number(t.value); }
    else if (t.id === "PartnerOn") { fs.partner = t.checked ? Number(dlg.querySelector("#PartnerShare").value) : null; }
    else if (t.id === "PartnerShare") { fs.partner = Number(t.value); }
    else if (t.id === "SeatFlowsOn") { fs.seatFlows = t.checked; }
    else { return false; }
    fillSettings(); fill(); refresh();
    return true;
  }

  // ---- The window
  var dlg;
  function build() {
    dlg = document.createElement("dialog");
    dlg.className = "window dialog95 flows-dialog";
    dlg.setAttribute("aria-label", "Preference flows");
    var head = "<tr><th>When this party is knocked out</th><th>Custom</th>" +
      GROUPS.map(function (t) { return "<th class='num'><span class='seat-swatch' style='background:" + partyColor(t.color) + "'></span>" + t.name + "</th>"; }).join("") +
      "<th class='num'>Total</th><th></th></tr>";
    var body = GROUPS.map(function (g) {
      return "<tr data-from='" + g.id + "'><th scope='row'><span class='seat-swatch' style='background:" + partyColor(g.color) + "'></span>" + g.name + "</th>" +
        "<td><input type='checkbox' class='flow-custom' aria-label='Custom flows for " + g.name + "'></td>" +
        GROUPS.map(function (t) {
          return "<td class='num'><input type='number' class='flow-cell' data-to='" + t.id + "' min='0' max='100' step='1' aria-label='" +
            g.name + " preferences to " + t.name + " (%)'" + (t.id === g.id && g.id !== "Coal" ? " disabled" : "") + "></td>";
        }).join("") +
        "<td class='num flow-total'></td><td><button type='button' class='xp-btn flow-fix' title='Scale the row so it adds to 100%'>Fix</button></td></tr>";
    }).join("");
    dlg.innerHTML = '<div class="title-bar flows-drag"><span>Preference Flows</span><div class="title-controls">' +
      '<button class="btn-close" aria-label="Close" data-close></button></div></div>' +
      '<div class="window-body">' + settingsHTML() +
      '<h3 class="sub-title">Flow tables</h3><p>Where each party&#39;s preferences go when its candidate is knocked out, as a share of its votes (each row adds to 100%). ' +
      'Tick <b>Custom</b> to use your own numbers; unticked rows use the page&#39;s data. If a party isn&#39;t in the count, its share is split among the others.</p>' +
      '<div class="flows-scroll"><table class="flows-table">' + head + body + '</table></div>' +
      '<p class="dlg-buttons"><button type="button" class="xp-btn" data-reset>Reset all</button> <button type="button" class="xp-btn xp-primary" data-close>Close</button></p></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener("click", function (e) {
      if (e.target.closest("[data-close]")) { dlg.close(); return; }
      if (e.target.closest("[data-reset]")) { CustomFlows = window.CustomFlows = {}; fill(); refresh(); return; }
      if (e.target.closest("[data-reset-settings]")) {
        Object.assign(FlowSettings, JSON.parse(JSON.stringify(FlowSettingsDefault)));
        CoalitionToOneNation = CoalitionToOneNationDefault;
        fillSettings(); fill(); refresh(); return;
      }
      if (e.target.closest("[data-sources]")) { e.preventDefault(); var d = dlg.querySelector("#FlowSources"); d.open = true; d.scrollIntoView({ block: "nearest" }); return; }
      var fix = e.target.closest(".flow-fix");
      if (fix) {
        var tr = fix.closest("tr"), from = tr.dataset.from;
        if (!CustomFlows[from]) { tr.querySelector(".flow-custom").click(); }
        var w = CustomFlows[from], tot = GROUPS.reduce(function (s, t) { return s + (w[t.id] || 0); }, 0);
        if (tot > 0) { GROUPS.forEach(function (t) { w[t.id] = Math.round((w[t.id] || 0) / tot * 1000) / 10; }); }
        fill(); refresh();
      }
    });
    dlg.addEventListener("input", function (e) {
      if (e.target.type === "range") { settingsChanged(e.target); }
    });
    dlg.addEventListener("change", function (e) {
      if (settingsChanged(e.target)) { return; }
      var tr = e.target.closest("tr[data-from]");
      if (!tr) { return; }
      var from = tr.dataset.from;
      if (e.target.classList.contains("flow-custom")) {
        if (e.target.checked) { CustomFlows[from] = read(tr); } else { delete CustomFlows[from]; }
      } else if (e.target.classList.contains("flow-cell")) {
        if (!CustomFlows[from]) { tr.querySelector(".flow-custom").checked = true; }
        CustomFlows[from] = read(tr);
      }
      fill(); refresh();
    });
    // drag the window by its title bar
    var bar = dlg.querySelector(".flows-drag");
    bar.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button")) { return; }
      var r = dlg.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      bar.setPointerCapture(e.pointerId);
      var move = function (ev) { dlg.style.margin = "0"; dlg.style.left = (ev.clientX - dx) + "px"; dlg.style.top = (ev.clientY - dy) + "px"; };
      var up = function () { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); };
      bar.addEventListener("pointermove", move); bar.addEventListener("pointerup", up);
    });
  }
  function read(tr) {
    var w = {};
    tr.querySelectorAll(".flow-cell").forEach(function (i) { w[i.dataset.to] = i.disabled ? 0 : Math.max(0, Number(i.value) || 0); });
    return w;
  }
  function fill() {
    dlg.querySelectorAll("tr[data-from]").forEach(function (tr) {
      var from = tr.dataset.from, custom = !!CustomFlows[from];
      var vals = custom ? CustomFlows[from] : defaults(GROUPS.filter(function (g) { return g.id === from; })[0]);
      tr.querySelector(".flow-custom").checked = custom;
      tr.classList.toggle("is-custom", custom);
      var tot = 0;
      tr.querySelectorAll(".flow-cell").forEach(function (i) {
        var v = i.disabled ? 0 : (vals[i.dataset.to] || 0);
        i.value = i.disabled ? "" : Math.round(v * 10) / 10;
        tot += v;
      });
      var cell = tr.querySelector(".flow-total");
      cell.textContent = Math.round(tot * 10) / 10 + "%";
      cell.classList.toggle("bad", Math.abs(tot - 100) > 0.6);
    });
  }
  window.OpenFlowEditor = function () {
    if (!dlg) { build(); }
    fillSettings();
    fill();
    if (!dlg.open) { dlg.show(); }
    dlg.querySelector('input[name="FlowModel"]:checked').focus();
  };
  window.OpenFlowSources = function () {
    OpenFlowEditor();
    var d = dlg.querySelector("#FlowSources");
    d.open = true;
    d.scrollIntoView({ block: "nearest" });
  };
  if (window.MenuActions) { MenuActions["flow-editor"] = OpenFlowEditor; }

  // ---- Graphical count-by-count view
  window.ShowVote = function (box) {
    var v = document.getElementById("FlowSteps");
    if (v) { v.hidden = !box.checked; }
  };
  var lastSteps = null, lastWinner = "";
  function darkFill(c) {
    c = String(c || "").replace("#", "");
    if (c.length === 3) { c = c.replace(/./g, "$&$&"); }
    if (!/^[0-9a-f]{6}/i.test(c)) { return false; }
    var n = [0, 2, 4].map(function (i) { var v = parseInt(c.substr(i, 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2] < 0.3;
  }
  // opts (Hare-Clark, MultiMember.js): {line: quota %, lineLabel: "Quota"}; a step with .elected = index
  // is a party reaching the quota (its surplus moves on) rather than one being knocked out
  window.DrawFlowSteps = function (steps, winner, opts) {
    lastSteps = steps; lastWinner = winner;
    opts = opts || {};
    var line = opts.line || 50, lineLabel = opts.lineLabel || "50%";
    var box = document.getElementById("FlowStepsChart");
    if (!box || !steps) { return; }
    var html = "";
    steps.forEach(function (s, n) {
      var final = s.out < 0;
      html += "<div class='count-row" + (final ? " final" : "") + "'><span class='count-label'>" + (final ? "Final" : "Count " + (n + 1)) + "</span><div class='count-bar'>";
      s.data.forEach(function (v, k) {
        var out = k === s.out && s.elected === undefined, won = k === s.elected;
        var gain = n > 0 && steps[n - 1].gain ? steps[n - 1].gain[steps[n - 1].ids.indexOf(s.ids[k]) ] || 0 : 0;
        html += "<span class='count-seg" + (out ? " out" : "") + (won ? " won" : "") + "' style='width:" + Math.max(0, v).toFixed(2) + "%;background:" + s.colors[k] + "' title='" +
          s.labels[k].replace(/'/g, "&#39;") + ": " + v.toFixed(1) + "%" + (gain > 0.05 ? " (+" + gain.toFixed(1) + " from the last count)" : "") + (out ? " - knocked out" : "") + (won ? " - elected" : "") + "'>" +
          (v >= 7 ? "<span class='count-text" + (darkFill(s.colors[k]) ? " on-dark" : "") + "'>" + v.toFixed(1) + "</span>" : "") + "</span>";
      });
      html += "<span class='count-half' style='left:" + line.toFixed(2) + "%' title='" + lineLabel + "'></span></div></div>";
      if (!final && s.elected !== undefined) {
        var moved = s.gain.map(function (g, k) { return [g, k]; }).filter(function (x) { return x[0] > 0.05; })
          .sort(function (a, b) { return b[0] - a[0]; }).slice(0, 4)
          .map(function (x) { return "<span class='count-chip' style='border-color:" + s.colors[x[1]] + "'>" + s.labels[x[1]] + " +" + x[0].toFixed(1) + "</span>"; });
        html += "<div class='count-note'><b>" + s.labels[s.elected] + "</b> reaches the quota: <b>elected</b>" +
          (moved.length ? ", surplus to " + moved.join(" ") : "") + "</div>";
      } else if (!final) {
        var flows = s.gain.map(function (g, k) { return [g, k]; }).filter(function (x) { return x[0] > 0.05; })
          .sort(function (a, b) { return b[0] - a[0]; }).slice(0, 4)
          .map(function (x) { return "<span class='count-chip' style='border-color:" + s.colors[x[1]] + "'>" + s.labels[x[1]] + " +" + x[0].toFixed(1) + "</span>"; });
        html += "<div class='count-note'><b>" + s.labels[s.out] + "</b> (" + s.data[s.out].toFixed(1) + "%) knocked out: " + (flows.join(" ") || "no preferences") + "</div>";
      }
    });
    html += "<div class='count-winner'>" + (opts.winnerLabel || "Winner") + ": <b>" + winner + "</b></div>";
    box.innerHTML = html;
  };
  window.PlayFlowSteps = function () {
    var rows = document.querySelectorAll("#FlowStepsChart .count-row, #FlowStepsChart .count-note, #FlowStepsChart .count-winner");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rows.forEach(function (r) { r.classList.add("pending"); });
    rows.forEach(function (r, i) { setTimeout(function () { r.classList.remove("pending"); }, reduce ? 0 : 120 + i * 260); });
  };
  document.addEventListener("DOMContentLoaded", function () {
    var box = document.getElementById("checkbox-2");
    if (box) { ShowVote(box); }
  });
})();
