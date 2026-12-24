// Seat counts: party ID used for counting ("Ind2" -> "Ind")
function countParty(id) {
  return baseParty(id);
}

// Seats by party, as a vertical list next to the chamber diagram
function SeatCountTable(Counts, Compare, title) {
  var order = Object.keys(Counts).filter(function (k) { return Counts[k] > 0; })
    .sort(function (a, b) { return Counts[b] - Counts[a]; });
  var total = order.reduce(function (s, p) { return s + Counts[p]; }, 0) || 1;
  var rows = "<tr><th>Party</th><th class='num'>Seats</th>" + (Compare ? "<th class='num'>Change</th>" : "") + "</tr>";
  order.forEach(function (p) {
    var change = Compare ? Counts[p] - (Compare[p] || 0) : 0;
    rows += "<tr><td><span class='seat-swatch' style='background:" + partyColor(p) + "'></span>" + partyName(p) +
      "<span class='seat-share' style='width:" + (100 * Counts[p] / total).toFixed(1) + "%;background:" + partyColor(p) + "'></span></td>" +
      "<td class='num'><b>" + Counts[p] + "</b></td>" +
      (Compare ? "<td class='num " + (change > 0 ? "up" : change < 0 ? "down" : "") + "'>" + (change > 0 ? "+" : "") + change + "</td>" : "") + "</tr>";
  });
  document.getElementById("SeatCount").innerHTML = rows;
  document.getElementById("SeatCountTitle").innerText = title;
}

var ParliamentRendered = false;

function Majority() {
  return Math.floor((ElectorateList[DataYear] || []).length / 2) + 1;
}   // true while the map shows a prediction instead of the current members

// Show the current make-up of the house for the chosen map
function ShowCurrentComposition() {
  ParliamentRendered = false;
  var Counts = {};
  (ElectorateList[DataYear] || []).forEach(function (s) {
    var p = countParty(Currentelectorateparty[s] || "Oth");
    Counts[p] = (Counts[p] || 0) + 1;
  });
  SeatCountTable(Counts, null, "Current seat holders (" + (ElectorateList[DataYear] || []).length + " seats, " + Majority() + " for a majority)");
}

function renderParliment(List, Year) {
  var SeatList = List[Year] || [];
  if (!CustomSwing && (SelectedPollPos === undefined || !RawData[SelectedPollPos])) {
    logConsole("Pick a poll or set a custom swing before predicting every seat", "error");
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
    "Predicted seats from " + poll + " (" + Majority() + " for a majority). Change since the " + MapDatasets[DataYear].baseYear + " election in brackets");
  // redraw the selected seat's panel (PredictSeat above didn't touch it)
  if (selected) { UpdatePollBar(); }
}
