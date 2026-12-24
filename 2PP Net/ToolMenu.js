// Menu bar actions for the Political Tool pages (the menu bar itself is ../../menu.js).
window.MenuActions = Object.assign(window.MenuActions || {}, {
  "render": function () { renderParliment(ElectorateList, DataYear); },
  "reset-colours": function () {
    SetupSVG(ElectorateList, true, DataYear); SetupSVG(ElectorateList, false, DataYear); ShowCurrentComposition();
  },
  "latest-poll": function () { SelectPoll(0); },
  "election-poll": function () { SelectPoll(RawData.length - 1); },
  "reset-flow": function () { SetCoalitionToOneNation(CoalitionToOneNationDefault); },
  "flow-sources": function () {
    var d = document.getElementById("FlowSources");
    if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "center" }); }
  },
  "bugs": function () { document.getElementById("BugReportText").scrollIntoView({ behavior: "smooth", block: "center" }); },
  "about-tool": function () {
    showDialog95("About Schmilly's Political Tool",
      "<p>Pick a poll, or set your own swing, and see what it could mean seat by seat.</p>" +
      "<p>Each seat's primary vote moves by the poll's swing since the last election, then preferences are " +
      "distributed until someone has more than 50%. <b>Predict every seat</b> does this for the whole Parliament. Swings are in percentage points.</p>" +
      "<p><small>A rough guide, not a forecast. Polls from Wikipedia, results from the electoral commission.</small></p>");
  }
});
// Map and vote data radio items: keep them in step with SetMap
(function () {
  if (!window.MapDatasets || !window.SetMap) { return; }   // e.g. the Net 2PP chart page
  Object.keys(MapDatasets).forEach(function (key) {
    MenuActions["map-" + key] = function () { SetMap(key); };
  });
  var setMap = SetMap;
  SetMap = function (key) {
    setMap.apply(this, arguments);
    document.querySelectorAll('[data-action^="map-"]').forEach(function (b) {
      b.setAttribute("aria-checked", String(b.dataset.action === "map-" + DataYear));
    });
  };
})();

// Dark / light mode (dark by default; the <head> applies the saved choice before the page draws)
(function () {
  function apply(theme, save) {
    document.documentElement.dataset.theme = theme;
    if (save) { try { localStorage.setItem("toolTheme", theme); } catch (e) { /* storage off */ } }
    document.querySelectorAll('[data-action="theme-dark"], [data-action="theme-light"]').forEach(function (b) {
      b.setAttribute("aria-checked", String(b.dataset.action === "theme-" + theme));
    });
    document.querySelectorAll('[data-action="theme-toggle"]').forEach(function (b) {
      b.title = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
      var i = b.querySelector(".ico");
      if (i) { i.className = "ico " + (theme === "dark" ? "ico-sun" : "ico-moon"); }
    });
    if (window.Chart) {
      Chart.defaults.color = theme === "dark" ? "#c9d4e6" : "#222";
      Object.values(Chart.instances || {}).forEach(function (c) { try { c.update("none"); } catch (e) { /* not drawn yet */ } });
    }
  }
  MenuActions["theme-dark"] = function () { apply("dark", true); };
  MenuActions["theme-light"] = function () { apply("light", true); };
  MenuActions["theme-toggle"] = function () { apply(document.documentElement.dataset.theme === "dark" ? "light" : "dark", true); };
  apply(document.documentElement.dataset.theme === "light" ? "light" : "dark", false);
})();
