// Office 2003 style menu bar, shared by the front page and the Political Tool pages.
// Click (or tap) a menu to open it; while one is open, moving the mouse to another menu opens that
// one, as in Office. Arrow keys, Enter and Escape work too. Items with data-action="..." run an
// action below; a menu with data-window-list fills itself with the page's windows.
(function () {
  var bar = document.querySelector(".menubar");
  if (!bar) { return; }
  var hover = window.matchMedia("(hover: hover) and (pointer: fine)");
  var current = null;

  // ---- Window menu: one entry per window on the page
  document.querySelectorAll("[data-window-list]").forEach(function (ul) {
    var n = 0;
    document.querySelectorAll("article.window").forEach(function (win) {
      var title = win.querySelector(".title-bar > a, .title-bar > span");
      if (!title) { return; }
      if (!win.id) { win.id = "win-" + title.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"); }
      n++;
      var li = document.createElement("li");
      li.setAttribute("role", "none");
      li.innerHTML = '<a class="menu-item" role="menuitem" href="#' + win.id + '"><span class="mi-icon" aria-hidden="true"></span>' +
        '<span class="mi-label">' + (n < 10 ? "<u>" + n + "</u> " : "") + title.textContent.trim() + "</span></a>";
      ul.appendChild(li);
    });
    if (!n) { ul.closest(".menubar-entry").hidden = true; }
  });

  var tops = Array.prototype.slice.call(bar.querySelectorAll(".menu-top")).filter(function (b) {
    return !b.closest("[hidden]");
  });

  function items(menu) {
    return Array.prototype.slice.call(menu.querySelectorAll(":scope > li > .menu-item")).filter(function (el) {
      return el.offsetParent !== null && el.getAttribute("aria-disabled") !== "true";
    });
  }
  function closeSubs(root) {
    root.querySelectorAll(".has-sub.open").forEach(function (li) {
      li.classList.remove("open");
      li.querySelector(".menu-item").setAttribute("aria-expanded", "false");
    });
  }
  function close() {
    if (!current) { return; }
    closeSubs(current.parentElement);
    current.setAttribute("aria-expanded", "false");
    current.parentElement.classList.remove("open");
    current = null;
  }
  function open(btn, focusFirst) {
    if (current !== btn) {
      close();
      current = btn;
      btn.setAttribute("aria-expanded", "true");
      btn.parentElement.classList.add("open");
    }
    if (focusFirst) { var f = items(btn.nextElementSibling)[0]; if (f) { f.focus(); } }
  }
  function toggleSub(li, state) {
    var on = state === undefined ? !li.classList.contains("open") : state;
    Array.prototype.forEach.call(li.parentElement.children, function (sib) {
      if (sib !== li && sib.classList.contains("open")) { closeSubs(sib.parentElement); }
    });
    li.classList.toggle("open", on);
    li.querySelector(".menu-item").setAttribute("aria-expanded", String(on));
    if (!on) { closeSubs(li); }
  }

  tops.forEach(function (btn, i) {
    btn.addEventListener("click", function () {
      if (current === btn) { close(); } else { open(btn, false); }
    });
    btn.addEventListener("mouseenter", function () {
      if (current && current !== btn && hover.matches) { open(btn, false); btn.focus(); }
    });
    btn.addEventListener("keydown", function (e) {
      e.stopPropagation();   // the menu bar's own handler below is for items inside the menus
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); open(btn, true); }
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var next = tops[(i + (e.key === "ArrowRight" ? 1 : tops.length - 1)) % tops.length];
        var wasOpen = !!current; close(); next.focus(); if (wasOpen) { open(next, true); }
      }
      if (e.key === "Escape" && current) { e.preventDefault(); close(); btn.focus(); }
    });
  });

  bar.querySelectorAll(".has-sub").forEach(function (li) {
    var trigger = li.querySelector(".menu-item");
    trigger.addEventListener("click", function (e) { e.preventDefault(); toggleSub(li); });
    li.addEventListener("mouseenter", function () { if (hover.matches) { toggleSub(li, true); } });
    li.addEventListener("mouseleave", function () { if (hover.matches) { toggleSub(li, false); } });
  });

  bar.addEventListener("keydown", function (e) {
    var el = document.activeElement;
    if (!el.classList.contains("menu-item")) { return; }
    var menu = el.closest("ul"), list = items(menu), k = list.indexOf(el), li = el.parentElement;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      list[(k + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length].focus();
    } else if (e.key === "ArrowRight" && li.classList.contains("has-sub")) {
      e.preventDefault(); toggleSub(li, true); items(li.querySelector("ul"))[0].focus();
    } else if (e.key === "ArrowLeft" && menu.classList.contains("submenu")) {
      e.preventDefault(); var parent = menu.parentElement; toggleSub(parent, false); parent.querySelector(".menu-item").focus();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault(); var t = tops.indexOf(current);
      open(tops[(t + (e.key === "ArrowRight" ? 1 : tops.length - 1)) % tops.length], true);
    } else if (e.key === "Escape") {
      e.preventDefault(); var b = current; close(); if (b) { b.focus(); }
    }
  });

  // ---- Win95 dialog box
  var dialog = document.createElement("dialog");
  dialog.className = "window dialog95";
  dialog.innerHTML = '<div class="title-bar"><span class="dlg-title"></span><div class="title-controls">' +
    '<button class="btn-close" aria-label="Close" data-close></button></div></div>' +
    '<div class="window-body"><div class="dlg-body"></div><p class="dlg-buttons"><button class="btn95" data-close>OK</button></p></div>';
  document.body.appendChild(dialog);
  dialog.addEventListener("click", function (e) {
    if (e.target.closest("[data-close]") || e.target === dialog) { dialog.close(); }
  });
  function showDialog(title, html) {
    dialog.querySelector(".dlg-title").textContent = title;
    dialog.querySelector(".dlg-body").innerHTML = html;
    if (dialog.showModal) { dialog.showModal(); } else { dialog.setAttribute("open", ""); }
    dialog.querySelector(".dlg-buttons .btn95").focus();
  }
  window.showDialog95 = showDialog;

  // ---- Actions
  var zoom = 1;
  var page = document.querySelector(".page") || document.querySelector("main");
  function setZoom(z) {
    zoom = Math.round(Math.min(1.6, Math.max(0.7, z)) * 10) / 10;
    if (page) { page.style.zoom = zoom === 1 ? "" : zoom; }
  }
  var tips = [
    "You can drag the Coalition preferences slider in Parliament Mode and watch the seat count change.",
    "Every dispute on the Struggle Map has its own link you can share.",
    "Press Alt... no wait, this isn't really Office. Click a menu instead!",
    "Magpie.Red does IT support, repairs, hosting and software, all from Fremantle.",
    "Working people deserve the world!",
    "Need an app built? Hang was built through Magpie.Red."
  ];
  var actions = {
    "print": function () { window.print(); },
    "zoom-in": function () { setZoom(zoom + 0.1); },
    "zoom-out": function () { setZoom(zoom - 0.1); },
    "zoom-reset": function () { setZoom(1); },
    "fullscreen": function () {
      if (document.fullscreenElement) { document.exitFullscreen(); }
      else { document.documentElement.requestFullscreen(); }
    },
    "copy-link": function () {
      var url = location.href.split("#")[0];
      var done = function () { showDialog("Copy", "<p>Copied the link to this page:</p><p><code>" + url + "</code></p>"); };
      if (navigator.clipboard) { navigator.clipboard.writeText(url).then(done, function () { showDialog("Copy", "<p>Your browser blocked copying. The link is:</p><p><code>" + url + "</code></p>"); }); }
      else { done(); }
    },
    "find": function () {
      var q = window.prompt("Find what:");
      if (!q) { return; }
      if (!(window.find && window.find(q))) { showDialog("Find", "<p>Couldn't find \u201c" + q.replace(/</g, "&lt;") + "\u201d on this page.</p>"); }
    },
    "select-all": function () { var s = window.getSelection(); s.selectAllChildren(page || document.body); },
    "insert-date": function () {
      showDialog("Date and Time", "<p>" + new Date().toLocaleString("en-AU", { dateStyle: "full", timeStyle: "short" }) + "</p>");
    },
    "word-count": function () {
      var text = (page || document.body).innerText, words = (text.match(/\S+/g) || []).length;
      showDialog("Word Count", "<table class='dlg-table'><tr><td>Windows</td><td>" + document.querySelectorAll("article.window").length +
        "</td></tr><tr><td>Words</td><td>" + words.toLocaleString() + "</td></tr><tr><td>Characters</td><td>" + text.length.toLocaleString() + "</td></tr></table>");
    },
    "tip": function () {
      showDialog("Tip of the Day", "<p class='dlg-tip'><span class='ico ico-bulb'></span> <b>Did you know...</b></p><p>" + tips[Math.floor(Math.random() * tips.length)] + "</p>");
    },
    "shortcuts": function () {
      showDialog("Keyboard Shortcuts", "<table class='dlg-table'><tr><td>Tab</td><td>Move to the menu bar</td></tr>" +
        "<tr><td>\u2190 \u2192</td><td>Move between menus</td></tr><tr><td>\u2193 or Enter</td><td>Open a menu</td></tr>" +
        "<tr><td>\u2191 \u2193</td><td>Move through a menu</td></tr><tr><td>Esc</td><td>Close the menu</td></tr></table>" +
        "<p><small>The other shortcuts shown in the menus are just for looks.</small></p>");
    },
    "about": function () {
      showDialog("About Schmilly Systems", "<p><b>Schmilly Systems</b> 2026<br>Version 12.24 (Build 3:3)</p>" +
        "<p>Developer, economist and Magpie.Red co-op member, based in Fremantle.</p>" +
        "<p><small>This product is licensed to:<br>You &hearts;</small></p>");
    }
  };
  ["cat", "fist", "flag"].forEach(function (g) {
    actions["picture-" + g] = function () {
      var src = { cat: "Cat.gif", fist: "Fist.gif", flag: "Flag.gif" }[g];
      showDialog("Insert Picture", "<p style='text-align:center'><img src='" + (window.SiteRoot || "") + src + "' alt='" + g + "' style='max-width:200px;max-height:200px'></p>");
    };
  });
  ["stars", "teal", "navy"].forEach(function (bg) {
    actions["bg-" + bg] = function () {
      document.body.classList.remove("bg-teal", "bg-navy");
      if (bg !== "stars") { document.body.classList.add("bg-" + bg); }
      bar.querySelectorAll("[data-action^=bg-]").forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.action === "bg-" + bg)); });
    };
  });
  if (!document.documentElement.requestFullscreen) {   // e.g. iPhone Safari
    document.querySelectorAll("[data-action=fullscreen]").forEach(function (b) { b.parentElement.hidden = true; });
  }
  // data-action="check:<id>" ticks/unticks the page's own checkbox <id> (and runs its onchange)
  bar.querySelectorAll('[data-action^="check:"]').forEach(function (b) {
    var box = document.getElementById(b.dataset.action.slice(6));
    if (box) { b.setAttribute("aria-checked", String(box.checked)); }
    actions[b.dataset.action] = function () {
      if (!box) { return; }
      box.click();
      b.setAttribute("aria-checked", String(box.checked));
    };
  });
  document.querySelectorAll("[data-action]").forEach(function (b) {
    b.addEventListener("click", function () { close(); var f = actions[b.dataset.action] || (window.MenuActions || {})[b.dataset.action]; if (f) { f(b); } });
  });
  bar.querySelectorAll("[data-toggle]").forEach(function (b) {
    b.addEventListener("click", function () {
      var el = document.getElementById(b.dataset.toggle), on = b.getAttribute("aria-checked") !== "true";
      b.setAttribute("aria-checked", String(on));
      if (el) { el.hidden = !on; }
      close();
    });
  });

  bar.querySelectorAll("a.menu-item").forEach(function (a) { a.addEventListener("click", close); });

  // ---- Pin the top bar (title bar, menus and toolbar) so it stays at the top while scrolling
  var chrome = document.querySelector(".app-chrome");
  var pinControls = document.querySelectorAll('[data-action="pin"]');
  function chromeHeight() {
    document.documentElement.style.setProperty("--chrome-h",
      (document.body.classList.contains("chrome-pinned") && chrome ? chrome.offsetHeight : 0) + "px");
  }
  function setPinned(on, save) {
    document.body.classList.toggle("chrome-pinned", on);
    pinControls.forEach(function (b) {
      if (b.classList.contains("tb-btn")) {
        b.setAttribute("aria-pressed", String(on));
        b.title = on ? "Unpin the toolbar" : "Pin the toolbar to the top";
        var i = b.querySelector(".ico");
        if (i) { i.className = "ico " + (on ? "ico-pin" : "ico-unpin"); }
      } else {
        b.setAttribute("aria-checked", String(on));
      }
    });
    if (save) { try { localStorage.setItem("chromePinned", on ? "1" : "0"); } catch (e) { /* storage off */ } }
    chromeHeight();
  }
  if (chrome) {
    var stored = null;
    try { stored = localStorage.getItem("chromePinned"); } catch (e) { /* storage off */ }
    setPinned(stored === null ? !window.matchMedia("(max-width: 600px)").matches : stored === "1", false);
    actions.pin = function () { setPinned(!document.body.classList.contains("chrome-pinned"), true); };
    window.addEventListener("resize", chromeHeight);
  }

  // ---- Close (title bar X on the Political Tool): play a closing animation, then go to the front page
  actions["app-close"] = function () {
    var home = (window.SiteRoot || "../../") + "index.html";
    var s = screenRect();
    document.body.classList.add("app-hidden");
    zoomOutline(s, { left: s.width / 2 - 40, top: s.height / 2 - 20, width: 80, height: 40 }, function () { location.href = home; });
  };
  // Minimise the whole page to a taskbar button (bottom left); clicking it brings the page back
  actions["app-min"] = function () {
    if (document.body.classList.contains("app-minimised")) { return; }
    document.body.classList.add("app-hidden");
    zoomOutline(screenRect(), taskbarRect(), function () {
      document.body.classList.remove("app-hidden");
      document.body.classList.add("app-minimised");
      var t = document.createElement("button");
      t.className = "taskbar-button";
      t.type = "button";
      var title = document.querySelector(".app-title");
      t.innerHTML = '<img src="' + (document.querySelector(".app-icon") || {}).src + '" alt="" width="16" height="16"> ' +
        (title ? title.textContent : document.title);
      t.title = "Restore";
      document.body.appendChild(t);
      t.focus();
      t.addEventListener("click", function () {
        t.remove();
        zoomOutline(taskbarRect(), screenRect(), function () { document.body.classList.remove("app-minimised"); });
      });
    });
  };

  // ---- Retro "zooming outline" animation, like Windows 3.1 / 95 drew when a window was maximised
  function zoomOutline(from, to, done) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { done(); return; }
    var steps = 9, i = 0, boxes = [];
    (function step() {
      i++;
      var t = i / steps, b = document.createElement("div");
      b.className = "zoom-outline";
      b.style.left = from.left + (to.left - from.left) * t + "px";
      b.style.top = from.top + (to.top - from.top) * t + "px";
      b.style.width = from.width + (to.width - from.width) * t + "px";
      b.style.height = from.height + (to.height - from.height) * t + "px";
      document.body.appendChild(b);
      boxes.push(b);
      if (boxes.length > 3) { boxes.shift().remove(); }   // keep a short trail
      if (i < steps) { setTimeout(step, 28); }
      else { setTimeout(function () { boxes.forEach(function (x) { x.remove(); }); done(); }, 60); }
    })();
  }
  var screenRect = function () { return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }; };
  // One plain white frame over everything, then go to the new page
  function whiteThenGo(url) {
    var w = document.createElement("div");
    w.className = "white-frame";
    document.body.appendChild(w);
    requestAnimationFrame(function () { requestAnimationFrame(function () { location.href = url; }); });
  }
  // Firefox (and Safari) keep the page in memory when you leave it, so pressing Back shows it exactly as it
  // was left: mid-animation, under the white frame. Clear that whenever the page is shown again.
  window.addEventListener("pageshow", function () {
    document.querySelectorAll(".white-frame, .zoom-outline").forEach(function (x) { x.remove(); });
    document.body.classList.remove("app-hidden");
  });
  // Where a minimised window "goes": the bottom-left corner, like a taskbar button
  var taskbarRect = function () { return { left: 4, top: window.innerHeight - 30, width: 160, height: 26 }; };

  // ---- Window buttons on the front page cards
  document.querySelectorAll("article.window").forEach(function (win) {
    var t = win.querySelector(".title-bar > a, .title-bar > span"), name = t ? t.textContent.trim() : "window";
    var ctr = win.querySelector(".title-controls");
    if (!ctr) { return; }
    ctr.removeAttribute("aria-hidden");
    var page = win.dataset.page || (t && t.tagName === "A" && t.getAttribute("href")) || "";
    [["btn-min", "Minimise " + name], ["btn-exp", page ? "Open " + name : "Maximise " + name], ["btn-close", "Close " + name]].forEach(function (p) {
      var b = ctr.querySelector("." + p[0]);
      if (!b) { return; }
      b.removeAttribute("tabindex");
      b.setAttribute("aria-label", p[1]);
      b.title = p[1];
      b.type = "button";
    });
    ctr.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) { return; }
      if (b.classList.contains("btn-min")) {
        win.classList.remove("maximised");
        var full = win.getBoundingClientRect(), bar = win.querySelector(".title-bar").getBoundingClientRect();
        if (win.classList.contains("minimised")) {
          win.classList.remove("minimised");
          b.setAttribute("aria-label", "Minimise " + name);
          zoomOutline(bar, win.getBoundingClientRect(), function () {});
        } else {
          zoomOutline(full, bar, function () { win.classList.add("minimised"); b.setAttribute("aria-label", "Restore " + name); });
        }
      } else if (b.classList.contains("btn-exp")) {
        var from = win.getBoundingClientRect();
        if (page) { zoomOutline(from, screenRect(), function () { whiteThenGo(page); }); return; }
        win.classList.remove("minimised");
        if (win.classList.contains("maximised")) { win.classList.remove("maximised"); return; }
        zoomOutline(from, { left: 8, top: 8, width: window.innerWidth - 16, height: window.innerHeight - 16 },
          function () { win.classList.add("maximised"); });
      } else if (b.classList.contains("btn-close")) {
        var rc = win.getBoundingClientRect();
        win.style.visibility = "hidden";
        zoomOutline(rc, { left: rc.left + rc.width / 2 - 20, top: rc.top + rc.height / 2 - 10, width: 40, height: 20 }, function () {
          win.hidden = true; win.style.visibility = ""; win.classList.remove("maximised");
        });
      }
    });
  });
  // Picking a closed or minimised window from the Window menu brings it back
  bar.querySelectorAll("[data-window-list] a").forEach(function (a) {
    a.addEventListener("click", function () {
      var win = document.getElementById(a.getAttribute("href").slice(1));
      if (win) { win.hidden = false; win.classList.remove("minimised"); }
    });
  });
  document.addEventListener("keydown", function (e) {
    var w = document.querySelector("article.window.maximised");
    if (e.key === "Escape" && w && !dialog.open) { w.classList.remove("maximised"); }
  });
  bar.addEventListener("click", function (e) {
    if (e.target.closest(".menu-item[aria-disabled=true]")) { e.preventDefault(); }
  });
  document.addEventListener("click", function (e) { if (!bar.contains(e.target)) { close(); } });
  bar.addEventListener("focusout", function (e) { if (!bar.contains(e.relatedTarget)) { close(); } });
})();
