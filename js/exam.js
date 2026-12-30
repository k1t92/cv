// Egzamin próbny C1: tryb egzaminacyjny (bez podpowiedzi), limity czasu, autozapis, wyniki z progiem w każdym module.
(function () {
  "use strict";
  var S = window.STORE, C1 = window.C1, A = C1.A, B = window.BANK, I = C1.ICONS, V = C1.views, esc = C1.esc;

  // Czas trwania części wg formatu egzaminu C1 (minuty). Mówienie: do 20 min, w tym ok. 10 min przygotowania.
  var MOD = {
    sluchanie: { nazwa: "Rozumienie ze słuchu", min: 30, pkt: 40 },
    czytanie: { nazwa: "Rozumienie tekstów pisanych", min: 60, pkt: 40 },
    gramatyka: { nazwa: "Poprawność gramatyczna", min: 60, pkt: 40 },
    pisanie: { nazwa: "Pisanie", min: 90, pkt: 40 },
    mowienie: { nazwa: "Mówienie", min: 20, pkt: 40 }
  };
  var ORDER = ["sluchanie", "czytanie", "gramatyka", "pisanie", "mowienie"];
  var EGZ_GRAM = ["c1-egz-liczebniki", "c1-egz-przeksztalcenia", "c1-egz-odczasownikowe", "c1-egz-przyimkowe", "c1-egz-spojniki", "c1-egz-imieslowy", "c1-egz-aspekt", "c1-egz-odmiana"];
  var timer = null;

  function listeningAvailable() { return (window.SLUCHANIE || []).some(function (x) { return x.items && x.items.length; }); }

  V.egzamin = function (p) {
    if (p[0] === "run") return runModule();
    if (p[0] === "wynik") return results(p[1]);
    var run = S.data.examRun;
    var html = C1.head("Egzamin próbny", "Symulacja egzaminu Certyfikat Polski C1") +
      '<section class="card"><div class="card-body"><p class="muted">Tryb egzaminacyjny: obowiązuje limit czasu, nie ma podpowiedzi ani wyjaśnień, odpowiedzi zobaczysz dopiero po zakończeniu. Odpowiedzi zapisują się automatycznie — możesz zamknąć stronę i wrócić. ' +
      "Aby zdać egzamin, trzeba uzyskać co najmniej <b>" + A.PASS + "% punktów z każdej części</b> — wysoka średnia nie wystarczy.</p>" +
      '<p class="muted small">Zadania są oryginalne, przygotowane na wzór formatu egzaminu; to nie są oficjalne arkusze. Pisanie i mówienie oceniasz sam według kryteriów egzaminu.</p></div></section>';
    if (run) {
      html += '<section class="card plan"><div class="card-body"><b>Egzamin w toku</b><p class="muted">Rozpoczęty ' + C1.fmtDate(run.started) + ". Część: " + MOD[run.mods[run.idx]].nazwa + ".</p>" +
        '<div class="actions" style="margin:8px 0 0"><button class="btn" data-go="egzamin/run">Kontynuuj</button><button class="btn ghost" id="abandon">Przerwij</button></div></div></section>';
    }
    html += '<button class="mix" id="full"><div class="mix-icon">' + I.exam + '</div><div style="flex:1"><div class="mix-title">Pełny egzamin</div><div class="mix-sub">' +
      ORDER.filter(function (m) { return m !== "sluchanie" || listeningAvailable(); }).map(function (m) { return MOD[m].min; }).reduce(function (a, b) { return a + b; }, 0) + " min · wszystkie dostępne części</div></div>" + I.chev + "</button>" +
      '<div class="label">Pojedyncza część</div><div class="list">' + ORDER.map(function (m) {
        var dis = m === "sluchanie" && !listeningAvailable();
        return '<button class="row' + (dis ? " disabled" : "") + '" data-mod="' + m + '"' + (dis ? " disabled" : "") + '><div class="row-icon">' + I[{ sluchanie: "ear", czytanie: "book", gramatyka: "grammar", pisanie: "pen", mowienie: "mic" }[m]] +
          '</div><div class="row-body"><div class="row-title">' + MOD[m].nazwa + '</div><div class="row-desc">' + (dis ? "Niedostępne: brak nagrań. Dodaj własne materiały w dziale Słuchanie." : MOD[m].min + " min · " + MOD[m].pkt + " pkt") + "</div></div>" + I.chev + "</button>";
      }).join("") + "</div>";
    var hist = S.data.exams.slice(-8).reverse();
    if (hist.length) html += '<div class="label">Historia</div><div class="list">' + hist.map(function (e) {
      return C1.row("egzamin/wynik/" + e.id, "exam", C1.fmtDate(e.date) + (e.full ? " · pełny" : " · " + MOD[Object.keys(e.modules)[0]].nazwa), Object.keys(e.modules).map(function (k) { return MOD[k].nazwa.split(" ")[0] + " " + e.modules[k].pct + "%"; }).join(" · "),
        '<span class="pts ' + (e.passed ? "done" : "warnp") + '">' + (e.passed ? "≥ " + A.PASS + "%" : "< " + A.PASS + "%") + "</span>");
    }).join("") + "</div>";
    C1.render(html);
    var start = function (mods, full) {
      var go = function () { S.data.examRun = { id: "e" + Date.now(), started: Date.now(), full: full, mods: mods, idx: 0, per: {} }; S.save(true); C1.go("egzamin/run"); };
      if (S.data.examRun) C1.confirmBox("Masz niezakończony egzamin. Rozpocząć nowy i porzucić poprzedni?", "Rozpocznij nowy", go); else go();
    };
    document.getElementById("full").onclick = function () { start(ORDER.filter(function (m) { return m !== "sluchanie" || listeningAvailable(); }), true); };
    C1.app.querySelectorAll("[data-mod]").forEach(function (b) { b.onclick = function () { start([b.dataset.mod], false); }; });
    var ab = document.getElementById("abandon");
    if (ab) ab.onclick = function () { C1.confirmBox("Przerwać egzamin? Odpowiedzi zostaną utracone.", "Przerwij", function () { S.data.examRun = null; S.save(true); C1.route(); }); };
  };

  // ---------- Budowanie części ----------
  function build(mod) {
    if (mod === "gramatyka") {
      var ids = [];
      EGZ_GRAM.forEach(function (tid) {
        var t = B.topics.filter(function (x) { return x.id === tid; })[0];
        if (!t) return;
        var all = t.items.map(function (_, i) { return tid + "-" + (i + 1); });
        ids = ids.concat(C1.shuffle(all).slice(0, 5));
      });
      return { ids: ids };
    }
    if (mod === "czytanie") {
      var c1 = B.reading.filter(function (r) { return r.level === "C1"; });
      var egz = c1.filter(function (r) { return /egz/.test(r.id); }), other = C1.shuffle(c1.filter(function (r) { return !/egz/.test(r.id); }));
      var texts = egz.concat(other.slice(0, 2));
      return { texts: texts.map(function (r) { return r.id; }), ids: [].concat.apply([], texts.map(function (r) { return r.items.map(function (_, i) { return "r:" + r.id + "-" + (i + 1); }); })) };
    }
    if (mod === "sluchanie") {
      var packs = (window.SLUCHANIE || []).filter(function (x) { return x.items && x.items.length; });
      var pk = packs[Math.floor(Math.random() * packs.length)];
      return { pack: pk.id, ids: pk.items.map(function (_, i) { return "s:" + pk.id + "-" + (i + 1); }), plays: {} };
    }
    if (mod === "pisanie") {
      var set = window.EGZ_PISANIE[Math.floor(Math.random() * window.EGZ_PISANIE.length)];
      return { set: set.id, zestaw: null, texts: {} };
    }
    if (mod === "mowienie") {
      var m = window.EGZ_MOWIENIE[Math.floor(Math.random() * window.EGZ_MOWIENIE.length)];
      return { set: m.id, phase: "prep", prepEnd: null };
    }
  }

  function runModule() {
    var run = S.data.examRun;
    if (!run) return C1.go("egzamin");
    var mod = run.mods[run.idx], st = run.per[mod];
    if (!st) {
      // Ekran przed rozpoczęciem części
      C1.render(C1.head(MOD[mod].nazwa, "Część " + (run.idx + 1) + " z " + run.mods.length, "egzamin") +
        '<section class="card"><div class="card-body"><p>Czas: <b>' + MOD[mod].min + " min</b> · maksymalnie <b>" + MOD[mod].pkt + " pkt</b> · próg zaliczenia: " + A.PASS + "%.</p>" +
        '<p class="muted">' + ({ czytanie: "Teksty i pytania w formatach egzaminacyjnych. Możesz wracać do wcześniejszych pytań.", gramatyka: "8 zadań po 5 luk (1 pkt za każdą). Odpowiedzi możesz zmieniać do końca czasu.", pisanie: "Wybierz jeden zestaw: dwa krótsze zadania albo jedno dłuższe. Po zakończeniu ocenisz tekst według kryteriów egzaminu.", mowienie: "Ok. 10 minut przygotowania, potem dwie wypowiedzi. Nagrywaj się mikrofonem i oceń według kryteriów.", sluchanie: "Każde nagranie możesz odtworzyć tyle razy, ile przewiduje materiał." }[mod]) +
        '</p><div class="actions"><button class="btn" id="go">Rozpocznij — start czasu</button></div></div></section>', { focus: true });
      document.getElementById("go").onclick = function () {
        st = run.per[mod] = build(mod);
        st.start = Date.now(); st.end = Date.now() + MOD[mod].min * 60000; st.answers = st.answers || {};
        S.save(true); runModule();
      };
      return;
    }
    if (st.finished) return afterModule();
    ({ gramatyka: itemsModule, czytanie: itemsModule, sluchanie: itemsModule, pisanie: writingModule, mowienie: speakingModule })[mod](run, mod, st);
  }

  function header(mod, st, extra) {
    return '<header class="test-head exam-head"><div class="test-head-row"><div class="test-title"><b>' + MOD[mod].nazwa + "</b><span>Tryb egzaminacyjny" + (extra ? " · " + extra : "") +
      '</span></div><div class="timer" id="timer">' + C1.clock((st.end - Date.now()) / 1000) + '</div></div><div class="progress"><i id="bar"></i></div></header>';
  }
  function startTimer(st, onEnd) {
    clearInterval(timer);
    var el = document.getElementById("timer");
    var tick = function () {
      var left = (st.end - Date.now()) / 1000;
      if (el) { el.textContent = C1.clock(left); el.classList.toggle("warn", left < 300); }
      if (left <= 0) { clearInterval(timer); onEnd(); }
    };
    tick();
    timer = setInterval(tick, 1000);
    C1.onLeave(function () { clearInterval(timer); });
  }

  // Część z pytaniami (gramatyka, czytanie, słuchanie)
  function itemsModule(run, mod, st) {
    var items = st.ids.map(C1.prepare).filter(Boolean);
    var html = header(mod, st, items.length + " pytań");
    var lastText = null;
    items.forEach(function (it, i) {
      var r = C1.ITEMS[it.id].reading;
      if (r && r !== lastText) { html += C1.passageHtml(r); lastText = r; }
      if (!r && (i === 0 || C1.ITEMS[st.ids[i - 1]].topic !== C1.ITEMS[it.id].topic)) html += '<p class="instr exam-task"><b>Zadanie ' + (Math.floor(i / 5) + 1) + ".</b> " + esc(it.instruction || "") + "</p>";
      html += C1.card(it, i, { exam: true });
    });
    html += '<div class="actions"><button class="btn" id="finish">Zakończ część</button></div>';
    C1.render(html, { focus: true });
    var state = items.map(function (it) { return st.answers[it.id] || ""; });
    var bar = document.getElementById("bar");
    var prog = function () { bar.style.width = (state.filter(function (s) { return s.trim(); }).length / items.length * 100) + "%"; };
    C1.bindAnswers(items, state, function (i) { st.answers[items[i].id] = state[i]; S.save(); prog(); });
    prog();
    var finish = function () {
      var good = 0, wrong = [];
      items.forEach(function (it, i) {
        var ok = C1.isCorrect(it, state[i]);
        if (ok) good++; else wrong.push(it.id);
        // Pominięte pytania liczą się jako 0 pkt, ale nie trafiają do dziennika błędów.
        if (state[i].trim()) S.record({ id: it.id, sec: it.sec, cat: it.cat, ok: ok, answer: state[i], m: "egzamin" });
      });
      var pts = Math.round(good / items.length * MOD[mod].pkt * 2) / 2;
      st.result = { pts: pts, max: MOD[mod].pkt, pct: C1.pct(good, items.length), good: good, total: items.length, wrong: wrong };
      st.finished = true; S.save(true); afterModule();
    };
    document.getElementById("finish").onclick = function () {
      var empty = state.filter(function (s) { return !s.trim(); }).length;
      C1.confirmBox("Zakończyć tę część?" + (empty ? " Bez odpowiedzi: " + empty + "." : "") + " Nie będzie można wrócić do odpowiedzi.", "Zakończ", finish);
    };
    startTimer(st, function () { C1.toast("Koniec czasu — część zakończona"); finish(); });
  }

  // Pisanie
  function writingModule(run, mod, st) {
    var set = window.EGZ_PISANIE.filter(function (x) { return x.id === st.set; })[0];
    if (st.zestaw == null) {
      C1.render(header(mod, st, "wybór zestawu") + '<p class="instr">Proszę wybrać <b>jeden</b> zestaw i wykonać zadania (zadanie) w tym zestawie.</p>' +
        set.zestawy.map(function (z) {
          return '<button class="row" data-z="' + z.nr + '"><div class="row-icon num">' + z.nr + '</div><div class="row-body"><div class="row-title">Zestaw ' + z.nr + "</div>" +
            z.zadania.map(function (t, i) { return '<div class="row-desc">' + (z.zadania.length > 1 ? "abc"[i] + ") " : "") + esc(t.form) + " · ok. " + t.slowa + " słów</div>"; }).join("") + "</div>" + I.chev + "</button>";
        }).join(""), { focus: true });
      C1.app.querySelectorAll("[data-z]").forEach(function (b) { b.onclick = function () { st.zestaw = +b.dataset.z; S.save(true); runModule(); }; });
      startTimer(st, function () { st.finished = true; st.result = { pts: 0, max: 40, pct: 0, note: "nie wybrano zestawu" }; S.save(true); afterModule(); });
      return;
    }
    var z = set.zestawy.filter(function (x) { return x.nr === st.zestaw; })[0];
    if (st.scoring) return writingScore(run, mod, st, z);
    var html = header(mod, st, "zestaw " + z.nr);
    z.zadania.forEach(function (t, i) {
      html += '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">' + (z.zadania.length > 1 ? "Zadanie " + "ab"[i] + " · " : "") + esc(t.form) + " · ok. " + t.slowa + ' słów</div><div class="q small">' + esc(t.polecenie) + "</div>" +
        '<textarea class="answer" data-t="' + i + '" spellcheck="false" placeholder="Pisz tutaj…"></textarea><div class="counter" data-c="' + i + '"></div></div></section>';
    });
    html += '<div class="actions"><button class="btn" id="finish">Zakończ pisanie</button></div>';
    C1.render(html, { focus: true });
    C1.app.querySelectorAll("textarea").forEach(function (ta) {
      var i = ta.dataset.t, c = C1.app.querySelector('[data-c="' + i + '"]'), target = z.zadania[i].slowa;
      ta.value = st.texts[i] || "";
      var upd = function () {
        var n = S.countWords(ta.value);
        c.textContent = "Słowa: " + n + " / ok. " + target;
        c.className = "counter " + (n >= target * 0.9 && n <= target * 1.2 ? "ok" : n ? "bad" : "");
      };
      ta.oninput = function () { st.texts[i] = ta.value; S.save(); upd(); };
      upd();
    });
    var done = function () { st.scoring = true; S.save(true); runModule(); };
    document.getElementById("finish").onclick = function () { C1.confirmBox("Zakończyć pisanie i przejść do oceny?", "Zakończ", done); };
    startTimer(st, function () { C1.toast("Koniec czasu"); done(); });
  }

  function rubricHtml(krit) {
    return krit.map(function (k) {
      return '<div class="crit"><div class="crit-h"><b>' + esc(k.nazwa) + '</b><output data-o="' + k.id + '">0</output>/' + k.max + '</div><p class="muted small">' + esc(k.ru) + "</p>" +
        '<input type="range" min="0" max="' + k.max + '" step="1" value="0" data-k="' + k.id + '"></div>';
    }).join("");
  }
  function bindRubric(onChange) {
    C1.app.querySelectorAll("[data-k]").forEach(function (r) {
      r.oninput = function () { C1.app.querySelector('[data-o="' + r.dataset.k + '"]').textContent = r.value; onChange(); };
    });
  }
  function readRubric() {
    var sc = {}, total = 0;
    C1.app.querySelectorAll("[data-k]").forEach(function (r) { sc[r.dataset.k] = +r.value; total += +r.value; });
    return { parts: sc, total: total };
  }

  function writingScore(run, mod, st, z) {
    clearInterval(timer);
    var texts = z.zadania.map(function (t, i) { return { t: t, text: st.texts[i] || "", n: S.countWords(st.texts[i] || "") }; });
    var html = C1.head("Pisanie — samoocena", "Oceń swój tekst według kryteriów egzaminu C1") +
      '<section class="card"><div class="card-body"><p class="muted">Automatyczna ocena (AI) nie jest podłączona, więc to <b>samoocena</b>. Bądź surowy — przeczytaj tekst na głos i porównaj z kryteriami.</p>' +
      texts.map(function (x) { return '<div class="h4">' + esc(x.t.form) + " · " + x.n + " / ok. " + x.t.slowa + ' słów</div><div class="essay">' + esc(x.text || "(brak tekstu)").replace(/\n/g, "<br>") + "</div>"; }).join("") +
      '</div></section><section class="card"><div class="card-body">' + rubricHtml(window.KRYT_PISANIE) + '<p class="sum">Razem: <b id="sum">0</b> / 40</p></div></section>' +
      '<div class="actions"><button class="btn" id="save">Zapisz ocenę</button></div>';
    C1.render(html, { focus: true });
    bindRubric(function () { document.getElementById("sum").textContent = readRubric().total; });
    document.getElementById("save").onclick = function () {
      var r = readRubric();
      st.result = { pts: r.total, max: 40, pct: C1.pct(r.total, 40), self: true, parts: r.parts };
      S.data.writings.push({ id: "w" + Date.now(), promptId: "egz-" + st.set + "-" + z.nr, title: "Egzamin próbny · zestaw " + z.nr, form: z.zadania.map(function (t) { return t.form; }).join(" + "),
        text: texts.map(function (x) { return x.text; }).join("\n\n— — —\n\n"), words: texts.reduce(function (s, x) { return s + x.n; }, 0),
        created: st.start, saved: Date.now(), seconds: Math.round((Date.now() - st.start) / 1000), scores: { total: r.total, max: 40, parts: r.parts }, exam: true });
      st.finished = true; S.save(true); afterModule();
    };
  }

  // Mówienie
  function speakingModule(run, mod, st) {
    var set = window.EGZ_MOWIENIE.filter(function (x) { return x.id === st.set; })[0];
    if (st.phase === "score") return speakingScore(run, mod, st, set);
    var html = header(mod, st, st.phase === "prep" ? "przygotowanie" : "wypowiedzi") +
      '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Zadanie 1 · ' + esc(set.z1.tytul) + '</div><div class="essay">' + C1.rich(set.z1.material) + '</div><p class="q small">' + esc(set.z1.polecenie) + "</p>" +
      (st.phase === "talk" ? '<div class="rec" data-rec="z1"></div>' : "") + "</div></section>" +
      '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Zadanie 2 · ' + esc(set.z2.tytul) + '</div><div class="essay">' + esc(set.z2.tekst) + '</div><p class="q small">' + esc(set.z2.polecenie) + "</p>" +
      (st.phase === "talk" ? '<div class="rec" data-rec="z2"></div>' : "") + "</div></section>" +
      '<div class="actions"><button class="btn" id="next">' + (st.phase === "prep" ? "Zakończ przygotowanie" : "Zakończ i oceń") + "</button></div>";
    C1.render(html, { focus: true });
    if (st.phase === "prep") {
      if (!st.prepEnd) { st.prepEnd = Date.now() + 10 * 60000; S.save(true); }
      var el = document.getElementById("timer");
      clearInterval(timer);
      var tick = function () {
        var left = (st.prepEnd - Date.now()) / 1000;
        el.textContent = "przyg. " + C1.clock(left);
        if (left <= 0) { st.phase = "talk"; S.save(true); runModule(); }
      };
      tick(); timer = setInterval(tick, 1000); C1.onLeave(function () { clearInterval(timer); });
      document.getElementById("next").onclick = function () { st.phase = "talk"; S.save(true); runModule(); };
    } else {
      C1.app.querySelectorAll("[data-rec]").forEach(function (box) { C1.recorder(box, "egz-" + run.id + "-" + box.dataset.rec, function (key) { st.rec = st.rec || {}; st.rec[box.dataset.rec] = key; S.save(true); }); });
      document.getElementById("next").onclick = function () { st.phase = "score"; S.save(true); runModule(); };
      startTimer(st, function () { st.phase = "score"; S.save(true); runModule(); });
    }
  }

  function speakingScore(run, mod, st, set) {
    clearInterval(timer);
    var html = C1.head("Mówienie — samoocena", "Odsłuchaj nagrania i oceń je według kryteriów C1") +
      '<section class="card"><div class="card-body"><p class="muted">Rozpoznawanie mowy i analiza AI nie są podłączone — to <b>samoocena</b>. Najlepiej odsłuchaj nagrania z kimś, kto mówi po polsku.</p><div id="plays"></div></div></section>' +
      '<section class="card"><div class="card-body">' + rubricHtml(window.KRYT_MOWIENIE) + '<p class="sum">Razem: <b id="sum">0</b> / 40</p></div></section>' +
      '<div class="actions"><button class="btn" id="save">Zapisz ocenę</button></div>';
    C1.render(html, { focus: true });
    var plays = document.getElementById("plays");
    Object.keys(st.rec || {}).forEach(function (k) {
      S.getBlob(st.rec[k]).then(function (b) {
        if (!b) return;
        var a = document.createElement("audio"); a.controls = true; a.src = URL.createObjectURL(b);
        var l = document.createElement("p"); l.textContent = k === "z1" ? "Zadanie 1" : "Zadanie 2"; l.className = "h4";
        plays.appendChild(l); plays.appendChild(a);
      });
    });
    if (!st.rec) plays.innerHTML = '<p class="muted">Brak nagrań.</p>';
    bindRubric(function () { document.getElementById("sum").textContent = readRubric().total; });
    document.getElementById("save").onclick = function () {
      var r = readRubric();
      st.result = { pts: r.total, max: 40, pct: C1.pct(r.total, 40), self: true, parts: r.parts };
      S.data.speaking.push({ id: "s" + Date.now(), taskId: "egz-" + set.id, title: "Egzamin próbny", created: st.start, scores: { total: r.total, max: 40, parts: r.parts }, audioKeys: st.rec || {} });
      st.finished = true; S.save(true); afterModule();
    };
  }

  function afterModule() {
    clearInterval(timer);
    var run = S.data.examRun;
    if (run.idx < run.mods.length - 1) {
      var mod = run.mods[run.idx], r = run.per[mod].result;
      run.idx++; S.save(true);
      C1.render(C1.head("Przerwa", "Część „" + MOD[mod].nazwa + "” zakończona") +
        '<section class="card"><div class="card-body"><p>Wynik zobaczysz po zakończeniu całego egzaminu.</p><p class="muted">Następna część: <b>' + MOD[run.mods[run.idx]].nazwa + "</b> (" + MOD[run.mods[run.idx]].min + " min).</p>" +
        '<div class="actions"><button class="btn" data-go="egzamin/run">Przejdź dalej</button></div></div></section>', { focus: true });
      return;
    }
    // Koniec egzaminu
    var mods = {}, passedAll = true;
    run.mods.forEach(function (m) {
      var r = run.per[m] && run.per[m].result || { pts: 0, max: 40, pct: 0 };
      r.pass = r.pct >= A.PASS; if (!r.pass) passedAll = false;
      mods[m] = r;
    });
    var ex = { id: run.id, date: Date.now(), full: run.full, modules: mods, passed: passedAll, ids: {} };
    run.mods.forEach(function (m) { if (run.per[m] && run.per[m].ids) ex.ids[m] = { ids: run.per[m].ids, answers: run.per[m].answers }; });
    S.data.exams.push(ex);
    S.data.examRun = null;
    S.save(true);
    C1.go("egzamin/wynik/" + ex.id);
  }

  function results(id) {
    var exs = S.data.exams, idx = -1;
    exs.forEach(function (e, i) { if (e.id === id) idx = i; });
    if (idx < 0) return C1.go("egzamin");
    var e = exs[idx];
    var html = C1.head("Wynik egzaminu", C1.fmtDate(e.date) + (e.full ? " · pełny egzamin" : ""), "egzamin") +
      '<section class="card verdict-card ' + (e.passed ? "ok" : "bad") + '"><div class="card-body"><b>' + (e.passed ? "Wszystkie części powyżej progu " + A.PASS + "%" : "Co najmniej jedna część poniżej progu " + A.PASS + "%") + "</b>" +
      '<p class="muted">' + (e.passed ? "W prawdziwym egzaminie byłby to wynik zaliczający (próg dotyczy każdej części osobno)." : "Na prawdziwym egzaminie trzeba zaliczyć każdą część — skup się na tych poniżej progu.") + "</p></div></section>";
    html += '<section class="card"><div class="card-body">' + Object.keys(e.modules).map(function (m) {
      var r = e.modules[m], prev = null;
      for (var j = idx - 1; j >= 0; j--) if (exs[j].modules[m]) { prev = exs[j].modules[m].pct; break; }
      return '<div class="mod"><span>' + MOD[m].nazwa + "<small>" + r.pts + " / " + r.max + " pkt" + (r.total ? " · " + r.good + " poprawnych, " + (r.total - r.good) + " błędnych" : "") + (r.self ? " · samoocena" : "") +
        (prev != null ? " · poprzednio " + prev + "%" : "") + "</small></span>" + '<div class="hbar ' + (r.pass ? "ok" : "bad") + '"><i style="width:' + r.pct + '%"></i><b class="thr" style="left:' + A.PASS + '%"></b></div><em>' + r.pct + "%</em></div>";
    }).join("") + "</div></section>";
    // Słabe tematy
    var wrongCats = {};
    Object.keys(e.modules).forEach(function (m) { (e.modules[m].wrong || []).forEach(function (wid) { var it = C1.ITEMS[wid]; if (it) wrongCats[it.cat] = (wrongCats[it.cat] || 0) + 1; }); });
    var wc = Object.keys(wrongCats).sort(function (a, b) { return wrongCats[b] - wrongCats[a]; });
    if (wc.length) html += '<section class="card"><div class="card-body"><div class="h4 red" style="margin-top:0">Słabe tematy</div>' + wc.slice(0, 6).map(function (c) {
      return '<p><a href="#/gramatyka/k/' + c + '">' + esc(C1.catName(c)) + "</a> — " + wrongCats[c] + " " + C1.plural(wrongCats[c], "błąd", "błędy", "błędów") + "</p>";
    }).join("") + "</div></section>";
    // Szczegółowy przegląd
    Object.keys(e.ids || {}).forEach(function (m) {
      var data = e.ids[m];
      html += '<details class="card disc"><summary>Przegląd odpowiedzi: ' + MOD[m].nazwa + '</summary><div class="card-body">' + data.ids.map(function (wid, i) {
        var it = C1.prepare(wid); if (!it) return "";
        var a = data.answers[wid] || "", ok = C1.isCorrect(it, a);
        return '<div class="review ' + (ok ? "ok" : "bad") + '"><div class="q small"><b>' + (i + 1) + ".</b> " + C1.rich(it.q) + "</div>" +
          (ok ? '<p class="green">✓ ' + esc(a) + "</p>" : '<p class="red">✗ ' + esc(a || "(brak odpowiedzi)") + '</p><p class="green">✓ ' + esc(C1.answerText(it)) + "</p>" + (it.expl ? '<p class="muted small">' + C1.rich(it.expl) + "</p>" : "")) + "</div>";
      }).join("") + "</div></details>";
    });
    html += '<div class="actions"><button class="btn ghost" data-go="bledy">Moje błędy</button><button class="btn" data-go="egzamin">Egzaminy</button></div>';
    C1.render(html);
  }
})();
