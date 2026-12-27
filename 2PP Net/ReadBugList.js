// Shows the "Known bugs" list from the Political Tool's README (between the StartParlBug/EndParlBug markers).
// The README sits next to this folder's pages: "2PP Net/README.md" (also the README of the Schmilly-Political-Tool repo).
var BugFileURLs = ["../README.md", "./README.md"];

(function load(i) {
  if (window.location.protocol === "file:") {   // browsers won't let a page opened from disk read other files
    InsertBugs("", "The bug list shows when the page is online, or see README.md in the 2PP Net folder.");
    return;
  }
  if (i >= BugFileURLs.length) { InsertBugs(""); return; }
  fetch(BugFileURLs[i])
    .then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.text(); })
    .then(function (t) { if (t.indexOf("(StartParlBug)") < 0) { throw new Error("no bug list"); } InsertBugs(t); })
    .catch(function () { load(i + 1); });
})(0);

function InsertBugs(BugText, note) {
  var el = document.getElementById("BugReportText");
  if (!el) { return; }
  var parts = BugText.split("[comment]: <> (StartParlBug)");
  if (parts.length < 2 || typeof showdown === "undefined") {
    el.innerHTML = "<p><small>" + (note || "Bug list not available.") + "</small></p>";
    return;
  }
  var bugs = parts[1].split("[comment]: <> (EndParlBug)")[0];
  el.innerHTML = new showdown.Converter().makeHtml(bugs);
}
