// Poll selection, the polling chart and the swing model.
//
// RawData rows (see Polls_<term>.js):
// [endDate, firm, mode, sample, LaP, ALP, Grn, One, UAP/TOP, Oth(+Ind), Und,
//  ALP 2PP v L/NP, L/NP 2PP, ALP 2PP v ONP, ONP 2PP, client]   null = not reported
var TPP_ONP_ALP = 13, TPP_ONP = 14, CLIENT_COL = 15;
var SwingGroups = ["LaP", "ALP", "Grn", "One", "UAP", "Oth"];
var SwingMerged = [];       // groups a poll didn't report separately (folded into "Oth")
var NationalBase = {};      // national baseline share for each swing group
var PercentageSwing = false;
// Swing from 0: a party gaining votes also gets them in seats it didn't contest last time (a new candidate
// with the swing as their vote). Off: a party's swing only moves seats where it ran.
var SwingFromZero = true;
function SetSwingFromZero(on) {
  SwingFromZero = !!on;
  if (window.ParliamentRendered) { renderParliment(ElectorateList, DataYear); } else if (typeof UpdatePollBar === "function") { UpdatePollBar(); }
}
// The party a new candidate stands for, for each swing group
function NewCandidateParty(g) {
  if (g === "LaP") { return window.CoalitionNewCandidate || "Lib"; }
  return g;
}
var SplitGroups = [];       // parties taken out of "Oth" to get their own swing (see SwingBars.js)
var PollColumnLabel = { "LaP": "Liberal/National Coalition", "UAP": "UAP / Trumpet of Patriots", "Oth": "Others (incl. Independents)" };

function isNum(v) {
  return v !== null && v !== undefined && v !== "" && !isNaN(Number(v));
}

function daysSinceElection(dateStr) {
  var d = new Date(dateStr + "T00:00:00");
  return Math.round((d.getTime() - ElectionDate.getTime()) / 86400000);
}

// ---------------------------------------------------------------- polling chart
function BuildPollChartData() {
  var lnp = [], onp = [];
  RawData.forEach(function (row, i) {
    var day = daysSinceElection(row[0]);
    if (isNum(row[Location.ALP2PP]) && isNum(row[Location.Lib2PP])) {
      lnp.push([day, (Number(row[Location.ALP2PP]) - Number(row[Location.Lib2PP])) / 100, i]);
    }
    if (isNum(row[TPP_ONP_ALP]) && isNum(row[TPP_ONP])) {
      onp.push([day, (Number(row[TPP_ONP_ALP]) - Number(row[TPP_ONP])) / 100, i]);
    }
  });
  function points(arr, label, color) {
    var ds = createDataSets(arr, label);
    ds.label = label;
    ds.backgroundColor = color;
    ds.pointRadius = 3.5;
    ds.pointHoverRadius = 6;
    ds.pointHitRadius = 8;
    ds.pointBorderWidth = 1.5;
    ds.pointBorderColor = function () { return window.ChartTheme ? ChartTheme().surface : "#fff"; };
    ds.data.forEach(function (p, k) { p.i = arr[k][2]; });
    return ds;
  }
  function mean(arr, label, color) {
    var ds = createMean(arr.map(function (a) { return [a[0], a[1]]; }), label, color);
    ds.label = label;
    ds.borderWidth = 2.5;
    ds.pointStyle = "line";
    return ds;
  }
  var sets = [
    points(lnp, "Labor lead over the Coalition (2PP)", "#01aaff"),
    mean(lnp, "Labor lead over the Coalition, 100 day average", "#01aaff")
  ];
  if (onp.length) {
    sets.push(points(onp, "Labor lead over One Nation (2PP)", PartyColor.One));
    sets.push(mean(onp, "Labor lead over One Nation, 100 day average", PartyColor.One));
  }
  return sets;
}

function BuildPollChart() {
  if (typeof mixedChart !== "undefined" && mixedChart) { mixedChart.destroy(); mixedChart = null; }
  // nothing to draw until a poll since the election reports a two-party figure
  var canvas = document.getElementById("SmoothCircle"), box = canvas.parentNode;
  var with2pp = RawData.slice(0, -1).filter(function (r) { return isNum(r[Location.ALP2PP]) || isNum(r[TPP_ONP_ALP]); }).length;
  var note = document.getElementById("PollChartEmpty");
  if (!note) {
    note = document.createElement("p");
    note.id = "PollChartEmpty"; note.className = "poll-empty";
    box.parentNode.insertBefore(note, box);
  }
  note.hidden = with2pp > 0;
  box.hidden = with2pp === 0;
  if (!with2pp) {
    var n = Math.max(0, RawData.length - 1);
    note.textContent = n ? "None of the " + n + " poll" + (n === 1 ? "" : "s") + " since the election report a two-party figure, so there's no 2PP to chart. " +
      "Pick one from the list to use its primary votes." : "No polls since the election yet. Set your own swing to try a scenario.";
    FillPollSelect();
    return;
  }
  DataSets = BuildPollChartData();
  ChartData = ChartDataCreate(DataSets);
  ChartData.options.plugins.tooltip.callbacks.label = function (context) {
    var raw = context.raw || {};
    var row = raw.i !== undefined ? RawData[raw.i] : null;
    var txt = context.dataset.label + ": " + (context.parsed.y > 0 ? "+" : "") + context.parsed.y + " pts";
    if (row) { txt = row[0] + " " + row[1] + " - " + txt; }
    return txt;
  };
  ChartData.options.plugins.legend = { position: "bottom" };
  ChartData.options.plugins.annotation = { annotations: EventAnnotations() };
  mixedChart = new Chart(document.getElementById("SmoothCircle"), ChartData);
  FillPollSelect();
}

// Vertical markers for elections + events listed in the Wikipedia polling tables.
// Event labels show when you hover over the line.
function EventAnnotations() {
  var ann = {
    zero: { type: "line", yMin: 0, yMax: 0, borderColor: function () { return window.ChartTheme ? ChartTheme().zero : "#C2C7D0"; }, borderWidth: 1.25 }
  };
  RawData.forEach(function (row, i) {
    if (row[1] !== "Election") { return; }
    var day = daysSinceElection(row[0]);
    ann["election" + i] = {
      type: "line", xMin: day, xMax: day, borderColor: "#e0a100", borderWidth: 2,
      label: { display: true, content: row[0].slice(0, 4) + " election", position: "start",
               backgroundColor: "#e0a100", color: "#000", font: { size: 11 } }
    };
  });
  ((PollTermInfo || {}).events || []).forEach(function (e, i) {
    var day = daysSinceElection(e.date);
    var isElection = /by-election|state election|federal election is called/i.test(e.text);
    ann["event" + i] = {
      type: "line", xMin: day, xMax: day,
      borderColor: isElection ? "rgba(224,161,0,0.8)" : "rgba(150,160,180,0.45)",
      borderWidth: isElection ? 1.5 : 1, borderDash: [4, 4],
      label: { display: false, content: e.date + ": " + e.text, position: "end",
               backgroundColor: "rgba(30,30,30,0.85)", font: { size: 11 } },
      enter: function (ctx) { ctx.element.label.options.display = true; return true; },
      leave: function (ctx) { ctx.element.label.options.display = false; return true; }
    };
  });
  return ann;
}

function FillPollSelect() {
  var sel = document.getElementById("PollSelect");
  if (!sel) { return; }
  sel.innerHTML = "";
  RawData.forEach(function (row, i) {
    var o = document.createElement("option");
    o.value = i;
    var prim = "ALP " + fmt(row[Location.ALP]) + ", L/NP " + fmt(row[Location.LaP]) +
      ", Grn " + fmt(row[Location.Grn]) + ", ONP " + fmt(row[Location.One]);
    o.textContent = row[0] + "  " + row[1] + "  (" + prim + ")";
    sel.appendChild(o);
  });
}
function fmt(v) { return isNum(v) ? Number(v) : "-"; }

document.getElementById("SmoothCircle").onclick = PollClick;

function PollClick(click) {
  var points = mixedChart.getElementsAtEventForMode(click, "nearest", { intersect: true }, false);
  var hit = points.find(function (p) {
    var d = mixedChart.data.datasets[p.datasetIndex].data[p.index];
    return d && d.i !== undefined;
  });
  if (!hit) {
    logConsole("Please click on a poll (a dot), or pick one from the list", "error");
    return;
  }
  SelectPoll(mixedChart.data.datasets[hit.datasetIndex].data[hit.index].i);
}

function SelectPoll(index) {
  index = Number(index);
  if (!RawData[index]) { return; }
  SelectedPollPos = index;
  PollSelected(RawData[index]);
  var sel = document.getElementById("PollSelect");
  if (sel) { sel.value = index; }
}

function PollSelected(ClickonPoll) {
  document.getElementById("SelectPollDate").innerText = ClickonPoll[0];
  var firm = ClickonPoll[1] + (ClickonPoll[CLIENT_COL] ? " (" + ClickonPoll[CLIENT_COL] + ")" : "");
  document.getElementById("PllPollster").innerText = firm;
  var tpp = [];
  if (isNum(ClickonPoll[Location.ALP2PP]) && isNum(ClickonPoll[Location.Lib2PP])) {
    tpp.push("v Coalition: " + signed(ClickonPoll[Location.ALP2PP] - ClickonPoll[Location.Lib2PP]) + " pts");
  }
  if (isNum(ClickonPoll[TPP_ONP_ALP]) && isNum(ClickonPoll[TPP_ONP])) {
    tpp.push("v One Nation: " + signed(ClickonPoll[TPP_ONP_ALP] - ClickonPoll[TPP_ONP]) + " pts");
  }
  document.getElementById("Pll2PP").innerText = tpp.length ? tpp.join(" / ") : "not reported";

  getPollPrimVote(ClickonPoll, PollBarFirstPref.data);
  PollBarFirstPref.update();

  SelectedPoll = ClickonPoll;
  if (CustomSwing) {
    // Selecting a poll replaces the custom swing
    document.getElementById("checkbox-3").checked = false;
    CustomSwingToggle(document.getElementById("checkbox-3"));
  }
  Swing = DefineSwing(SelectedPoll, RawData[RawData.length - 1]);
  UpdateSwingTable(Swing);
  UpdatePollBar();
}
function signed(v) { v = Number(v); return (v > 0 ? "+" : "") + v.toFixed(1); }

function UpdateSwingTable(SwingList) {
  for (const [key, value] of Object.entries(SwingList)) {
    var cell = document.getElementById(key + "Swing");
    if (cell && cell.querySelector("input")) { cell.querySelector("input").value = value.toFixed(2); }
  }
  UpdateSwingTotal(SwingList);
}

function UpdateSwingTotal(SwingList) {
  var SwingSum = 0;
  for (const [, value] of Object.entries(SwingList)) { SwingSum = SwingSum + Number(value); }
  var docSwingSum = document.getElementById("SwingSum");
  docSwingSum.innerText = SwingSum.toFixed(2);
  docSwingSum.className = Math.abs(SwingSum) >= 0.005 ? "invalid" : "valid";
  var note = document.getElementById("SwingSumNote");
  if (note) {
    note.hidden = Math.abs(SwingSum) < 0.05;
    note.textContent = SwingSum > 0 ? "Adds up to more than 0: every seat is scaled back to 100%, so all parties lose a little in proportion to their vote."
      : "Adds up to less than 0: every seat is scaled back to 100%, so all parties gain a little in proportion to their vote.";
  }
  if (window.RenderSwingBars) { RenderSwingBars(SwingList); }
}

function getPollPrimVote(RawDataEntry, Data) {
  var positionInArray = 0;
  RawDataEntry.forEach(function (element, index) {
    var PartyID = RawDataHeaderID[index];
    if (!PartyID || PartyID === "N/A" || !isNum(element)) { return; }
    Data.datasets[positionInArray] = {
      label: PollColumnLabel[PartyID] || PartyNameArray[PartyID] || PartyID,
      data: [Number(element)],
      backgroundColor: PartyColor[PartyID] || PartyColor.Oth
    };
    positionInArray = positionInArray + 1;
  });
  if (isNum(RawDataEntry[Location.Undecide]) && Number(RawDataEntry[Location.Undecide]) > 0) {
    Data.datasets[positionInArray++] = { label: "Undecided", data: [Number(RawDataEntry[Location.Undecide])], backgroundColor: "#666" };
  }
  while (Data.datasets.length > positionInArray) { Data.datasets.pop(); }
  return Data;
}

// ---------------------------------------------------------------- swing model
// A party group that either the poll or the baseline doesn't report separately is folded into "Oth",
// e.g. most 2025-28 polls don't list Trumpet of Patriots.
function ComputeBase(BaseLine, merged) {
  var base = {};
  SwingGroups.forEach(function (g) { base[g] = isNum(BaseLine[Location[g]]) ? Number(BaseLine[Location[g]]) : 0; });
  merged.forEach(function (g) { base.Oth += base[g]; base[g] = 0; });
  SplitGroups.forEach(function (g) {
    var b = Math.min(base.Oth, SplitBase(g));
    base[g] = b; base.Oth -= b;
  });
  return base;
}

// A split party's share at the baseline election: the average of its vote across every seat
// (seats are close to equal in size, and a seat it didn't contest counts as 0)
function SplitBase(g) {
  var seats = FirstPref[DataYear] || {}, n = 0, sum = 0;
  Object.keys(seats).forEach(function (seat) {
    n++;
    Object.entries(seats[seat]).forEach(function (e) { if (baseParty(e[0]) === g) { sum += Number(e[1]) || 0; } });
  });
  return n ? sum / n : 0;
}

function DefineSwing(Poll, BaseLine) {
  var merged = SwingGroups.filter(function (g) {
    return g !== "Oth" && SplitGroups.indexOf(g) < 0 && (!isNum(Poll[Location[g]]) || !isNum(BaseLine[Location[g]]));
  });
  var poll = {};
  SwingGroups.forEach(function (g) { poll[g] = isNum(Poll[Location[g]]) ? Number(Poll[Location[g]]) : 0; });
  merged.forEach(function (g) { poll.Oth += poll[g]; poll[g] = 0; });
  if (!isNum(Poll[Location.Oth])) {
    // the poll only reported the major parties: everything left over is "Oth"
    var reported = SwingGroups.reduce(function (s, g) { return s + poll[g]; }, 0) + (Number(Poll[Location.Undecide]) || 0);
    poll.Oth += Math.max(0, 100 - reported);
  }
  var total = SwingGroups.reduce(function (s, g) { return s + poll[g]; }, 0);
  var scaler = total > 0 ? total / 100 : 1;   // spread undecideds / rounding across everyone
  var base = ComputeBase(BaseLine, merged);
  // Polls don't report a split party: give it the same share of the poll's "Other" vote as it had of Other at the election
  var othAll = SplitGroups.reduce(function (t, g) { return t + base[g]; }, base.Oth), pollOth = poll.Oth;
  if (othAll > 0) {
    SplitGroups.forEach(function (g) { poll[g] = pollOth * base[g] / othAll; });
    poll.Oth = pollOth * base.Oth / othAll;
  }
  var baseTotal = SwingGroups.reduce(function (s, g) { return s + base[g]; }, 0) / 100 || 1;
  SwingMerged = merged;
  NationalBase = base;
  Swing = {};
  SwingGroups.forEach(function (g) {
    Swing[g] = merged.indexOf(g) >= 0 ? 0 : poll[g] / scaler - base[g] / baseTotal;
  });
  return Swing;
}

function CalculateSeatPrim(Poll, BaseLine, ElcID) {
  DefineSwing(Poll, BaseLine);
  return CalcSeatSwing(Swing, DataYear + "." + ElcID);
}

function seatGroup(pid) {
  if (SplitGroups.indexOf(baseParty(pid)) >= 0) { return baseParty(pid); }
  var g = PollIDConvert[baseParty(pid)] || "Oth";
  return SwingMerged.indexOf(g) >= 0 ? "Oth" : g;
}

function CalcSeatSwing(SwingIn, ElcID) {
  var parts = ElcID.split(".");
  var year = parts[0], seat = parts.slice(1).join(".");
  var OutputArray = { label: [], data: [], color: [], ID: [] };
  var SeatPrim = (FirstPref[year] || {})[seat];
  if (!SeatPrim) {
    logConsole("No first preference data for " + seat + " (" + year + ")", "error");
    return OutputArray;
  }
  if (!NationalBase || !Object.keys(NationalBase).length) {
    NationalBase = ComputeBase(RawData[RawData.length - 1] || [], SwingMerged);
  }
  var names = ((window.SeatData || {})[year] || {}).candidates || {};
  names = names[seat] || {};

  var groupTotal = {};
  Object.entries(SeatPrim).forEach(function (e) {
    var g = seatGroup(e[0]);
    groupTotal[g] = (groupTotal[g] || 0) + Number(e[1]);
  });

  var Total = 0;
  Object.entries(SeatPrim).forEach(function (e) {
    var pid = e[0], vote = Number(e[1]), g = seatGroup(pid), sw = Number(SwingIn[g]) || 0;
    var newVote;
    if (PercentageSwing && NationalBase[g] > 0) {
      newVote = vote * Math.max(0, NationalBase[g] + sw) / NationalBase[g];
    } else {
      // uniform swing for the group, shared between its candidates in proportion to their vote
      newVote = vote + sw * (groupTotal[g] > 0 ? vote / groupTotal[g] : 0);
    }
    newVote = Math.max(0, newVote);
    var label = partyName(pid);
    if (baseParty(pid) === "Ind" && names[pid]) { label = "Independent (" + names[pid] + ")"; }
    OutputArray.label.push(label);
    OutputArray.data.push(newVote);
    OutputArray.color.push(partyColor(pid));
    OutputArray.ID.push(pid);
    Total += newVote;
  });
  // parties gaining votes where they didn't run last time
  if (SwingFromZero) {
    Object.keys(SwingIn).forEach(function (g) {
      var sw = Number(SwingIn[g]) || 0;
      if (sw <= 0 || g === "Oth" || groupTotal[g] > 0 || /^Ind/.test(g)) { return; }
      if (SwingMerged.indexOf(g) >= 0) { return; }
      var pid = NewCandidateParty(g);
      OutputArray.label.push("New " + partyName(pid) + " candidate");
      OutputArray.data.push(sw);
      OutputArray.color.push(partyColor(pid));
      OutputArray.ID.push(pid + "9");
      Total += sw;
    });
  }
  // Votes in each seat add back up to 100%. If the swings don't net to 0, this scales everyone else
  // up or down in proportion (and a party can't drop below 0%).
  if (Total > 0) {
    OutputArray.data = OutputArray.data.map(function (v) { return v * 100 / Total; });
  }
  return OutputArray;
}

function ArrayToChartJS(InputArray, Data) {
  var consolidate = document.getElementById("checkbox-1") ? document.getElementById("checkbox-1").checked : true;
  var OtherVote = 0;
  var EntryCount = 0;
  for (var x = 0; x < InputArray.label.length; x++) {
    var v = Number(InputArray.data[x]);
    if (isNaN(v)) { continue; }
    if (consolidate && v < 2) {
      OtherVote += v;
      continue;
    }
    Data.datasets[EntryCount++] = {
      label: InputArray.label[x],
      data: [Number(v.toFixed(2))],
      backgroundColor: InputArray.color[x]
    };
  }
  if (OtherVote > 0) {
    Data.datasets[EntryCount++] = {
      label: PartyNameArray.Oth + " (under 2%)",
      data: [Number(OtherVote.toFixed(2))],
      backgroundColor: PartyColor.Oth
    };
  }
  while (Data.datasets.length > EntryCount) { Data.datasets.pop(); }
  return Data;
}

function Sum(arr) {
  return arr.reduce(function (s, v) { return s + (isNum(v) ? Number(v) : 0); }, 0);
}

function SwingModeChanged(obj) {
  PercentageSwing = obj.checked;
  UpdatePollBar();
}
