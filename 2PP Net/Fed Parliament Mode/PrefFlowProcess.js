var History = document.getElementById("PrefHistory");

// Party IDs used in the seat data that are spelt differently in the 2022 preference flow tables
var FlowAlias = { "Ind": "IND", "TOP": "UAP", "LDP": "LDP", "CSA": "IND", "FFP": "AUC", "GRPF": "UAP", "Oth": "IND" };

function lookupCI(obj, key) {
  if (!obj || key === undefined) { return undefined; }
  if (obj[key] !== undefined) { return obj[key]; }
  var lk = String(key).toLowerCase();
  for (var k in obj) { if (k.toLowerCase() === lk) { return obj[k]; } }
  return undefined;
}

// Preference flows out of an eliminated candidate: division table first, then national, then "Oth"
function flowRowFor(PrefTable, DivisonID, pid) {
  var b = baseParty(pid);
  var div = lookupCI(PrefTable, DivisonID);
  return lookupCI(div, b) || lookupCI(div, FlowAlias[b]) ||
    lookupCI(PrefFlows2022House, b) || lookupCI(PrefFlows2022House, FlowAlias[b]) ||
    PrefFlows2022House.Oth;
}

function flowTo(row, pid) {
  var b = baseParty(pid);
  var v = lookupCI(row, b);
  if (v === undefined) { v = lookupCI(row, FlowAlias[b]); }
  return Number(v) || 0;
}

// Eliminate the lowest candidate and distribute their votes until someone has 50%
// (or two are left). `record` = write the step-by-step history panel.
function PrefrenceFlows(InputArray, PrefTable, DivisonID, record) {
  if (record !== false) { History.innerHTML = ""; }
  var Count = 0;
  while (InputArray.data.length > 2 && Count < 40) {
    var data = InputArray.data.map(Number);
    if (data.some(function (v) { return v >= 50; })) { break; }
    var MinLocation = 0;
    for (var x = 1; x < data.length; x++) { if (data[x] < data[MinLocation]) { MinLocation = x; } }
    var MinValue = data[MinLocation];

    var ElimRow = flowRowFor(PrefTable, DivisonID, InputArray.ID[MinLocation]);
    var FlowArray = data.map(function (v, k) { return k === MinLocation ? 0 : flowTo(ElimRow, InputArray.ID[k]); });
    var Total = FlowArray.reduce(function (s, v) { return s + v; }, 0);
    if (Total <= 0) {
      // no flow data for anyone left in the count: split in proportion to their current vote
      FlowArray = data.map(function (v, k) { return k === MinLocation ? 0 : v; });
      Total = FlowArray.reduce(function (s, v) { return s + v; }, 0) || 1;
    }
    var HoverText = "";
    for (x = 0; x < FlowArray.length; x++) {
      var share = FlowArray[x] / Total;
      var VoteGone = share * MinValue;
      InputArray.data[x] = data[x] + VoteGone;
      if (VoteGone > 0.005 && record !== false) {
        HoverText += (share * 100).toFixed(1) + "% (" + VoteGone.toFixed(2) + " added) goes to <b style='color:" +
          InputArray.color[x] + "'>" + InputArray.label[x] + "</b> (now " + InputArray.data[x].toFixed(2) + "%)<br>";
      }
    }
    var Amount = InputArray.data.splice(MinLocation, 1);
    InputArray.ID.splice(MinLocation, 1);
    var ColorElim = InputArray.color.splice(MinLocation, 1);
    var NameElim = InputArray.label.splice(MinLocation, 1);
    Count = Count + 1;
    if (record !== false && MinValue > 0) {
      History.innerHTML += Count + ") <b>Eliminated:</b> <b style='color:" + ColorElim + "'>" + NameElim +
        "</b> with <i>" + MinValue.toFixed(2) + "%</i> of votes <footer><small>" + HoverText + "</small></footer>";
    }
  }
  return InputArray;
}

function SeatPrimaryForCurrentSwing(seat) {
  if (CustomSwing) {
    return CalcSeatSwing(Swing, DataYear + "." + seat);
  }
  if (SelectedPollPos === undefined || !RawData[SelectedPollPos]) { return null; }
  return CalculateSeatPrim(RawData[SelectedPollPos], RawData[RawData.length - 1], seat);
}

// Work out the predicted winner of a seat without touching the page
function PredictSeat(seat, record) {
  var prim = SeatPrimaryForCurrentSwing(seat);
  if (!prim || !prim.data.length) { return null; }
  var result = PrefrenceFlows(prim, DivisonPrefrences2022House, seat, record);
  var w = getHighestValue(result.data);
  return { result: result, winner: result.ID[w], index: w };
}

// Predict the selected seat and draw it
function SimulatePrefChart(seat) {
  var p = PredictSeat(seat, true);
  if (!p) {
    logConsole("Pick a poll (or set a custom swing) to predict " + seat);
    return undefined;
  }
  ArrayToChartJS(p.result, FinalPredictPref.data);
  var WinnerElement = document.getElementById("Winner");
  WinnerElement.innerText = p.result.label[p.index];
  WinnerElement.style.backgroundColor = p.result.color[p.index];
  WinnerElement.style.color = "#000";
  FinalPredictPref.update();
  return p.winner;
}

function getHighestValue(arr) {
  if (arr.length === 0) { return -1; }
  var maxIndex = 0;
  for (var i = 1; i < arr.length; i++) {
    if (parseFloat(arr[i]) > parseFloat(arr[maxIndex])) { maxIndex = i; }
  }
  return maxIndex;
}
