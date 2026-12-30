// Rdzeń aplikacji: pomocnicze funkcje, ikony, nawigacja, router, indeks ćwiczeń i silnik sesji ćwiczeń.
(function () {
  "use strict";
  var S = window.STORE, B = window.BANK;
  var C1 = window.C1 = { views: {} };
  var app = document.getElementById("app");
  C1.app = app;
  C1.LEVELS = ["B1", "B2", "C1", "C2"];

  // ---------- Ikony (Material Symbols, Apache 2.0) ----------
  var I = C1.ICONS = {
    home: '<svg viewBox="0 0 24 24"><path d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3z"/></svg>',
    exam: '<svg viewBox="0 0 24 24"><path d="M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm-2 14-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9z"/></svg>',
    ear: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0-9 9v7a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2H5v-1a7 7 0 0 1 14 0v1h-1a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-7a9 9 0 0 0-9-9z"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M2 6.5C3.8 5.5 6 5 8 5s3.4.5 4 1v13c-.9-.6-2.3-1-4-1s-4 .4-6 1.4z"/><path d="M13 6c.5-.4 1.3-.7 2.2-.9V14l1.6-1.3 1.6 1.3V4.7c1.3.2 2.5.6 3.6 1.3v13.4c-2-1-4.3-1.4-6-1.4s-2.9.4-3 1z"/></svg>',
    grammar: '<svg viewBox="0 0 24 24"><path d="M21 5c-1.1-.35-2.3-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5.3-3a5.3 5.3 0 0 1-10.6 0H5c0 3.4 2.7 6.2 6 6.7V21h2v-3.3c3.3-.5 6-3.3 6-6.7z"/></svg>',
    words: '<svg viewBox="0 0 24 24"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM7 9h10v2H7zm6 5H7v-2h6zm4-6H7V6h10z"/></svg>',
    error: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-2h2zm0-4h-2V7h2z"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M12 4V1L8 5l4 4V6a6 6 0 0 1 6 6 6 6 0 0 1-.7 2.8l1.46 1.46A8 8 0 0 0 12 4zm0 14a6 6 0 0 1-6-6c0-1 .25-1.97.7-2.8L5.24 7.74A8 8 0 0 0 12 20v3l4-4-4-4z"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path d="M19.14 12.94a7 7 0 0 0 .05-.94 7 7 0 0 0-.05-.94l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.5.42l-.36 2.54a7.3 7.3 0 0 0-1.62.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.48a.5.5 0 0 0 .12.61l2.03 1.58a7 7 0 0 0 0 1.88l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.12.22.38.3.6.22l2.39-.96c.5.38 1.04.7 1.62.94l.36 2.54c.05.24.26.42.5.42h3.8c.25 0 .46-.18.5-.42l.36-2.54a7 7 0 0 0 1.62-.94l2.39.96c.22.08.48 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.61zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M9 4l1.8 5.2L16 11l-5.2 1.8L9 18l-1.8-5.2L2 11l5.2-1.8zM18 2l.9 2.1L21 5l-2.1.9L18 8l-.9-2.1L15 5l2.1-.9z"/></svg>',
    fire: '<svg viewBox="0 0 24 24"><path d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14a8 8 0 0 0 16 0C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'
  };

  // ---------- Pomocnicze ----------
  var esc = C1.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  C1.rich = function (s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[\[(.+?)\]\]/g, "<u>$1</u>").replace(/\n/g, "<br>");
  };
  var toastTimer;
  C1.toast = function (msg) {
    var t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2800);
  };
  var norm = C1.norm = function (s) {
    return String(s).toLowerCase().replace(/[–—]/g, "-").replace(/[.,!?;:«»„”"()]/g, " ").replace(/\s+/g, " ").trim();
  };
  var plain = function (s) { return norm(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l"); };
  var shuffle = C1.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  C1.plural = function (n, one, few, many) {
    if (n === 1) return one;
    var d = n % 10, h = n % 100;
    return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
  };
  C1.pct = function (a, b) { return b ? Math.round(a / b * 100) : 0; };
  C1.fmtMin = function (sec) {
    var m = Math.round(sec / 60);
    return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min";
  };
  C1.fmtDate = function (t) {
    var d = new Date(t);
    return d.getDate() + "." + ("0" + (d.getMonth() + 1)).slice(-2) + "." + d.getFullYear();
  };
  C1.clock = function (sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ":" + ("0" + m).slice(-2) : m) + ":" + ("0" + s).slice(-2);
  };
  C1.confirmBox = function (msg, okLabel, onOk) {
    var wrap = document.createElement("div");
    wrap.className = "modal";
    wrap.innerHTML = '<div class="modal-card"><p>' + esc(msg) + '</p><div class="actions"><button class="btn ghost" data-x>Anuluj</button><button class="btn danger" data-ok>' + esc(okLabel) + "</button></div></div>";
    document.body.appendChild(wrap);
    wrap.querySelector("[data-x]").onclick = function () { wrap.remove(); };
    wrap.querySelector("[data-ok]").onclick = function () { wrap.remove(); onOk(); };
  };

  // ---------- Indeks ćwiczeń ----------
  var topicCat = {};
  (window.KATEGORIE || []).forEach(function (k) { k.topics.forEach(function (t) { topicCat[t] = k.id; }); });
  C1.catOf = function (topicId) { return topicCat[topicId.replace(/^(b1|b2|c1|c2)-/, "")] || "inne"; };
  C1.catName = function (id) {
    if (id === "czytanie") return "Czytanie";
    var k = (window.KATEGORIE || []).filter(function (x) { return x.id === id; })[0];
    return k ? k.nazwa : "Inne";
  };
  var ITEMS = C1.ITEMS = {};
  B.topics.forEach(function (t) {
    var cat = C1.catOf(t.id);
    t.cat = cat;
    t.items.forEach(function (raw, i) {
      ITEMS[t.id + "-" + (i + 1)] = { raw: raw, sec: t.section, cat: cat, level: t.level, topic: t, instruction: t.instruction };
    });
  });
  B.reading.forEach(function (r) {
    r.items.forEach(function (raw, i) {
      ITEMS["r:" + r.id + "-" + (i + 1)] = { raw: raw, sec: "czytanie", cat: "czytanie", level: r.level, reading: r };
    });
  });

  function parseItem(raw) {
    var a = raw[1];
    if (a.charAt(0) === "=") return { q: raw[0], type: "input", answers: a.slice(1).split("|"), expl: raw[2] || "" };
    var correct = null;
    var opts = a.split("|").map(function (o) { if (o.charAt(0) === "*") { correct = o.slice(1); return correct; } return o; });
    return { q: raw[0], type: "choice", options: opts, answer: correct, expl: raw[2] || "" };
  }
  C1.prepare = function (id) {
    var e = ITEMS[id];
    if (!e) return null;
    var it = parseItem(e.raw);
    it.id = id; it.sec = e.sec; it.cat = e.cat; it.level = e.level;
    it.instruction = e.instruction; it.topicTitle = e.topic ? e.topic.title : e.reading.title;
    var ru = (window.WYJ_RU || {})[id];
    if (ru && S.data.settings.explainRu !== false) { it.explPl = it.expl; it.expl = ru; }
    if (it.type === "choice") {
      var letters = it.options.every(function (o) { return /^[A-Z](\.|$)/.test(o); });
      var fixed = it.options.every(function (o) { return /^(TAK|NIE|BI|Prawda|Fałsz|Brak informacji)$/.test(o); });
      it.shown = letters ? it.options.slice().sort() : fixed ? it.options.slice() : shuffle(it.options);
    }
    return it;
  };
  C1.isCorrect = function (it, ans) {
    if (it.type === "choice") return ans === it.answer;
    return it.answers.map(norm).indexOf(norm(ans || "")) !== -1;
  };
  C1.nearMiss = function (it, ans) {
    return it.type === "input" && ans && !C1.isCorrect(it, ans) && it.answers.map(plain).indexOf(plain(ans)) !== -1;
  };
  C1.answerText = function (it) { return it.type === "choice" ? it.answer : it.answers[0]; };

  // ---------- Układ: nawigacja ----------
  C1.NAV = [
    { id: "", label: "Start", icon: "home" },
    { id: "egzamin", label: "Egzamin próbny", icon: "exam" },
    { id: "sluchanie", label: "Słuchanie", icon: "ear" },
    { id: "czytanie", label: "Czytanie", icon: "book" },
    { id: "gramatyka", label: "Gramatyka", icon: "grammar" },
    { id: "pisanie", label: "Pisanie", icon: "pen" },
    { id: "mowienie", label: "Mówienie", icon: "mic" },
    { id: "slownictwo", label: "Słownictwo", icon: "words" },
    { id: "bledy", label: "Moje błędy", icon: "error" },
    { id: "powtorki", label: "Powtórki", icon: "repeat" },
    { id: "statystyki", label: "Statystyki", icon: "chart" },
    { id: "ustawienia", label: "Ustawienia", icon: "gear" }
  ];
  var TABS = ["", "egzamin", "powtorki", "statystyki", "menu"];

  function shell() {
    if (document.getElementById("side")) return;
    var side = document.createElement("nav");
    side.id = "side"; side.className = "side";
    side.innerHTML = '<div class="brand">Certyfikat <b>C1</b></div>' + C1.NAV.map(function (n) {
      return '<a href="#/' + n.id + '" data-nav="' + n.id + '">' + I[n.icon] + "<span>" + n.label + "</span></a>";
    }).join("");
    var tab = document.createElement("nav");
    tab.id = "tabbar"; tab.className = "tabbar";
    tab.innerHTML = [["", "Start", "home"], ["egzamin", "Egzamin", "exam"], ["powtorki", "Powtórki", "repeat"], ["statystyki", "Postępy", "chart"], ["menu", "Menu", "menu"]]
      .map(function (t) { return '<a href="#/' + t[0] + '" data-tab="' + t[0] + '">' + I[t[2]] + "<span>" + t[1] + "</span></a>"; }).join("");
    document.body.insertBefore(side, app);
    document.body.appendChild(tab);
  }
  function markNav(first) {
    document.querySelectorAll("[data-nav]").forEach(function (a) { a.classList.toggle("on", a.dataset.nav === first); });
    var tabFirst = TABS.indexOf(first) !== -1 ? first : "menu";
    document.querySelectorAll("[data-tab]").forEach(function (a) { a.classList.toggle("on", a.dataset.tab === tabFirst); });
  }

  // ---------- Renderowanie ----------
  C1.render = function (html, opts) {
    opts = opts || {};
    document.body.classList.toggle("focus", !!opts.focus);   // tryb skupienia: bez nawigacji (ćwiczenia, egzamin)
    app.innerHTML = '<div class="view">' + html + "</div>";
    C1.bindGo();
  };
  C1.bindGo = function (root) {
    (root || app).querySelectorAll("[data-go]").forEach(function (b) {
      b.onclick = function () { C1.go(b.dataset.go); };
    });
  };
  C1.head = function (title, sub, back) {
    return '<header class="page-head">' + (back !== undefined ? '<button class="back" data-go="' + back + '" aria-label="Wstecz">' + I.back + "</button>" : "") +
      '<div><h1 class="page-title">' + esc(title) + "</h1>" + (sub ? '<div class="page-sub">' + sub + "</div>" : "") + "</div></header>";
  };
  C1.row = function (go, icon, title, desc, meta, trailing) {
    return '<button class="row" data-go="' + go + '"><div class="row-icon' + (icon.length < 4 ? " num" : "") + '">' + (I[icon] || esc(icon)) +
      '</div><div class="row-body"><div class="row-title">' + esc(title) + "</div>" +
      (desc ? '<div class="row-desc">' + esc(desc) + "</div>" : "") + (meta ? '<div class="meta">' + meta + "</div>" : "") +
      "</div>" + (trailing || I.chev) + "</button>";
  };
  C1.ring = function (pct, size) {
    size = size || 34; var r = size / 2 - 3, c = 2 * Math.PI * r;
    return '<svg class="ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '"><circle class="bg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '"/><circle class="fg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r +
      '" stroke-dasharray="' + c + '" stroke-dashoffset="' + c * (1 - Math.max(0, Math.min(1, pct))) + '" transform="rotate(-90 ' + size / 2 + " " + size / 2 + ')"/></svg>';
  };
  C1.levelPicker = function (cur, base) {
    return '<div class="seg" role="group" aria-label="Poziom">' + C1.LEVELS.map(function (l) {
      return '<button data-go="' + base + "/" + l + '" aria-pressed="' + (l === cur) + '">' + l + "</button>";
    }).join("") + "</div>";
  };
  C1.level = function () { return S.data.settings.level || "C1"; };

  // ---------- Router ----------
  // Funkcje sprzątające (timery, nagrywanie) wywoływane przy opuszczeniu widoku.
  var leaves = [];
  C1.onLeave = function (fn) { leaves.push(fn); };
  C1.go = function (path) {
    if (location.hash === "#/" + path) C1.route(); else location.hash = "#/" + path;
  };
  C1.route = function () {
    var ls = leaves; leaves = [];
    ls.forEach(function (fn) { try { fn(); } catch (e) {} });
    var p = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
    window.scrollTo(0, 0);
    markNav(p[0] || "");
    var view = C1.views[p[0] || "dashboard"];
    if (!view) return C1.go("");
    view(p.slice(1));
  };
  window.addEventListener("hashchange", C1.route);

  // ---------- Czas nauki ----------
  // Liczymy tylko czas aktywny: karta widoczna i interakcja w ciągu ostatnich 2 minut.
  var lastAct = Date.now();
  ["click", "keydown", "touchstart", "input", "scroll"].forEach(function (ev) {
    window.addEventListener(ev, function () { lastAct = Date.now(); }, { passive: true });
  });
  setInterval(function () {
    if (document.visibilityState === "visible" && Date.now() - lastAct < 120000) S.addTime(15);
  }, 15000);

  // ---------- Silnik sesji ćwiczeń ----------
  // cfg: {title, sub, ids[], mode: nauka|powtorka|trening, back, passage, key, next, again(), onDone(results)}
  C1.session = function (cfg) {
    var items = cfg.ids.map(C1.prepare).filter(Boolean);
    if (!items.length) {
      C1.render(C1.head(cfg.title, "", cfg.back || "") + '<p class="empty">Brak ćwiczeń do wykonania.</p>');
      return;
    }
    var html = '<header class="test-head"><div class="test-head-row"><button class="back" data-go="' + (cfg.back || "") + '" aria-label="Zamknij">' +
      I.close + '</button><div class="test-title"><b>' + esc(cfg.title) + "</b><span>" + esc(cfg.sub || "") +
      '</span></div><div class="score" id="score">0/' + items.length + '</div></div><div class="progress"><i id="bar"></i></div></header><div id="result"></div>';
    if (cfg.passage) html += passageHtml(cfg.passage);
    if (cfg.instruction) html += '<p class="instr" style="padding:0 4px">' + esc(cfg.instruction) + "</p>";
    html += '<div class="stagger">' + items.map(function (it, i) { return C1.card(it, i, { showTopic: !cfg.instruction }); }).join("") + "</div>" +
      '<div class="actions"><button class="btn" id="check">Sprawdź odpowiedzi</button></div>';
    C1.render(html, { focus: true });

    var state = items.map(function () { return ""; }), checked = false;
    var bar = document.getElementById("bar"), checkBtn = document.getElementById("check");
    C1.bindAnswers(items, state, function () {
      bar.style.width = (state.filter(function (s) { return s.trim(); }).length / items.length * 100) + "%";
    });

    checkBtn.onclick = function () {
      if (checked) return;
      var empty = state.filter(function (s) { return !s.trim(); }).length;
      if (empty && !checkBtn.dataset.confirm) {
        checkBtn.dataset.confirm = "1";
        checkBtn.textContent = "Bez " + empty + " odpowiedzi — sprawdzić?";
        return;
      }
      checked = true;
      var good = 0, results = [];
      app.querySelectorAll(".qcard").forEach(function (el, i) {
        var it = items[i], ok = C1.isCorrect(it, state[i]);
        if (ok) good++;
        results.push({ id: it.id, ok: ok });
        if (state[i].trim()) S.record({ id: it.id, sec: it.sec, cat: it.cat, ok: ok, answer: state[i], m: cfg.mode || "nauka" });
        C1.reveal(el, it, state[i], ok);
      });
      var pct = C1.pct(good, items.length);
      document.getElementById("score").textContent = good + "/" + items.length;
      document.getElementById("result").innerHTML = '<div class="result"><b>' + good + " / " + items.length + "</b><span>" + pct + "% poprawnych" +
        (good < items.length ? " · błędy trafiły do „Moje błędy” i powtórek" : " · świetnie!") + "</span></div>";
      if (cfg.key) { var prev = S.data.best[cfg.key]; if (prev == null || pct > prev) S.data.best[cfg.key] = pct; S.save(); }
      var actions = app.querySelector(".actions");
      actions.innerHTML = '<button class="btn ghost" id="again">' + (cfg.againLabel || "Spróbuj ponownie") + "</button>" +
        (cfg.next ? '<button class="btn" data-go="' + cfg.next + '">Dalej</button>' : '<button class="btn" data-go="' + (cfg.back || "") + '">Gotowe</button>');
      actions.querySelector("#again").onclick = function () { cfg.again ? cfg.again() : C1.session(cfg); };
      C1.bindGo(actions);
      if (cfg.onDone) cfg.onDone(results);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  };

  function passageHtml(r) {
    return '<section class="card"><div class="card-body passage"><h3>' + esc(r.title) + "</h3>" +
      r.text.map(function (p) { return "<p>" + C1.rich(p) + "</p>"; }).join("") + "</div></section>";
  }
  C1.passageHtml = passageHtml;

  C1.bindAnswers = function (items, state, onChange, root) {
    (root || app).querySelectorAll(".qcard").forEach(function (el, i) {
      var it = items[i];
      if (it.type === "choice") {
        el.querySelectorAll(".opt").forEach(function (o) {
          o.onclick = function () {
            if (o.disabled) return;
            el.querySelectorAll(".opt").forEach(function (x) { x.classList.toggle("sel", x === o); });
            state[i] = o.dataset.v;
            var slot = el.querySelector(".slot");
            if (slot) { slot.textContent = o.dataset.v; slot.classList.add("filled"); }
            onChange(i);
          };
          if (state[i] && o.dataset.v === state[i]) o.click();
        });
      } else {
        var inp = el.querySelector("input");
        if (state[i]) inp.value = state[i];
        inp.oninput = function () { state[i] = inp.value; onChange(i); };
        inp.onkeydown = function (e) {
          if (e.key !== "Enter") return;
          var all = (root || app).querySelectorAll(".qcard input"), next = all[Array.prototype.indexOf.call(all, inp) + 1];
          if (next) next.focus(); else inp.blur();
        };
      }
      var rep = el.querySelector(".report");
      if (rep) rep.onclick = function () {
        var txt = "Błąd w ćwiczeniu " + it.id;
        if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { C1.toast("Skopiowano: " + txt); }, function () { C1.toast(txt); });
        else C1.toast(txt);
      };
    });
  };

  // Pokazanie poprawnej odpowiedzi i wyjaśnienia pod kartą.
  C1.reveal = function (el, it, ans, ok) {
    if (it.type === "choice") {
      el.querySelectorAll(".opt").forEach(function (o) {
        o.disabled = true;
        if (o.dataset.v === it.answer) o.classList.add("right");
        else if (o.dataset.v === ans) o.classList.add("wrong");
      });
    } else el.querySelector("input").disabled = true;
    el.classList.add(ok ? "ok" : "bad");
    var near = C1.nearMiss(it, ans);
    var box = '<div class="explain"><span class="ans">✓ ' + esc(C1.answerText(it)) + "</span>" +
      (!ok && ans ? '<span class="warn">Twoja odpowiedź: ' + esc(ans) + "</span>" : "") +
      (it.type === "input" && it.answers.length > 1 ? '<span class="warn">Też poprawnie: ' + esc(it.answers.slice(1).join(" · ")) + "</span>" : "") +
      (it.expl ? '<span class="why">DLACZEGO</span>' + C1.rich(it.expl) : "") +
      (it.explPl ? '<details class="pl-expl"><summary>po polsku</summary>' + C1.rich(it.explPl) + "</details>" : "") +
      (near ? '<span class="warn">Prawie dobrze — sprawdź polskie znaki (ą, ę, ł, ó, ś, ż, ź, ć, ń).</span>' : "") +
      '<button class="mini" data-addword>＋ do mojego słownika</button></div>';
    var body = el.querySelector(".card-body");
    var attach = function (node) {
      node.querySelector("[data-addword]").onclick = function () {
        var w = S.addWord({ pl: C1.answerText(it), ru: "", ex: it.q.replace(/_{3,}/, C1.answerText(it)).replace(/\*\*|\[\[|\]\]/g, ""), source: "ćwiczenie " + it.id });
        this.textContent = "✓ w słowniku"; this.disabled = true;
        C1.toast("Dodano do słownika: " + w.pl + " — uzupełnij tłumaczenie w Słownictwie.");
      };
    };
    if (!ok) { body.insertAdjacentHTML("beforeend", box); attach(body.lastElementChild); }
    else if (it.expl) {
      body.insertAdjacentHTML("beforeend", '<button class="more">Pokaż wyjaśnienie</button>');
      body.querySelector(".more").onclick = function () { this.outerHTML = box; attach(body.querySelector(".explain")); };
    }
  };

  C1.card = function (it, i, opt) {
    opt = opt || {};
    var q, body, hasGap = /_{3,}/.test(it.q);
    if (it.type === "choice") {
      q = C1.rich(it.q).replace(/_{3,}/, '<span class="slot">?</span>');
      var long = it.shown.some(function (o) { return o.length > 28; });
      body = '<div class="opts' + (long ? " col" : "") + '">' + it.shown.map(function (o) {
        return '<button class="opt" data-v="' + esc(o) + '">' + esc(o) + "</button>";
      }).join("") + "</div>";
    } else {
      var longest = it.answers.reduce(function (m, a) { return Math.max(m, a.length); }, 4);
      var inline = hasGap && longest <= 24;
      var input = '<input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Odpowiedź ' + (i + 1) + '"';
      if (inline) {
        q = C1.rich(it.q).replace(/_{3,}/, '<span class="field">' + input + ' style="width:' + Math.min(16, longest * 0.62 + 2.5) + 'em"></span>');
        body = "";
      } else {
        q = C1.rich(it.q).replace(/_{3,}/, '<span class="slot">…</span>');
        body = '<div class="input-line">' + input + ' placeholder="Wpisz odpowiedź"></div>';
      }
    }
    return '<section class="card qcard"><div class="card-top"><span class="tag green">' + (i + 1) + "</span>" +
      (opt.showTopic && it.topicTitle ? '<span class="tag grey">' + esc(it.topicTitle) + "</span>" : "") +
      (opt.exam ? "" : '<button class="report" title="Zgłoś błąd">#' + esc(it.id) + " · zgłoś błąd</button>") + "</div>" +
      '<div class="card-body">' + (opt.showTopic && it.instruction ? '<p class="instr">' + esc(it.instruction) + "</p>" : "") +
      '<div class="q">' + q + "</div>" + body + "</div></section>";
  };

  // ---------- Start ----------
  C1.start = function () {
    S.load();
    shell();
    C1.route();
  };
})();
