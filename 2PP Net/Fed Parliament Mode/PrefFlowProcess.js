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
  if (window.CustomFlowRow) { var custom = CustomFlowRow(pid); if (custom) { return custom; } }   // Preference Flows window
  var b = baseParty(pid);
  var div = lookupCI(PrefTable, DivisonID);
  return lookupCI(div, b) || lookupCI(div, FlowAlias[b]) ||
    lookupCI(PrefFlows2022House, b) || lookupCI(PrefFlows2022House, FlowAlias[b]) ||
    PrefFlows2022House.Oth;
}

function flowTo(row, pid) {
  if (row && row.__custom) { return Number(row.w[FlowGroup(pid)]) || 0; }
  var b = baseParty(pid);
  var v = lookupCI(row, b);
  if (v === undefined) { v = lookupCI(row, FlowAlias[b]); }
  return Number(v) || 0;
}

// Share of Coalition preferences that go to One Nation (the rest mostly go to Labor). The 2022 flow tables
// have almost no data on this, because One Nation hardly ever outlasted the Coalition then. 70% is an
// estimate from 2025-26 results and polling; the slider on the page changes it. See DATA_README.md.
var CoalitionToOneNationDefault = 70;
var CoalitionToOneNation = CoalitionToOneNationDefault;

function isCoalition(pid) {
  return ["Lib", "LNP", "Nat", "CLP", "LaP"].indexOf(baseParty(pid)) >= 0;
}

// Only applies when a Coalition candidate is eliminated, One Nation is still in the count and no other
// Coalition candidate is. The other parties share what's left according to the usual flow tables.
function ApplyCoalitionToOneNation(FlowArray, IDs, data, Eliminated) {
  if (window.CustomFlows && CustomFlows.Coal) { return FlowArray; }   // custom Coalition flows replace the slider
  var one = IDs.findIndex(function (id, k) { return k !== Eliminated && baseParty(id) === "One"; });
  var partner = IDs.some(function (id, k) { return k !== Eliminated && isCoalition(id); });
  if (!isCoalition(IDs[Eliminated]) || one < 0 || partner) { return FlowArray; }
  var rest = FlowArray.map(function (v, k) { return k === one ? 0 : v; });
  var total = rest.reduce(function (s, v) { return s + v; }, 0);
  if (total <= 0) {
    rest = data.map(function (v, k) { return k === one || k === Eliminated ? 0 : v; });
    total = rest.reduce(function (s, v) { return s + v; }, 0) || 1;
  }
  return rest.map(function (v, k) {
    return k === one ? CoalitionToOneNation : v / total * (100 - CoalitionToOneNation);
  });
}

function SetCoalitionToOneNation(value) {
  CoalitionToOneNation = Number(value);
  document.getElementById("OneNationFlow").value = CoalitionToOneNation;
  document.getElementById("OneNationFlowValue").innerText = CoalitionToOneNation + "%";
  if (ParliamentRendered) { renderParliment(ElectorateList, DataYear); } else { UpdatePollBar(); }
}

// Eliminate the lowest candidate and distribute their votes until someone has 50%
// (or two are left). `record` = write the step-by-step history panel.
function PrefrenceFlows(InputArray, PrefTable, DivisonID, record) {
  if (record !== false) { History.innerHTML = ""; }
  var Count = 0;
  var Steps = [];   // one entry per count, for the graphical view (FlowEditor.js)
  while (InputArray.data.length > 2 && Count < 40) {
    var data = InputArray.data.map(Number);
    if (data.some(function (v) { return v >= 50; })) { break; }
    var MinLocation = 0;
    for (var x = 1; x < data.length; x++) { if (data[x] < data[MinLocation]) { MinLocation = x; } }
    var MinValue = data[MinLocation];

    var ElimRow = flowRowFor(PrefTable, DivisonID, InputArray.ID[MinLocation]);
    var FlowArray = data.map(function (v, k) { return k === MinLocation ? 0 : flowTo(ElimRow, InputArray.ID[k]); });
    FlowArray = ApplyCoalitionToOneNation(FlowArray, InputArray.ID, data, MinLocation);
    var Total = FlowArray.reduce(function (s, v) { return s + v; }, 0);
    if (Total <= 0) {
      // no flow data for anyone left in the count: split in proportion to their current vote
      FlowArray = data.map(function (v, k) { return k === MinLocation ? 0 : v; });
      Total = FlowArray.reduce(function (s, v) { return s + v; }, 0) || 1;
    }
    Steps.push({ ids: InputArray.ID.slice(), labels: InputArray.label.slice(), colors: InputArray.color.slice(),
      data: data.slice(), out: MinLocation,
      gain: FlowArray.map(function (v) { return v / Total * MinValue; }) });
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
  Steps.push({ ids: InputArray.ID.slice(), labels: InputArray.label.slice(), colors: InputArray.color.slice(),
    data: InputArray.data.map(Number), out: -1 });
  InputArray.steps = Steps;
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
  if (window.DrawFlowSteps) { DrawFlowSteps(p.result.steps, p.result.label[p.index]); }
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
