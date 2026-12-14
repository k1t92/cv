// Analiza wyników: statystyki kategorii i modułów, gotowość do egzaminu, seria dni, plan treningu dnia.
(function () {
  "use strict";
  var S = window.STORE, C1 = window.C1, DAY = S.DAY;
  var A = C1.A = {};

  A.attemptsSince = function (days) {
    var from = Date.now() - days * DAY;
    return S.data.attempts.filter(function (a) { return a.t >= from; });
  };
  A.accuracy = function (list) {
    var ok = list.filter(function (a) { return a.ok; }).length;
    return { n: list.length, ok: ok, pct: list.length ? Math.round(ok / list.length * 100) : null };
  };

  // Statystyki kategorii z ostatnich N dni; liczymy tylko kategorie z min. liczbą prób.
  A.categories = function (days, min) {
    var by = {};
    A.attemptsSince(days || 30).forEach(function (a) {
      if (!a.cat || a.cat === "czytanie") return;
      var c = by[a.cat] || (by[a.cat] = { cat: a.cat, n: 0, ok: 0 });
      c.n++; if (a.ok) c.ok++;
    });
    return Object.keys(by).map(function (k) { var c = by[k]; c.pct = Math.round(c.ok / c.n * 100); return c; })
      .filter(function (c) { return c.n >= (min || 5); })
      .sort(function (a, b) { return a.pct - b.pct; });
  };

  // Moduły egzaminu. Gramatyka i czytanie — z wyników ćwiczeń (ostatnie 60 prób w 30 dniach) i egzaminów;
  // pisanie i mówienie — z samooceny; słuchanie — tylko z egzaminów (brak wbudowanych nagrań).
  A.MODULES = [
    { id: "sluchanie", nazwa: "Rozumienie ze słuchu" },
    { id: "czytanie", nazwa: "Rozumienie tekstów pisanych" },
    { id: "gramatyka", nazwa: "Poprawność gramatyczna" },
    { id: "pisanie", nazwa: "Pisanie" },
    { id: "mowienie", nazwa: "Mówienie" }
  ];
  A.PASS = 60;

  A.module = function (id) {
    var exams = S.data.exams.filter(function (e) { return e.modules[id] && e.modules[id].pct != null; });
    var lastExam = exams.length ? exams[exams.length - 1].modules[id].pct : null;
    var r = { id: id, n: 0, pct: null, source: "", enough: false };
    if (id === "gramatyka" || id === "czytanie") {
      var sec = id === "gramatyka" ? ["gramatyka", "slownictwo"] : ["czytanie"];
      var list = A.attemptsSince(30).filter(function (a) { return sec.indexOf(a.sec) !== -1; }).slice(-60);
      var acc = A.accuracy(list);
      r.n = acc.n; r.pct = acc.pct; r.source = "ćwiczenia (30 dni)";
      r.enough = acc.n >= (id === "czytanie" ? 15 : 40);
      if (lastExam != null) { r.pct = acc.pct == null ? lastExam : Math.round((acc.pct + lastExam) / 2); r.source = "ćwiczenia + egzamin próbny"; r.enough = r.enough || exams.length > 0; }
    } else if (id === "pisanie") {
      var w = S.data.writings.filter(function (x) { return x.scores && x.scores.total != null; }).slice(-3);
      if (w.length) { r.pct = Math.round(w.reduce(function (s, x) { return s + x.scores.total / x.scores.max * 100; }, 0) / w.length); r.n = w.length; r.source = "samoocena prac"; r.enough = w.length >= 2; }
      if (lastExam != null) { r.pct = r.pct == null ? lastExam : Math.round((r.pct + lastExam) / 2); r.enough = true; }
    } else if (id === "mowienie") {
      var m = S.data.speaking.filter(function (x) { return x.scores && x.scores.total != null; }).slice(-3);
      if (m.length) { r.pct = Math.round(m.reduce(function (s, x) { return s + x.scores.total / x.scores.max * 100; }, 0) / m.length); r.n = m.length; r.source = "samoocena nagrań"; r.enough = m.length >= 2; }
      if (lastExam != null) { r.pct = r.pct == null ? lastExam : Math.round((r.pct + lastExam) / 2); r.enough = true; }
    } else if (id === "sluchanie" && lastExam != null) {
      r.pct = lastExam; r.source = "egzamin próbny"; r.enough = true;
    }
    return r;
  };

  A.readiness = function () {
    var mods = A.MODULES.map(function (m) { var r = A.module(m.id); r.nazwa = m.nazwa; return r; });
    var known = mods.filter(function (m) { return m.pct != null; });
    var passing = known.filter(function (m) { return m.pct >= A.PASS; }).length;
    return {
      modules: mods,
      known: known.length,
      passing: passing,
      preliminary: known.length < 5 || mods.some(function (m) { return m.pct != null && !m.enough; }),
      weakest: known.slice().sort(function (a, b) { return a.pct - b.pct; })[0] || null
    };
  };

  A.streak = function () {
    var n = 0, t = Date.now();
    var today = S.data.days[S.dayKey(t)];
    if (!today || !(today.n || today.sec >= 60)) t -= DAY;        // dzisiejszy dzień może jeszcze trwać
    for (;;) {
      var d = S.data.days[S.dayKey(t)];
      if (d && (d.n > 0 || d.sec >= 60)) { n++; t -= DAY; } else break;
    }
    return n;
  };

  A.period = function (days) {
    var sec = 0, n = 0, ok = 0;
    for (var i = 0; i < days; i++) {
      var d = S.data.days[S.dayKey(Date.now() - i * DAY)];
      if (d) { sec += d.sec; n += d.n; ok += d.ok; }
    }
    return { sec: sec, n: n, ok: ok, pct: n ? Math.round(ok / n * 100) : null };
  };

  A.due = function (kind) {
    var now = Date.now(), today = S.startOfDay() + DAY;
    return Object.keys(S.data.srs).map(function (k) { return S.data.srs[k]; })
      .filter(function (s) { return !s.done && s.kind === kind && s.due < today && (kind !== "item" || C1.ITEMS[s.key]); })
      .sort(function (a, b) { return a.due - b.due; })
      .map(function (s) { s.overdue = s.due < now - DAY; return s; });
  };

  // Plan dnia: powtórki + najsłabsze kategorie + słownictwo + czytanie + pisanie/mówienie na zmianę.
  A.dailyPlan = function () {
    var lvl = C1.level(), B = window.BANK;
    var dueIds = A.due("item").slice(0, 10).map(function (s) { return s.key; });
    var weak = A.categories(30, 5).filter(function (c) { return c.pct < 85; }).slice(0, 2).map(function (c) { return c.cat; });
    if (!weak.length) weak = lvl === "C1" || lvl === "C2" ? ["konstrukcje", "zgoda"] : ["aspekt", "przypadki"];
    var recent = {};
    A.attemptsSince(2).forEach(function (a) { recent[a.id] = true; });

    function pick(filter, n) {
      var pool = Object.keys(C1.ITEMS).filter(function (id) { var e = C1.ITEMS[id]; return !recent[id] && dueIds.indexOf(id) === -1 && filter(e, id); });
      return C1.shuffle(pool).slice(0, n);
    }
    var lvlOk = function (e) { return e.level === lvl; };
    var gram = [];
    weak.forEach(function (cat) {
      var ids = pick(function (e) { return e.sec === "gramatyka" && e.cat === cat && lvlOk(e); }, 6);
      if (ids.length < 6) ids = ids.concat(pick(function (e, id) { return e.sec === "gramatyka" && e.cat === cat && ids.indexOf(id) === -1; }, 6 - ids.length));
      gram = gram.concat(ids);
    });
    var vocab = pick(function (e) { return e.sec === "slownictwo" && lvlOk(e); }, 6);
    var readings = B.reading.filter(function (r) { return r.level === lvl; });
    var notDone = readings.filter(function (r) { return S.data.best["r:" + r.id] == null; });
    var reading = (notDone.length ? notDone : readings)[new Date().getDate() % Math.max(1, (notDone.length ? notDone : readings).length)];
    var speakDay = new Date().getDate() % 2 === 0;
    var goal = S.data.settings.goalMin || 45;
    return {
      ids: dueIds.concat(gram, vocab), due: dueIds.length, gram: gram.length, vocab: vocab.length,
      weak: weak, reading: reading, output: speakDay ? "mowienie" : "pisanie",
      minutes: { cwiczenia: Math.max(10, Math.round((dueIds.length + gram.length + vocab.length) * 0.7)), czytanie: 15, output: 15 },
      goal: goal
    };
  };
})();
