// Pulls the "Known bugs" section out of the site's README (between the StartParlBug/EndParlBug markers)
var BugFileURL = '/README.md';

fetch(BugFileURL)
  .then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.text(); })
  .then(InsertBugs)
  .catch(function () { InsertBugs(""); });

function InsertBugs(BugText) {
  var el = document.getElementById("BugReportText");
  if (!el) { return; }
  var parts = BugText.split("[comment]: <> (StartParlBug)");
  if (parts.length < 2 || typeof showdown === "undefined") {
    el.innerHTML = "<p><small>Bug list not available.</small></p>";
    return;
  }
  var bugs = parts[1].split("[comment]: <> (EndParlBug)")[0];
  el.innerHTML = new showdown.Converter().makeHtml(bugs);
}
