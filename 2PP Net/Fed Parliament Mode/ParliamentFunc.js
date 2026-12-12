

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
  return {
    type: 'bar',
    data: InitalDataFirstPRef(),
    options: {

      indexAxis: 'y',
      maintainAspectRatio: false,
      // Elements options apply to all of the options unless overridden in a dataset
      // In this case, we are setting the border of each horizontal bar to be 2px wide
      elements: {
        bar: {
          borderWidth: 2,
        }
      },
      plugins: {
        legend: {
          display: false,
        },
        title: {
          display: false,
          text: ''
        }
      },
      scales: {
        x: {
          ticks: {
            display: false
          },
          stacked: true,
          max:100
        },
        y: {
          ticks:{
            display:false
          },
          stacked: true,
          max:100,
        },
      },
    },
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

