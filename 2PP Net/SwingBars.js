// Draws the swing for each party as a bar (centre line = no swing) next to its % box, and lets you
// drag a bar to set a custom swing. Greyed out unless Custom swing is ticked.
(function () {
  // Percentage points at each end of the bar. It grows to fit the biggest swing (15, 20, 30 ... 100 points),
  // but never while a bar is being dragged: drag to the end, let go, and the scale steps up so you can drag further.
  var STEPS = [50, 60, 80, 100], RANGE = 50, dragging = false;
  function groups() { return Array.prototype.slice.call(document.querySelectorAll(".swing-track")); }
  function fitRange(SwingList) {
    if (dragging) { return; }
    var big = 0;
    Object.keys(SwingList).forEach(function (g) { big = Math.max(big, Math.abs(Number(SwingList[g]) || 0)); });
    var r = STEPS[STEPS.length - 1];
    for (var i = 0; i < STEPS.length; i++) { if (big < STEPS[i] * 0.95) { r = STEPS[i]; break; } }
    RANGE = r;
    var lo = document.getElementById("SwingScaleLo"), hi = document.getElementById("SwingScaleHi");
    if (lo) { lo.textContent = "\u2212" + r; hi.textContent = "+" + r; }
  }

  window.RenderSwingBars = function (SwingList) {
    SwingList = SwingList || window.Swing || {};
    fitRange(SwingList);
    var overs = [];
    groups().forEach(function (track) {
      var g = track.dataset.group, v = Number(SwingList[g]) || 0;
      var bar = track.querySelector(".swing-bar");
      var w = Math.min(Math.abs(v), RANGE) / RANGE * 50;
      bar.style.width = w + "%";
      bar.style.left = (v < 0 ? 50 - w : 50) + "%";
      bar.style.background = (window.PartyColor || {})[g] || "#888";
      var row = track.closest(".swing-row");
      var merged = !window.CustomSwing && (window.SwingMerged || []).indexOf(g) >= 0;
      row.classList.toggle("is-merged", merged);
      var out = document.getElementById(g + "SwingNew");
      var base = (window.NationalBase || {})[g];
      // a party can't lose more votes than it had: the rest of its swing does nothing
      var over = !merged && base !== undefined && v < 0 && base + v < -0.05;
      row.classList.toggle("is-over", over);
      if (over) { overs.push((document.getElementById(g + "swingname") || {}).textContent + " (" + base.toFixed(1) + "% at the election)"); }
      if (out) {
        out.textContent = merged ? "in Other" :
          (base !== undefined && (base > 0 || v !== 0) ? "\u2192 " + Math.max(0, base + v).toFixed(1) + "% of vote" : "");
        out.title = over ? "This party only had " + base.toFixed(1) + "% at the election, so it can't lose " + Math.abs(v).toFixed(1) +
          " points: it drops to 0% and the rest of the swing does nothing" : "";
      }
    });
    var warn = document.getElementById("SwingOverNote");
    if (warn) {
      warn.hidden = !overs.length;
      warn.textContent = overs.length ? "\u26a0 More than a party had: " + overs.join(", ") +
        ". It drops to 0% and the rest of its swing does nothing. A proportional swing can't go below 0 either, but shrinks small parties more gently." : "";
    }
  };

  window.SetSwingPanelState = function () {
    var on = !!window.CustomSwing;
    var panel = document.getElementById("SwingPanel");
    if (panel) { panel.classList.toggle("is-custom", on); }
    document.querySelectorAll("#SwingPanel .swing-input input").forEach(function (i) {
      var g = i.parentElement.id.split("Swing")[0];
      i.readOnly = !on || isLocked(g); i.tabIndex = on ? 0 : -1;
    });
    ["ApplySwing", "FixSwing", "ResetSwing", "LiveSwing"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.disabled = !on; }
    });
    RenderSwingBars();
  };

  // ---- Locks, Fix swing and live mode
  var locked = {};
  function isLocked(g) { return !!locked[g]; }
  function swingGroups() { return groups().map(function (t) { return t.dataset.group; }); }
  function sync() {
    UpdateSwingTable(Swing);   // writes the inputs, the total and the bars
  }
  var rendering = false;
  function refreshPredictions() {
    if (rendering) { return; }
    rendering = true;
    requestAnimationFrame(function () {
      rendering = false;
      UpdatePollBar();
      if (window.ParliamentRendered) { renderParliment(ElectorateList, DataYear); }
    });
  }
  // Spread the total over the unlocked parties (except `keep`), in proportion to their national vote
  function balance(keep) {
    var gs = swingGroups().filter(function (g) { return !isLocked(g) && g !== keep; });
    var total = swingGroups().reduce(function (s, g) { return s + (Number(Swing[g]) || 0); }, 0);
    if (!gs.length || Math.abs(total) < 0.005) { return false; }
    var w = gs.map(function (g) { return Math.max(0.5, (window.NationalBase || {})[g] || 0); });
    var W = w.reduce(function (a, b) { return a + b; }, 0);
    gs.forEach(function (g, k) { Swing[g] = Math.round(((Number(Swing[g]) || 0) - total * w[k] / W) * 100) / 100; });
    // put any rounding left over on the biggest unlocked party
    var left = swingGroups().reduce(function (s, g) { return s + Swing[g]; }, 0);
    var big = gs[w.indexOf(Math.max.apply(null, w))];
    Swing[big] = Math.round((Swing[big] - left) * 100) / 100;
    return true;
  }
  window.FixSwingTotal = function () {
    if (!window.CustomSwing) { return; }
    if (balance(null)) { sync(); refreshPredictions(); }
  };
  window.ClearCustomSwing = function () {
    if (!window.CustomSwing) { return; }
    swingGroups().forEach(function (g) { if (!isLocked(g)) { Swing[g] = 0; } });
    sync(); refreshPredictions();
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".swing-lock");
    if (b) {
      var g = b.dataset.group, on = !isLocked(g);
      locked[g] = on;
      b.setAttribute("aria-pressed", String(on));
      var name = (document.getElementById(g + "swingname") || {}).textContent || g;
      b.title = (on ? "Unlock " : "Lock ") + name + "'s swing";
      b.querySelector(".ico").className = "ico " + (on ? "ico-lock" : "ico-unlock");
      b.closest(".swing-row").classList.toggle("is-locked", on);
      var input = document.getElementById(g + "Swing").querySelector("input");
      input.readOnly = on || !window.CustomSwing;
      return;
    }
    if (e.target.closest("#FixSwing")) { FixSwingTotal(); }
    if (e.target.closest("#ResetSwing")) { ClearCustomSwing(); }
  });
  // In live mode, every change rebalances the other unlocked parties and redraws the seats straight away
  var change = window.ChangeCustomSwing;
  window.ChangeCustomSwing = function (input) {
    var g = input.parentElement.id.split("Swing")[0];
    if (isLocked(g)) { input.value = (Number(Swing[g]) || 0).toFixed(2); return; }
    var live = document.getElementById("LiveSwing");
    if (!(live && live.checked && window.CustomSwing)) { change(input); return; }
    Swing[g] = Number(input.value) || 0;
    balance(g);
    sync();
    refreshPredictions();
  };
  // live typing: react to every keystroke, not just when the box loses focus
  document.addEventListener("input", function (e) {
    var live = document.getElementById("LiveSwing");
    if (live && live.checked && e.target.closest("#SwingPanel .swing-input")) { ChangeCustomSwing(e.target); }
  });

  // Drag a bar (custom swing only)
  function setFromPointer(track, e) {
    var r = track.getBoundingClientRect();
    var v = ((e.clientX - r.left) / r.width - 0.5) * 2 * RANGE;
    v = Math.round(Math.max(-RANGE, Math.min(RANGE, v)) * 10) / 10;
    var input = document.getElementById(track.dataset.group + "Swing").querySelector("input");
    input.value = v.toFixed(2);
    ChangeCustomSwing(input);
  }
  document.addEventListener("pointerdown", function (e) {
    var track = e.target.closest(".swing-track");
    if (!track || !window.CustomSwing || isLocked(track.dataset.group)) { return; }
    e.preventDefault();
    track.setPointerCapture(e.pointerId);
    dragging = true;
    setFromPointer(track, e);
    var move = function (ev) { setFromPointer(track, ev); };
    var up = function () {
      track.removeEventListener("pointermove", move); track.removeEventListener("pointerup", up);
      track.removeEventListener("pointercancel", up);
      dragging = false;
      RenderSwingBars();   // let the scale grow if the bar was dragged to the end
    };
    track.addEventListener("pointercancel", up);
    track.addEventListener("pointermove", move);
    track.addEventListener("pointerup", up);
  });
  document.addEventListener("DOMContentLoaded", function () { SetSwingPanelState(); });
  if (document.readyState !== "loading") { setTimeout(SetSwingPanelState, 0); }
})();

// ---- Give a party that's normally counted in "Other" (Independents, Katter's, Centre Alliance...) its own swing row
(function () {
  function otherParties() {
    var seen = {}, out = [];
    Object.values(FirstPref[DataYear] || {}).forEach(function (seat) {
      Object.keys(seat).forEach(function (pid) {
        var p = baseParty(pid);
        if (seen[p] || p === "Oth" || SplitGroups.indexOf(p) >= 0 || seatGroup(pid) !== "Oth") { return; }
        seen[p] = 1;
        out.push(p);
      });
    });
    return out.map(function (p) { return { id: p, share: SplitBase(p) }; })
      .filter(function (o) { return o.share >= 0.05; })
      .sort(function (a, b) { return b.share - a.share; });
  }
  function nameOf(p) { return p === "Ind" ? "Independents" : (window.PartyNameArray || {})[p] || p; }

  function fillPicker() {
    var sel = document.getElementById("SplitPick");
    if (!sel) { return; }
    var list = otherParties();
    sel.innerHTML = list.length ? list.map(function (o) {
      return '<option value="' + o.id + '">' + nameOf(o.id) + " (" + o.share.toFixed(1) + "%)</option>";
    }).join("") : "<option value=\"\">No other parties left</option>";
    document.getElementById("SplitAdd").disabled = !list.length || !window.CustomSwing;
    sel.disabled = !list.length || !window.CustomSwing;
  }

  function addRow(p) {
    var oth = document.querySelector('.swing-track[data-group="Oth"]').closest(".swing-row");
    var row = oth.cloneNode(true), name = nameOf(p);
    row.classList.add("swing-split");
    row.innerHTML = row.innerHTML.split('"Oth').join('"' + p).split("Other").join(name);
    var nm = row.querySelector(".swing-name");
    nm.removeAttribute("id");
    nm.innerHTML = '<span class="swing-name-text" id="' + p + 'swingname"></span>';
    nm.firstChild.textContent = name;
    row.querySelector(".swing-swatch").style.background = (window.PartyColor || {})[p] || "#888";
    row.querySelector(".swing-input input").value = "0.00";
    var lock = row.querySelector(".swing-lock");
    lock.setAttribute("aria-pressed", "false"); lock.title = "Lock " + name + "'s swing";
    lock.querySelector(".ico").className = "ico ico-unlock";
    row.classList.remove("is-locked", "is-merged");
    var x = document.createElement("button");
    x.type = "button"; x.className = "swing-unsplit"; x.dataset.group = p;
    x.title = "Put " + name + " back into Other"; x.setAttribute("aria-label", x.title);
    x.textContent = "\u00d7";
    nm.appendChild(x);
    oth.parentNode.insertBefore(row, oth);
  }

  // Taking a party out of Other moves its vote too, so Other's swing still means the same thing.
  function rebuild() {
    NationalBase = ComputeBase(RawData[RawData.length - 1] || [], SwingMerged);
    if (!window.CustomSwing && window.SelectedPoll) { DefineSwing(SelectedPoll, RawData[RawData.length - 1]); }
    SetSwingPanelState();
    UpdateSwingTable(Swing);
    fillPicker();
    UpdatePollBar();
    if (window.ParliamentRendered) { renderParliment(ElectorateList, DataYear); }
  }
  window.SplitParty = function (p) {
    if (!p || SplitGroups.indexOf(p) >= 0) { return; }
    // share Other's current swing between it and the new row, in proportion to their vote, so nothing moves yet
    var before = ComputeBase(RawData[RawData.length - 1] || [], SwingMerged).Oth;
    var share = before > 0 ? Math.min(1, SplitBase(p) / before) : 0;
    SplitGroups.push(p);
    SwingGroups.splice(SwingGroups.indexOf("Oth"), 0, p);
    Swing[p] = Math.round((Number(Swing.Oth) || 0) * share * 100) / 100;
    Swing.Oth = Math.round(((Number(Swing.Oth) || 0) - Swing[p]) * 100) / 100;
    addRow(p);
    rebuild();
  };
  window.UnsplitParty = function (p) {
    var i = SplitGroups.indexOf(p);
    if (i < 0) { return; }
    SplitGroups.splice(i, 1);
    SwingGroups.splice(SwingGroups.indexOf(p), 1);
    Swing.Oth = (Number(Swing.Oth) || 0) + (Number(Swing[p]) || 0);   // its swing goes back into Other
    delete Swing[p];
    var lock = document.querySelector('.swing-lock[data-group="' + p + '"]');
    if (lock && lock.getAttribute("aria-pressed") === "true") { lock.click(); }   // forget its lock
    var row = document.querySelector('.swing-track[data-group="' + p + '"]');
    if (row) { row.closest(".swing-row").remove(); }
    rebuild();
  };

  document.addEventListener("click", function (e) {
    if (e.target.closest("#SplitAdd")) { SplitParty(document.getElementById("SplitPick").value); }
    var x = e.target.closest(".swing-unsplit");
    if (x) { UnsplitParty(x.dataset.group); }
  });
  // keep the picker's enabled state and list in step with the custom swing box and the map
  var state = window.SetSwingPanelState;
  window.SetSwingPanelState = function () { state(); fillPicker(); };
  if (window.SetMap) {
    var set = window.SetMap;
    window.SetMap = function () {
      SplitGroups.slice().forEach(UnsplitParty);   // parties differ between elections
      var r = set.apply(this, arguments); fillPicker(); return r;
    };
  }
  document.addEventListener("DOMContentLoaded", fillPicker);
  window.addEventListener("load", fillPicker);
})();
