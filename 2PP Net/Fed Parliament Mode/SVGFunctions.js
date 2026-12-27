var selected = "Grayndler";

//-- SVG Functions --
// A seat's shapes in an SVG: the element with its id, plus copies that point at it with data-seat
// (the zoomed-in city inset on the state maps, one circle per member in a Hare-Clark chamber)
function seatShapes(svg, id) {
  var out = [], el = svg.getElementById(id);
  if (el) { out.push(el); }
  svg.querySelectorAll('[data-seat="' + id + '"]').forEach(function (x) { out.push(x); });
  return out;
}

function ColourSeats(svg, seats) {
  seats.forEach(function (i) {
    var shapes = seatShapes(svg, i);
    if (!shapes.length) {
      logConsole(i + " not found in " + (svg.id || "svg"), "error");
      return;
    }
    shapes.forEach(function (Seat) {
      // an inset <use> copy takes its colour from the original
      if (Seat.tagName.toLowerCase() !== "use") { Seat.style.fill = partyColor(Currentelectorateparty[i] || "Oth"); }
      Seat.classList.add("seat");
      Seat.onclick = function () { ClickonSeat(i); };
    });
  });
}

function SetupSVG(Parliament, MapMode, Year) {
  var svg = document.getElementById(MapMode ? "Map" : "Parliament");
  if (!svg) { return; }
  ColourSeats(svg, Parliament[Year] || []);
  if (selected) { seatShapes(svg, selected).forEach(function (el) { el.style.opacity = 0.5; }); }
}

function ClickonSeat(i) {
  var mapSvg = document.getElementById("Map"), parlSvg = document.getElementById("Parliament");
  document.getElementById("ElcName").innerText = (ElectorateIDNameArray[i] || i.replace(/_/g, " ")) +
    " (" + MapDatasets[DataYear].name + ")";
  document.getElementById("ElcMoP").innerText = MPArray[i] || "-";
  var ElcPartyID = Currentelectorateparty[i] || "Oth";
  document.getElementById("ElcPrty").innerText = partyName(ElcPartyID);
  document.getElementById("ElcPrtyIcon").style.color = partyColor(ElcPartyID);
  document.getElementById("ElcState").innerText = StateIDArray[ElcLocation[i]] || ElcLocation[i] || "-";

  GetElcFirPref(DataYear + "." + i, FirstPrefData.data);
  BarsFirstPref.update();

  [mapSvg, parlSvg].forEach(function (svg) {
    if (!svg) { return; }
    seatShapes(svg, selected).forEach(function (el) { el.style.opacity = 1; });
    seatShapes(svg, i).forEach(function (el) { el.style.opacity = 0.5; });
  });
  selected = i;

  var MapObject = mapSvg && mapSvg.getElementById(i);
  if (MapObject && MapZoomScale > 1) {
    var currentScroll = document.documentElement.scrollTop;
    MapObject.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    document.documentElement.scrollTop = currentScroll;
  }
  UpdatePollBar();
}

function UpdatePollBar() {
  var prim = SeatPrimaryForCurrentSwing(selected);
  if (!prim) {
    logConsole("Please select a poll");
    return;
  }
  ArrayToChartJS(prim, PredictedPrimData.data);
  BarPredictedPref.update();
  SimulatePrefChart(selected);
}

// Get the text of an SVG file. Pages opened straight from disk (file://) aren't allowed to fetch it,
// so those load the copy in <name>.svg.js instead (made by "python3 wikipull.py maps").
function ReadSVG(FileName) {
  if (window.location.protocol !== "file:") {
    return fetch(FileName).then(function (r) {
      if (!r.ok) { throw new Error(r.status + " " + FileName); }
      return r.text();
    });
  }
  return new Promise(function (resolve, reject) {
    if (window.SvgFiles && window.SvgFiles[FileName]) { resolve(window.SvgFiles[FileName]); return; }
    var tag = document.createElement("script");
    tag.src = "./" + FileName + ".js";
    tag.onload = function () {
      if (window.SvgFiles && window.SvgFiles[FileName]) { resolve(window.SvgFiles[FileName]); }
      else { reject(new Error(FileName + ".js is empty")); }
    };
    tag.onerror = function () { reject(new Error(FileName + ".js not found, run python3 wikipull.py maps")); };
    document.head.appendChild(tag);
  });
}

// Load an SVG file into a container. Each load gets a token so a slow, older request can't
// overwrite a newer map.
var svgLoadToken = 0;
function InjectSVG(FileName, ContainerID, svgId, token) {
  var container = document.getElementById(ContainerID);
  container.innerHTML = "<small>Loading map...</small>";
  return ReadSVG(FileName)
    .then(function (text) {
      if (token !== svgLoadToken) { return; }
      var doc = new DOMParser().parseFromString(text, "image/svg+xml");
      var svg = document.importNode(doc.documentElement, true);
      svg.id = svgId;
      svg.removeAttribute("width");
      svg.removeAttribute("height");
      svg.style.width = svgId === "Map" ? (MapZoomScale * 100) + "%" : "100%";
      svg.style.height = "auto";
      svg.style.display = "block";
      container.innerHTML = "";
      container.appendChild(svg);
      SetupSVG(ElectorateList, svgId === "Map", DataYear);
    })
    .catch(function (e) {
      container.innerHTML = "<small>Couldn't load " + FileName + "</small>";
      logConsole("Couldn't load " + FileName + ": " + e.message, "error");
    });
}

//Map Zoom
var MapZoomScale = 1;
function MapZoom(ZoomIn) {
  if (ZoomIn == 1) { MapZoomScale = Math.min(4, MapZoomScale + 0.5); }
  if (ZoomIn == 0) { MapZoomScale = Math.max(1, MapZoomScale - 0.5); }
  if (ZoomIn == -1) { MapZoomScale = 1; }
  var SVGMap = document.getElementById("Map");
  if (SVGMap) {
    SVGMap.style.width = (MapZoomScale * 100) + "%";
    var seat = SVGMap.getElementById(selected);
    if (seat && MapZoomScale > 1) { seat.scrollIntoView({ block: "center", inline: "center" }); }
  }
  return 0;
}

function SetMap(key) {
  // old signature: SetMap(mapFile, layoutFile, name, key)
  if (arguments.length > 1) { key = arguments[3]; }
  var ds = ApplyDataset(key);
  svgLoadToken++;
  document.getElementById("CurrentMap").innerText = ds.name;
  var dd = document.getElementById("MapDropDown");
  if (dd) { dd.removeAttribute("open"); }
  InjectSVG(ds.layout, "container2", "Parliament", svgLoadToken);
  InjectSVG(ds.map, "container1", "Map", svgLoadToken);
  if (!(FirstPref[DataYear] || {})[selected]) { selected = ds.defaultSeat || "Grayndler"; }
  BuildPollChart();
  ShowCurrentComposition();
  SelectPoll(0);           // latest poll, so the seat predictions work straight away
  ClickonSeat(selected);
  var url = new URL(window.location.href);
  url.searchParams.set("map", DataYear.slice(1));
  try { window.history.replaceState(null, "", url); } catch (e) { /* some browsers refuse this on file:// */ }
}
