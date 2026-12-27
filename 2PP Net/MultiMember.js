// Hare-Clark (Tasmania, ACT): several members per electorate, elected by quota with preferences.
// Loaded by the TAS and ACT pages after the shared Fed Parliament Mode scripts; does nothing elsewhere.
//
// The count is done party by party (not candidate by candidate), which is close enough for a prediction:
//   quota = votes / (members + 1). A party at or over the quota wins a seat and keeps counting the rest
//   (its next candidate); an independent can only win once, so their surplus moves on. When nobody has a
//   quota the lowest is knocked out and their votes move by the preference flow tables, until every seat
//   is filled. Seats per electorate: SeatData[<key>].magnitude.
(function () {
  if (!window.MultiMember) { return; }

  function magnitude(seat) {
    var sd = (window.SeatData || {})[DataYear] || {};
    return (sd.magnitude || {})[seat] || 5;
  }
  var LEAK = 0.12;  // share of a party's leftover votes that leaks out each time it wins a seat
  function single(id) { return /^Ind\d*$/.test(id); }   // one candidate, one seat at most
  window.TotalMembers = function () {
    return (ElectorateList[DataYear] || []).reduce(function (s, d) { return s + magnitude(d); }, 0);
  };
  window.Majority = function () { return Math.floor(TotalMembers() / 2) + 1; };

  // Move `amount` of party i's votes to the parties still in the count (TransferShares: flow tables,
  // the settings in the Preference Flows window, exhausted ballots)
  function moveVotes(c, i, amount, seat) {
    var idx = c.ID.map(function (id, k) { return k; }).filter(function (k) { return k === i || c.alive[k]; });
    var shares = TransferShares(idx.map(function (k) { return c.ID[k]; }), idx.map(function (k) { return c.data[k]; }), idx.indexOf(i), seat);
    var gain = c.ID.map(function () { return 0; });
    idx.forEach(function (k, j) { gain[k] = shares[j] * amount; });
    gain.forEach(function (g, k) { c.data[k] += g; });
    c.data[i] -= amount;
    return gain;
  }

  window.HareClarkCount = function (prim, seats, seat) {
    var c = { ID: prim.ID.slice(), label: prim.label.slice(), color: prim.color.slice(), data: prim.data.map(Number) };
    c.alive = c.ID.map(function () { return true; });
    var won = c.ID.map(function () { return 0; });
    var total = c.data.reduce(function (s, v) { return s + Math.max(0, v); }, 0) || 100;
    var quota = total / (seats + 1), filled = 0, steps = [], guard = 0;
    function snap(extra) {
      var s = { ids: c.ID.slice(), labels: c.label.slice(), colors: c.color.slice(), data: c.data.map(Number) };
      for (var k in extra) { s[k] = extra[k]; }
      steps.push(s);
      return s;
    }
    while (filled < seats && guard++ < 200) {
      var alive = c.ID.map(function (id, k) { return k; }).filter(function (k) { return c.alive[k] && c.data[k] > 0.0001; });
      if (!alive.length) { break; }
      var left = seats - filled;
      if (alive.length <= left && alive.every(function (k) { return single(c.ID[k]); })) {
        alive.forEach(function (k) { won[k]++; filled++; c.alive[k] = false; });
        break;
      }
      var top = alive.reduce(function (a, k) { return c.data[k] > c.data[a] ? k : a; }, alive[0]);
      if (c.data[top] >= quota - 1e-9) {
        won[top]++; filled++;
        var st = snap({ elected: top, out: top });
        if (single(c.ID[top])) {
          var surplus = c.data[top] - quota;
          c.data[top] = quota;
          c.alive[top] = false;
          st.gain = surplus > 0 ? moveVotes(c, top, surplus, seat) : c.ID.map(function () { return 0; });
          c.data[top] = 0;
        } else {
          c.data[top] -= quota;
          // most of a party's leftover votes stay with its next candidate, but some leak to other parties
          // (voters who numbered only one candidate of the party, or crossed over). Party level counting
          // would otherwise overrate the big parties.
          var leak = c.data[top] * LEAK;
          st.gain = leak > 0 ? moveVotes(c, top, leak, seat) : c.ID.map(function () { return 0; });
        }
        continue;
      }
      if (alive.length === 1) {   // nobody left to be knocked out: the last party takes what's left
        won[top] += single(c.ID[top]) ? 1 : left; filled = seats;
        break;
      }
      var low = alive.reduce(function (a, k) { return c.data[k] < c.data[a] ? k : a; }, alive[0]);
      var s2 = snap({ out: low });
      c.alive[low] = false;
      s2.gain = moveVotes(c, low, c.data[low], seat);
      c.data[low] = 0;
    }
    snap({ out: -1 });
    var bySeats = {};
    c.ID.forEach(function (id, k) { if (won[k]) { var p = baseParty(id); bySeats[p] = (bySeats[p] || 0) + won[k]; } });
    return { won: won, bySeats: bySeats, quota: 100 * quota / total, steps: steps, count: c };
  };

  function seatOrder(p) {
    var o = { ALP: 0, Grn: 1, IFC: 2, Ind: 3, JLN: 4, SFF: 5, One: 6, Nat: 7, Lib: 8 };
    return o[p] === undefined ? 3 : o[p];
  }
  function membersText(bySeats) {
    return Object.keys(bySeats).sort(function (a, b) { return bySeats[b] - bySeats[a] || seatOrder(a) - seatOrder(b); })
      .map(function (p) { return partyName(p) + " " + bySeats[p]; }).join(", ");
  }
  function topParty(bySeats, prim) {
    return Object.keys(bySeats).sort(function (a, b) { return bySeats[b] - bySeats[a] || (prim[b] || 0) - (prim[a] || 0); })[0];
  }

  window.PredictSeat = function (seat, record) {
    var prim = SeatPrimaryForCurrentSwing(seat);
    if (!prim || !prim.data.length) { return null; }
    var m = magnitude(seat);
    var r = HareClarkCount(prim, m, seat);
    var vote = {};
    prim.ID.forEach(function (id, k) { var p = baseParty(id); vote[p] = (vote[p] || 0) + Number(prim.data[k]); });
    var parties = Object.keys(r.bySeats).sort(function (a, b) { return r.bySeats[b] - r.bySeats[a] || seatOrder(a) - seatOrder(b); });
    var result = { ID: parties, label: parties.map(function (p) { return partyName(p) + " (" + r.bySeats[p] + ")"; }),
      color: parties.map(partyColor), data: parties.map(function (p) { return 100 * r.bySeats[p] / m; }), steps: r.steps };
    var w = topParty(r.bySeats, vote);
    return { result: result, winner: w, index: parties.indexOf(w), bySeats: r.bySeats, quota: r.quota, members: m };
  };

  window.SimulatePrefChart = function (seat) {
    var p = PredictSeat(seat, true);
    if (!p) { logConsole("Pick a poll (or set a custom swing) to predict " + seat); return undefined; }
    ArrayToChartJS(p.result, FinalPredictPref.data);
    FinalPredictPref.update();
    var el = document.getElementById("Winner");
    el.innerText = membersText(p.bySeats);
    el.style.backgroundColor = partyColor(p.winner);
    el.style.color = "#000";
    var steps = p.result.steps, h = document.getElementById("PrefHistory");
    if (h) {
      h.innerHTML = steps.filter(function (s) { return s.out >= 0; }).map(function (s, n) {
        return (n + 1) + ") " + (s.elected !== undefined ? "<b>" + s.labels[s.elected] + "</b> reaches the quota and wins a seat" :
          "<b>" + s.labels[s.out] + "</b> knocked out with " + s.data[s.out].toFixed(2) + "%");
      }).join("<br>");
    }
    if (window.DrawFlowSteps) {
      DrawFlowSteps(steps, membersText(p.bySeats), { line: p.quota, lineLabel: "Quota: " + p.quota.toFixed(1) + "%", winnerLabel: "Elected" });
    }
    return p.winner;
  };

  // Colour the chamber: one circle per member, data-seat = electorate
  function colourChamber(listFor) {
    var svg = document.getElementById("Parliament");
    if (!svg) { return; }
    (ElectorateList[DataYear] || []).forEach(function (seat) {
      var parties = listFor(seat).slice().sort(function (a, b) { return seatOrder(a) - seatOrder(b); });
      svg.querySelectorAll('[data-seat="' + seat + '"]').forEach(function (el, i) {
        el.style.fill = partyColor(parties[i] || "Oth");
        el.classList.add("seat");
        el.onclick = function () { ClickonSeat(seat); };
      });
    });
  }
  function currentMembers(seat) {
    var sd = (window.SeatData || {})[DataYear] || {};
    return (sd.members || {})[seat] || (sd.electedMembers || {})[seat] || [];
  }
  var setup = window.SetupSVG;
  window.SetupSVG = function (Parliament, MapMode, Year) {
    setup(Parliament, MapMode, Year);
    if (!MapMode) { colourChamber(currentMembers); }
  };

  window.ShowCurrentComposition = function () {
    ParliamentRendered = false;
    var counts = {};
    (ElectorateList[DataYear] || []).forEach(function (s) {
      currentMembers(s).forEach(function (p) { p = baseParty(p); counts[p] = (counts[p] || 0) + 1; });
    });
    SeatCountTable(counts, null, "Current members (" + TotalMembers() + " seats, " + Majority() + " for a majority)");
  };

  window.renderParliment = function (List, Year) {
    if (!CustomSwing && (SelectedPollPos === undefined || !RawData[SelectedPollPos])) {
      logConsole("Pick a poll or set a custom swing before predicting every seat", "error");
      return;
    }
    ParliamentRendered = true;
    var counts = {}, predicted = {};
    var mapSvg = document.getElementById("Map");
    (List[Year] || []).forEach(function (seat) {
      var p;
      try { p = PredictSeat(seat, false); } catch (e) { logConsole("Couldn't predict " + seat + ": " + e.message, "error"); }
      if (!p) { return; }
      var l = [];
      Object.keys(p.bySeats).forEach(function (party) {
        counts[party] = (counts[party] || 0) + p.bySeats[party];
        for (var i = 0; i < p.bySeats[party]; i++) { l.push(party); }
      });
      predicted[seat] = l;
      var el = mapSvg && mapSvg.getElementById(seat);
      if (el) { el.style.fill = partyColor(p.winner); }
    });
    colourChamber(function (s) { return predicted[s] || []; });
    var poll = CustomSwing ? "custom swing" : RawData[SelectedPollPos][1] + " " + RawData[SelectedPollPos][0];
    SeatCountTable(counts, BaselineCount, "Predicted members from " + poll + " (" + Majority() + " for a majority). Change since the " +
      MapDatasets[DataYear].baseYear + " election in brackets. Map: the party with the most members in each electorate");
    if (selected) { UpdatePollBar(); }
  };
})();
