// Shared chart look for the Political Tool and the Net 2PP chart: Tahoma text, quiet gridlines,
// a 2px surface-coloured gap between stacked bar segments, and % labels inside wide segments.
// Colours follow the page's dark / light mode (they're read each time a chart redraws).
(function () {
  if (!window.Chart) { return; }
  window.ChartTheme = function () {
    var dark = document.documentElement.dataset.theme !== "light";
    return {
      dark: dark,
      surface: dark ? "#172238" : "#ffffff",
      grid: dark ? "rgba(170, 190, 225, 0.14)" : "rgba(20, 40, 90, 0.10)",
      zero: dark ? "rgba(220, 230, 245, 0.55)" : "rgba(20, 30, 50, 0.45)",
      text: dark ? "#c9d4e6" : "#222222",
      muted: dark ? "#93a1b8" : "#555555"
    };
  };
  Chart.defaults.font.family = 'Tahoma, "Segoe UI", Verdana, sans-serif';
  Chart.defaults.font.size = 11;
  Chart.defaults.color = function () { return ChartTheme().text; };
  Chart.defaults.plugins.tooltip.backgroundColor = "rgba(10, 20, 45, 0.92)";
  Chart.defaults.plugins.tooltip.titleFont = { weight: "bold" };
  Chart.defaults.plugins.tooltip.padding = 8;
  Chart.defaults.plugins.tooltip.cornerRadius = 3;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.pointStyle = "circle";
  Chart.defaults.plugins.legend.labels.boxWidth = 8;
  Chart.defaults.plugins.legend.labels.boxHeight = 8;
  Chart.defaults.plugins.legend.labels.padding = 14;

  function inkOn(color) {
    var c = String(color || "").replace("#", "");
    if (c.length === 3) { c = c.replace(/./g, "$&$&"); }
    if (!/^[0-9a-f]{6}/i.test(c)) { return "#000"; }
    var n = [0, 2, 4].map(function (i) { var v = parseInt(c.substr(i, 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2] > 0.3 ? "#111" : "#fff";
  }
  // "12.3%" inside each horizontal stacked segment that's wide enough to hold it
  Chart.register({
    id: "segmentLabels",
    afterDatasetsDraw: function (chart) {
      if (chart.config.type !== "bar" || chart.options.indexAxis !== "y" || !chart.options.plugins.segmentLabels) { return; }
      var ctx = chart.ctx;
      ctx.save();
      ctx.font = "bold 11px Tahoma, 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      chart.data.datasets.forEach(function (ds, i) {
        var meta = chart.getDatasetMeta(i);
        if (meta.hidden) { return; }
        meta.data.forEach(function (el, j) {
          var v = Number(ds.data[j]), w = Math.abs(el.x - el.base);
          if (!v || w < 38) { return; }
          ctx.fillStyle = inkOn(ds.backgroundColor);
          ctx.fillText((Math.round(v * 10) / 10) + "%", (el.x + el.base) / 2, el.y);
        });
      });
      ctx.restore();
    }
  });
})();
