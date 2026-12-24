// Western Australia settings for the shared Political Tool code in ../Fed Parliament Mode/.
// Data comes from ../wikipull.py ("python3 wikipull.py wa --all").
var MapDatasets = {
  "W2025": {
    name: "2025 WA Election",
    map: "WA2025_Boundaries.svg",
    layout: "WA2025_Chamber.svg",
    pollTerm: "W2025",
    baseYear: "2025",
    defaultSeat: "Fremantle",
    holderNote: "Map colours show the current member's party (incl. defections). Map: PoliticsMaps, Wikimedia Commons, CC BY-SA 4.0"
  }
};
var DefaultDataset = "W2025";
var CoalitionLabel = "Liberal/National";

// Preference flows estimated from the 2025 WA results (no seat-by-seat flow tables)
var PrefFlows2022House = PrefFlowsWA2025;
var DivisonPrefrences2022House = {};

Object.assign(PartyColor, { AC: "#5b4fbf", LCWA: "#7cb342", SFF: "#8b5a2b", SPP: "#999999", FUS: "#b06ad8", AJP: "#00a39b", LDP: "#f5b301" });
Object.assign(PartyNameArray, { AC: "Australian Christians", LCWA: "Legalise Cannabis WA", SFF: "Shooters, Fishers and Farmers", SPP: "Sustainable Australia", FUS: "Fusion" });
Object.assign(PollIDConvert, { AC: "Oth", LCWA: "Oth", SFF: "Oth", SPP: "Oth", FUS: "Oth", AJP: "Oth", LDP: "Oth" });

document.addEventListener("DOMContentLoaded", function () {
  var lab = document.getElementById("LaPswingname");
  if (lab) { lab.textContent = "Lib + Nat"; }
});
