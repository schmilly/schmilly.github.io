

//Taken from Satckoverflow
// https://stackoverflow.com/questions/1740700/how-to-get-hex-color-value-rather-than-rgb-value
const rgb2hex = (rgb) => `#${rgb.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/).slice(1).map(n => parseInt(n, 10).toString(16).padStart(2, '0')).join('')}`

//--Seat Functions--
//
function InitalDataFirstPRef(){
  return {
    labels: [""],
    datasets: [
      {
        label: 'No Data',
        data: [100],
        borderColor: 'Gray',
        backgroundColor: 'Gray'
      }
    ]
  }
}

function CreateHorConfig(){
  var T = window.ChartTheme || function () { return { surface: "#fff" }; };
  return {
    type: 'bar',
    data: InitalDataFirstPRef(),
    options: {
      indexAxis: 'y',
      maintainAspectRatio: false,
      animation: { duration: 250 },
      layout: { padding: 0 },
      datasets: { bar: { barPercentage: 1, categoryPercentage: 1, maxBarThickness: 34 } },
      elements: {
        bar: {
          borderWidth: { left: 0, right: 2, top: 0, bottom: 0 },   // 2px gap between segments
          borderColor: function () { return T().surface; },
          borderSkipped: false,
          borderRadius: 2
        }
      },
      plugins: {
        legend: { display: false },
        title: { display: false, text: '' },
        segmentLabels: true,
        tooltip: {
          callbacks: {
            title: function () { return ""; },
            label: function (c) { return c.dataset.label + ": " + (Math.round(c.parsed.x * 10) / 10) + "%"; }
          }
        }
      },
      scales: {
        x: { display: false, stacked: true, min: 0, max: 100 },
        y: { display: false, stacked: true }
      }
    }
  };
}

function GetElcFirPref(ElcID, Data) {
  var parts = ElcID.split(".");
  var Value = (FirstPref[parts[0]] || {})[parts[1]] || {};
  var names = ((((window.SeatData || {})[parts[0]] || {}).candidates) || {})[parts[1]] || {};
  var postionInArray = 0;
  Object.entries(Value).forEach(function (element) {
    var label = partyName(element[0]);
    if (baseParty(element[0]) === "Ind" && names[element[0]]) { label = "Independent (" + names[element[0]] + ")"; }
    Data.datasets[postionInArray++] = {
      label: label,
      data: [element[1]],
      backgroundColor: partyColor(element[0])
    };
  });
  while (Data.datasets.length > postionInArray) { Data.datasets.pop(); }
  return Data;
}

function ShowVote(obj) {
  steps = document.getElementById("PrefHistory")
  if($(obj).is(":checked")){
    steps.style = "width: 100%;left: 0;"
  }else{
    steps.style = ""
  } 
}

