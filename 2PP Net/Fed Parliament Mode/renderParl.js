// Seat counts: party ID used for counting ("Ind2" -> "Ind")
function countParty(id) {
  return baseParty(id);
}

function SeatCountTable(Counts, Compare, title) {
  var order = Object.keys(Counts).filter(function (k) { return Counts[k] > 0; })
    .sort(function (a, b) { return Counts[b] - Counts[a]; });
  var top = "", bottom = "";
  order.forEach(function (p) {
    top += "<th><span style='color:" + partyColor(p) + "'>&#9632;</span> " + partyName(p) + "</th>";
    var cell = Counts[p];
    if (Compare) {
      var change = Counts[p] - (Compare[p] || 0);
      cell += " <br><small>(" + (change > 0 ? "+" : "") + change + ")</small>";
    }
    bottom += "<td>" + cell + "</td>";
  });
  document.getElementById("SeatCount").innerHTML = "<tr>" + top + "</tr><tr>" + bottom + "</tr>";
  document.getElementById("SeatCountTitle").innerText = title;
}

var ParliamentRendered = false;   // true while the map shows a prediction instead of the current members

// Show the current make-up of the house for the chosen map
function ShowCurrentComposition() {
  ParliamentRendered = false;
  var Counts = {};
  (ElectorateList[DataYear] || []).forEach(function (s) {
    var p = countParty(Currentelectorateparty[s] || "Oth");
    Counts[p] = (Counts[p] || 0) + 1;
  });
  SeatCountTable(Counts, null, "Current seat holders (" + (ElectorateList[DataYear] || []).length + " seats, 76 for a majority)");
}

function renderParliment(List, Year) {
  var SeatList = List[Year] || [];
  if (!CustomSwing && (SelectedPollPos === undefined || !RawData[SelectedPollPos])) {
    logConsole("Pick a poll or set a custom swing before rendering the parliament", "error");
    return;
  }
  ParliamentRendered = true;
  var Counts = {};
  var mapSvg = document.getElementById("Map"), parlSvg = document.getElementById("Parliament");
  SeatList.forEach(function (Seat) {
    var p;
    try {
      p = PredictSeat(Seat, false);
    } catch (e) {
      logConsole("Couldn't predict " + Seat + ": " + e.message, "error");
    }
    if (!p) { return; }
    var Winner = countParty(p.winner);
    Counts[Winner] = (Counts[Winner] || 0) + 1;
    var SeatColor = partyColor(Winner);
    var SeatMap = mapSvg && mapSvg.getElementById(Seat);
    var SeatParl = parlSvg && parlSvg.getElementById(Seat);
    if (SeatParl) { SeatParl.style.fill = SeatColor; }
    if (SeatMap) { SeatMap.style.fill = SeatColor; }
  });
  var poll = CustomSwing ? "custom swing" : RawData[SelectedPollPos][1] + " " + RawData[SelectedPollPos][0];
  SeatCountTable(Counts, BaselineCount,
    "Predicted seats from " + poll + " (76 for a majority). +/- vs the " + MapDatasets[DataYear].baseYear + " election result");
  // redraw the selected seat's panel (PredictSeat above didn't touch it)
  if (selected) { UpdatePollBar(); }
}
