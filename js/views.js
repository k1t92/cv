// Widoki: Start, Menu, Gramatyka, Słownictwo, Czytanie, Moje błędy, Powtórki, Statystyki, Ustawienia, Trening dnia.
(function () {
  "use strict";
  var S = window.STORE, C1 = window.C1, A = C1.A, B = window.BANK, I = C1.ICONS, V = C1.views;
  var esc = C1.esc, P = C1.plural;

  function tile(value, label, sub) {
    return '<div class="tile"><b>' + value + "</b><span>" + label + "</span>" + (sub ? "<small>" + sub + "</small>" : "") + "</div>";
  }
  function pctText(p) { return p == null ? "—" : p + "%"; }
  function bar(p, cls) { return '<div class="hbar ' + (cls || "") + '"><i style="width:' + (p || 0) + '%"></i></div>'; }

  // ---------- Start (dashboard) ----------
  V.dashboard = function () {
    var d = S.data, today = d.days[S.dayKey()] || { sec: 0, n: 0, ok: 0 };
    var goal = d.settings.goalMin || 45, todayMin = Math.round(today.sec / 60);
    var w7 = A.period(7), w30 = A.period(30), streak = A.streak(), rd = A.readiness();
    var cats = A.categories(30, 5), weak = cats.filter(function (c) { return c.pct < 70; }).slice(0, 2);
    var strong = cats.slice().reverse().filter(function (c) { return c.pct >= 70 && weak.indexOf(c) === -1; }).slice(0, 2);
    var plan = A.dailyPlan();
    var totalItems = d.attempts.length, wordsN = Object.keys(d.words).length;
    var writN = d.writings.filter(function (w) { return !w.draft; }).length;
    var dueN = A.due("item").length + A.due("word").length;
    var started = totalItems > 0;

    var html = '<header class="hero"><h1>Dzień dobry!</h1><p>Przygotowanie do egzaminu Certyfikat Polski C1</p></header>';

    // Cel dnia + seria
    html += '<section class="card goal"><div class="goal-ring">' + C1.ring(Math.min(1, todayMin / goal), 76) +
      '<div class="goal-num"><b>' + todayMin + '</b><span>/ ' + goal + " min</span></div></div>" +
      '<div class="goal-body"><b>Cel na dziś</b><span>' + (todayMin >= goal ? "Wykonany — świetna robota!" : "Zostało " + (goal - todayMin) + " min nauki") + "</span>" +
      '<span class="streak">' + I.fire + " " + streak + " " + P(streak, "dzień", "dni", "dni") + " z rzędu</span></div></section>";

    // Trening dnia
    html += '<section class="card plan"><div class="card-body"><div class="plan-h">' + I.spark + "<b>Trening dnia</b></div>" +
      '<p class="muted">Dobrany do Twoich wyników' + (cats.length ? ": najwięcej ćwiczeń z „" + esc(C1.catName(plan.weak[0])) + "”" + (plan.weak[1] ? " i „" + esc(C1.catName(plan.weak[1])) + "”" : "") : " (na razie domyślnie — po kilku sesjach plan dopasuje się do Twoich błędów)") + ".</p>" +
      '<ol class="plan-list">' +
      '<li><span>Ćwiczenia: ' + (plan.due ? plan.due + " powtórek + " : "") + plan.gram + " gramatyka + " + plan.vocab + " słownictwo</span><em>~" + plan.minutes.cwiczenia + " min</em></li>" +
      (plan.reading ? '<li><span>Czytanie: „' + esc(plan.reading.title) + "”</span><em>~" + plan.minutes.czytanie + " min</em></li>" : "") +
      '<li><span>' + (plan.output === "pisanie" ? "Pisanie: krótki tekst z limitem czasu" : "Mówienie: nagraj wypowiedź") + "</span><em>~" + plan.minutes.output + " min</em></li></ol>" +
      '<div class="actions" style="margin:12px 0 0"><button class="btn" data-go="trening">Rozpocznij ćwiczenia</button></div>' +
      '<div class="plan-links">' + (plan.reading ? '<button class="chip" data-go="czytanie/' + plan.reading.id + '">Czytanie ›</button>' : "") +
      '<button class="chip" data-go="' + plan.output + '">' + (plan.output === "pisanie" ? "Pisanie" : "Mówienie") + " ›</button></div></div></section>";

    // Gotowość
    html += '<section class="card"><div class="card-body"><div class="plan-h">' + I.exam + "<b>Gotowość do egzaminu C1</b></div>" +
      (rd.known ? '<p class="muted">' + rd.passing + " z 5 modułów powyżej progu " + A.PASS + "%." + (rd.preliminary ? " <b>Ocena wstępna</b> — za mało danych." : "") + "</p>" : '<p class="muted">Brak danych. Zrób kilka ćwiczeń albo egzamin próbny, aby zobaczyć ocenę.</p>') +
      '<div class="mods">' + rd.modules.map(function (m) {
        return '<div class="mod"><span>' + esc(m.nazwa) + "</span>" + bar(m.pct, m.pct == null ? "none" : m.pct >= A.PASS ? "ok" : "bad") + "<em>" + pctText(m.pct) + "</em></div>";
      }).join("") + '</div><div class="actions" style="margin:12px 0 0"><button class="btn ghost" data-go="egzamin">Egzamin próbny</button><button class="btn ghost" data-go="statystyki">Statystyki</button></div></div></section>';

    // Liczby
    html += '<div class="tiles">' +
      tile(totalItems, "wykonanych ćwiczeń") +
      tile(pctText(w7.pct), "wynik — 7 dni", w7.n + " prób") +
      tile(pctText(w30.pct), "wynik — 30 dni", w30.n + " prób") +
      tile(C1.fmtMin(w30.sec), "czasu nauki — 30 dni") +
      tile(wordsN, "słów w słowniku") +
      tile(writN, P(writN, "praca pisemna", "prace pisemne", "prac pisemnych")) + "</div>";

    if (started) {
      html += '<section class="card"><div class="card-body two">' +
        '<div><div class="h4">Najmocniejsze</div>' + (strong.length ? strong.map(function (c) { return "<p>" + esc(C1.catName(c.cat)) + " <b>" + c.pct + "%</b></p>"; }).join("") : '<p class="muted">jeszcze żaden temat nie ma ≥ 70%</p>') + "</div>" +
        '<div><div class="h4 red">Najsłabsze</div>' + (weak.length ? weak.map(function (c) { return '<p><a href="#/gramatyka/k/' + c.cat + '">' + esc(C1.catName(c.cat)) + "</a> <b>" + c.pct + "%</b></p>"; }).join("") : '<p class="muted">brak tematów poniżej 70%</p>') + "</div>" +
        "</div></section>";
    }
    if (dueN) html += C1.row("powtorki", "repeat", "Powtórki na dziś", dueN + " " + P(dueN, "element czeka", "elementy czekają", "elementów czeka") + " na powtórkę");
    C1.render(html);
  };

  V.trening = function () {
    var plan = A.dailyPlan();
    C1.session({ title: "Trening dnia", sub: plan.ids.length + " ćwiczeń dobranych do Twoich wyników", ids: plan.ids, mode: "trening", back: "",
      againLabel: "Nowy zestaw", again: function () { V.trening(); } });
  };

  V.menu = function () {
    C1.render(C1.head("Menu", "Wszystkie działy") + '<div class="list stagger">' + C1.NAV.filter(function (n) { return n.id; }).map(function (n) {
      return C1.row(n.id, n.icon, n.label, null, null);
    }).join("") + "</div>");
  };

  // ---------- Gramatyka ----------
  function topicStats(t) {
    var sets = Math.ceil(t.items.length / 10), done = 0;
    for (var i = 1; i <= sets; i++) if (S.data.best[t.id + ":" + i] != null) done++;
    return { sets: sets, done: done };
  }
  function catStats(cat) {
    var list = S.data.attempts.filter(function (a) { return a.cat === cat; }).slice(-50);
    return A.accuracy(list);
  }

  V.gramatyka = function (p) {
    if (p[0] === "k") return grammarCategory(p[1], p[2]);
    if (p[0] === "t") return topicView(p[1], p[2], "gramatyka");
    var cats = window.KATEGORIE.filter(function (k) { return !k.leksyka; });
    var html = C1.head("Gramatyka", "Poprawność gramatyczna · teoria po rosyjsku i ćwiczenia") +
      '<div class="list stagger">' + cats.map(function (k, i) {
        var n = 0;
        B.topics.forEach(function (t) { if (t.cat === k.id && t.section === "gramatyka") n += t.items.length; });
        var st = catStats(k.id);
        return C1.row("gramatyka/k/" + k.id, String(i + 1), k.nazwa, "Trudność " + "●".repeat(k.trud) + "○".repeat(5 - k.trud),
          '<span class="pts">' + n + " " + P(n, "ćwiczenie", "ćwiczenia", "ćwiczeń") + "</span>" + (st.n ? '<span class="pts ' + (st.pct >= 70 ? "done" : "warnp") + '">' + st.pct + "% (" + st.n + ")</span>" : ""));
      }).join("") + "</div>";
    C1.render(html);
  };

  function theoryCard(k) {
    return '<section class="card theory"><div class="card-body"><div class="h4" style="margin-top:0">Teoria (RU)</div><div class="q small">' + C1.rich(k.teoria) + "</div>" +
      '<div class="h4">Przykłady</div><ul class="ex">' + k.przyklady.map(function (x) { return "<li>" + C1.rich(x) + "</li>"; }).join("") + "</ul></div></section>";
  }

  function grammarCategory(id, lvl) {
    var k = window.KATEGORIE.filter(function (x) { return x.id === id; })[0];
    if (!k) return C1.go("gramatyka");
    var sec = k.leksyka ? "slownictwo" : "gramatyka";
    var topics = B.topics.filter(function (t) { return t.cat === id; })
      .sort(function (a, b) { return C1.LEVELS.indexOf(a.level) - C1.LEVELS.indexOf(b.level); });
    var html = C1.head(k.nazwa, "Trudność " + "●".repeat(k.trud) + "○".repeat(5 - k.trud), sec === "slownictwo" ? "slownictwo" : "gramatyka") + theoryCard(k);
    if (topics.length) {
      var ids = [];
      topics.forEach(function (t) { t.items.forEach(function (_, i) { ids.push(t.id + "-" + (i + 1)); }); });
      html += '<button class="mix" data-mixcat>' + '<div class="mix-icon">' + I.spark + '</div><div style="flex:1"><div class="mix-title">Ćwicz całą kategorię</div><div class="mix-sub">10 losowych ćwiczeń ze wszystkich poziomów</div></div>' + I.chev + "</button>";
      html += '<div class="label">Tematy</div><div class="list stagger">' + topics.map(function (t) {
        var ts = topicStats(t);
        return C1.row(sec + "/t/" + t.id, t.level, t.title, null,
          '<span class="pts">' + t.items.length + " " + P(t.items.length, "ćwiczenie", "ćwiczenia", "ćwiczeń") + "</span>", C1.ring(ts.done / ts.sets));
      }).join("") + "</div>";
    } else html += '<p class="empty">Ta kategoria ma na razie tylko teorię — ćwiczenia stylistyczne znajdziesz w „Kolokacje i poprawność” oraz w Pisaniu.</p>';
    C1.render(html);
    var mix = C1.app.querySelector("[data-mixcat]");
    if (mix) mix.onclick = function () {
      var all = [];
      topics.forEach(function (t) { t.items.forEach(function (_, i) { all.push(t.id + "-" + (i + 1)); }); });
      var run = function () { C1.session({ title: k.nazwa, sub: "Losowy zestaw", ids: C1.shuffle(all).slice(0, 10), back: sec + "/k/" + id, again: run, againLabel: "Nowy zestaw" }); };
      run();
    };
  }
  V.gramatykaKat = grammarCategory;

  function topicView(id, n, sec) {
    var t = B.topics.filter(function (x) { return x.id === id; })[0];
    if (!t) return C1.go(sec);
    var sets = Math.ceil(t.items.length / 10);
    if (n) {
      n = +n;
      var from = (n - 1) * 10, ids = [];
      for (var i = from; i < Math.min(from + 10, t.items.length); i++) ids.push(t.id + "-" + (i + 1));
      return C1.session({ title: t.level + " · " + t.title, sub: "Zestaw " + n + " z " + sets, instruction: t.instruction, ids: ids,
        key: t.id + ":" + n, back: sec + "/t/" + t.id, next: n < sets ? sec + "/t/" + t.id + "/" + (n + 1) : null });
    }
    var k = window.KATEGORIE.filter(function (x) { return x.id === t.cat; })[0];
    var html = C1.head(t.title, '<span class="lvl">' + t.level + "</span>" + esc(k ? k.nazwa : ""), k ? (k.leksyka || sec === "slownictwo" ? "slownictwo" : "gramatyka/k/" + k.id) : sec) +
      '<div class="list stagger">';
    for (var s = 1; s <= sets; s++) {
      var b = S.data.best[t.id + ":" + s], cnt = Math.min(10, t.items.length - (s - 1) * 10);
      html += C1.row(sec + "/t/" + t.id + "/" + s, String(s), "Zestaw " + s, null,
        '<span class="pts">' + cnt + " " + P(cnt, "ćwiczenie", "ćwiczenia", "ćwiczeń") + "</span>" + (b != null ? '<span class="pts done">najlepszy: ' + b + "%</span>" : ""));
    }
    html += "</div>" + (k ? '<details class="card disc"><summary>Teoria: ' + esc(k.nazwa) + "</summary>" + theoryCard(k) + "</details>" : "");
    C1.render(html);
  }

  // ---------- Czytanie ----------
  V.czytanie = function (p) {
    if (p[0] && C1.LEVELS.indexOf(p[0]) === -1) {
      var r = B.reading.filter(function (x) { return x.id === p[0]; })[0];
      if (!r) return C1.go("czytanie");
      var ids = r.items.map(function (_, i) { return "r:" + r.id + "-" + (i + 1); });
      return C1.session({ title: r.level + " · " + r.title, sub: "Czytanie · " + ids.length + " pytań · ok. " + (ids.length * 3) + " min", passage: r, ids: ids,
        key: "r:" + r.id, back: "czytanie/" + r.level });
    }
    var lvl = p[0] || C1.level();
    var rs = B.reading.filter(function (x) { return x.level === lvl; });
    var html = C1.head("Czytanie", "Rozumienie tekstów pisanych") + C1.levelPicker(lvl, "czytanie") +
      '<p class="muted pad">Teksty są oryginalne (fikcyjne osoby i miejsca). Formaty: wybór wielokrotny, prawda/fałsz, TAK/NIE/BI, dopasowanie zdań i fragmentów.</p>' +
      '<div class="list stagger">' + rs.map(function (r, i) {
        var b = S.data.best["r:" + r.id];
        var words = r.text.join(" ").split(/\s+/).length;
        return C1.row("czytanie/" + r.id, String(i + 1), r.title, words + " słów · ok. " + Math.max(5, Math.round(words / 120 + r.items.length * 1.5)) + " min",
          '<span class="pts">' + r.items.length + " " + P(r.items.length, "pytanie", "pytania", "pytań") + "</span>" + (b != null ? '<span class="pts done">' + b + "%</span>" : ""));
      }).join("") + "</div>";
    C1.render(html);
  };

  // ---------- Słownictwo ----------
  V.slownictwo = function (p) {
    if (p[0] === "t") return topicView(p[1], p[2], "slownictwo");
    if (p[0] === "k") return grammarCategory(p[1]);
    if (p[0] === "fiszki") return flashcards();
    var tab = p[0] || "slownik";
    var html = C1.head("Słownictwo", "Leksyka C1, mój słownik i ćwiczenia") +
      '<div class="seg tabs">' + [["slownik", "Słownik C1"], ["moje", "Moje słowa"], ["cwiczenia", "Ćwiczenia"]].map(function (t) {
        return '<button data-go="slownictwo/' + t[0] + '" aria-pressed="' + (t[0] === tab) + '">' + t[1] + "</button>";
      }).join("") + "</div>";
    if (tab === "slownik") html += lexiconTab();
    else if (tab === "moje") html += myWordsTab();
    else html += exercisesTab();
    C1.render(html);
    if (tab === "slownik") bindLexicon();
    if (tab === "moje") bindMyWords();
  };

  var LEX_CATS = { akademickie: "Akademickie", publicystyczne: "Publicystyczne", kolokacje: "Kolokacje", formalne: "Wyrażenia formalne", abstrakcyjne: "Abstrakcyjne", frazeologia: "Frazeologia" };
  function lexiconTab() {
    return '<div class="toolbar"><input type="search" id="lexq" placeholder="Szukaj (polski lub rosyjski)…"><select id="lexcat"><option value="">Wszystkie kategorie</option>' +
      Object.keys(LEX_CATS).map(function (k) { return '<option value="' + k + '">' + LEX_CATS[k] + "</option>"; }).join("") + '</select></div><div id="lexlist"></div>';
  }
  function bindLexicon() {
    var q = document.getElementById("lexq"), cat = document.getElementById("lexcat"), out = document.getElementById("lexlist");
    function draw() {
      var s = C1.norm(q.value), mine = {};
      Object.keys(S.data.words).forEach(function (k) { mine[S.data.words[k].pl.toLowerCase()] = true; });
      var list = window.LEKSYKA.filter(function (e) { return (!cat.value || e[2] === cat.value) && (!s || C1.norm(e[0] + " " + e[1]).indexOf(s) !== -1); });
      out.innerHTML = list.map(function (e, i) {
        return '<details class="card lex"><summary><b>' + esc(e[0]) + "</b><span>" + esc(e[1]) + '</span><em class="pts">' + LEX_CATS[e[2]] + "</em></summary><div class=\"card-body\">" +
          "<p>" + esc(e[3]) + '</p><p class="exs">„' + esc(e[4]) + "”</p>" +
          (e[5] ? "<p><b>Synonimy:</b> " + esc(e[5]) + "</p>" : "") + "<p><b>Styl:</b> " + esc(e[6]) + "</p>" +
          (e[7] ? '<p class="red"><b>Typowy błąd:</b> ' + esc(e[7]) + "</p>" : "") +
          '<button class="mini" data-lex="' + window.LEKSYKA.indexOf(e) + '"' + (mine[e[0].toLowerCase()] ? " disabled>✓ w moim słowniku" : ">＋ do mojego słownika") + "</button></div></details>";
      }).join("") || '<p class="empty">Nic nie znaleziono.</p>';
      out.querySelectorAll("[data-lex]").forEach(function (b) {
        b.onclick = function () {
          var e = window.LEKSYKA[+b.dataset.lex];
          S.addWord({ pl: e[0], ru: e[1], note: e[3], ex: e[4], tags: [LEX_CATS[e[2]]], source: "Słownik C1" });
          b.textContent = "✓ w moim słowniku"; b.disabled = true;
        };
      });
    }
    q.oninput = draw; cat.onchange = draw; draw();
  }

  function myWordsTab() {
    var n = Object.keys(S.data.words).length, due = A.due("word").length;
    return '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Dodaj słowo</div>' +
      '<form id="addw" class="form"><input name="pl" placeholder="Po polsku *" required><input name="ru" placeholder="Po rosyjsku"><input name="ex" placeholder="Przykład w kontekście"><input name="tags" placeholder="Temat (np. praca, polityka)"><button class="btn">Dodaj</button></form></div></section>' +
      (due ? '<button class="mix" data-go="slownictwo/fiszki"><div class="mix-icon">' + I.repeat + '</div><div style="flex:1"><div class="mix-title">Powtórz słowa</div><div class="mix-sub">' + due + " do powtórki dziś</div></div>" + I.chev + "</button>" : "") +
      '<div class="toolbar"><input type="search" id="mq" placeholder="Szukaj w ' + n + ' słowach…"><select id="mf"><option value="">Wszystkie</option><option value="nowe">Do nauki</option><option value="learned">Nauczone</option></select></div><div id="mlist"></div>';
  }
  function bindMyWords() {
    var f = document.getElementById("addw");
    f.onsubmit = function (e) {
      e.preventDefault();
      var fd = new FormData(f);
      if (!String(fd.get("pl")).trim()) return;
      S.addWord({ pl: fd.get("pl"), ru: fd.get("ru"), ex: fd.get("ex"), tags: String(fd.get("tags") || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean) });
      f.reset(); draw(); C1.toast("Dodano słowo");
    };
    var q = document.getElementById("mq"), mf = document.getElementById("mf"), out = document.getElementById("mlist");
    function draw() {
      var s = C1.norm(q.value);
      var list = Object.keys(S.data.words).map(function (k) { return S.data.words[k]; })
        .filter(function (w) { return (!s || C1.norm(w.pl + " " + w.ru + " " + (w.tags || []).join(" ")).indexOf(s) !== -1) && (mf.value !== "learned" || w.learned) && (mf.value !== "nowe" || !w.learned); })
        .sort(function (a, b) { return b.created - a.created; });
      out.innerHTML = list.map(function (w) {
        return '<div class="card word' + (w.learned ? " learned" : "") + '" data-w="' + w.id + '"><div class="card-body"><div class="word-row"><div><b>' + esc(w.pl) + "</b> — " + (w.ru ? esc(w.ru) : '<span class="muted">brak tłumaczenia</span>') +
          (w.ex ? '<p class="exs">' + esc(w.ex) + "</p>" : "") + ((w.tags || []).length ? '<p class="muted">' + esc(w.tags.join(", ")) + "</p>" : "") + "</div>" +
          '<div class="word-act"><button class="mini" data-act="learn">' + (w.learned ? "↺ do nauki" : "✓ nauczone") + '</button><button class="mini" data-act="edit">Edytuj</button><button class="mini red" data-act="del">Usuń</button></div></div></div></div>';
      }).join("") || '<p class="empty">Brak słów. Dodaj je ręcznie, ze Słownika C1 albo przyciskiem „＋ do mojego słownika” przy ćwiczeniach.</p>';
      out.querySelectorAll("[data-act]").forEach(function (b) {
        b.onclick = function () {
          var id = b.closest("[data-w]").dataset.w, w = S.data.words[id];
          if (b.dataset.act === "learn") { w.learned = !w.learned; var s = S.data.srs["w:" + id]; if (s) s.done = w.learned; S.save(); draw(); }
          else if (b.dataset.act === "del") C1.confirmBox("Usunąć „" + w.pl + "”?", "Usuń", function () { S.removeWord(id); draw(); });
          else editWord(w, draw);
        };
      });
    }
    q.oninput = draw; mf.onchange = draw; draw();
  }
  function editWord(w, done) {
    var wrap = document.createElement("div");
    wrap.className = "modal";
    wrap.innerHTML = '<div class="modal-card"><form class="form"><input name="pl" value="' + esc(w.pl) + '" required><input name="ru" value="' + esc(w.ru) + '" placeholder="Po rosyjsku"><input name="ex" value="' + esc(w.ex) + '" placeholder="Przykład"><input name="tags" value="' + esc((w.tags || []).join(", ")) + '" placeholder="Temat"><div class="actions"><button type="button" class="btn ghost" data-x>Anuluj</button><button class="btn">Zapisz</button></div></form></div>';
    document.body.appendChild(wrap);
    var f = wrap.querySelector("form");
    wrap.querySelector("[data-x]").onclick = function () { wrap.remove(); };
    f.onsubmit = function (e) {
      e.preventDefault();
      var fd = new FormData(f);
      w.pl = String(fd.get("pl")).trim(); w.ru = String(fd.get("ru")).trim(); w.ex = String(fd.get("ex")).trim();
      w.tags = String(fd.get("tags")).split(",").map(function (x) { return x.trim(); }).filter(Boolean);
      S.save(); wrap.remove(); done();
    };
  }

  function exercisesTab() {
    var lvl = C1.level();
    var cats = window.KATEGORIE.filter(function (k) { return k.topics.some(function (t) { return B.topics.some(function (x) { return x.section === "slownictwo" && x.cat === k.id; }); }); });
    return '<div class="list stagger">' + cats.map(function (k) {
      var n = 0; B.topics.forEach(function (t) { if (t.cat === k.id && t.section === "slownictwo") n += t.items.length; });
      return C1.row("slownictwo/k/" + k.id, "words", k.nazwa, "Teoria + ćwiczenia B1–C2", '<span class="pts">' + n + " ćwiczeń</span>");
    }).join("") + "</div>" + '<p class="muted pad">Poziom w ustawieniach: ' + lvl + ". Tematy są uporządkowane od B1 do C2.</p>";
  }

  function flashcards() {
    var due = A.due("word");
    if (!due.length) return C1.render(C1.head("Powtórka słów", "", "slownictwo/moje") + '<p class="empty">Na dziś wszystko powtórzone. 🎉</p>');
    var i = 0, good = 0;
    function show() {
      if (i >= due.length) {
        return C1.render(C1.head("Powtórka słów", "", "slownictwo/moje") + '<div class="result"><b>' + good + " / " + due.length + "</b><span>zapamiętanych słów</span></div>" +
          '<div class="actions"><button class="btn" data-go="powtorki">Gotowe</button></div>', { focus: true });
      }
      var s = due[i], w = S.data.words[s.key.slice(2)];
      if (!w) { i++; return show(); }
      C1.render('<header class="test-head"><div class="test-head-row"><button class="back" data-go="slownictwo/moje">' + I.close + '</button><div class="test-title"><b>Powtórka słów</b><span>' + (i + 1) + " / " + due.length + '</span></div></div><div class="progress"><i style="width:' + (i / due.length * 100) + '%"></i></div></header>' +
        '<section class="card flash"><div class="card-body"><div class="flash-pl">' + esc(w.pl) + '</div><div class="flash-back" hidden><div class="flash-ru">' + (esc(w.ru) || "—") + "</div>" + (w.ex ? '<p class="exs">' + esc(w.ex) + "</p>" : "") + "</div></div></section>" +
        '<div class="actions" id="fa"><button class="btn" id="show">Pokaż odpowiedź</button></div>', { focus: true });
      document.getElementById("show").onclick = function () {
        C1.app.querySelector(".flash-back").hidden = false;
        document.getElementById("fa").innerHTML = '<button class="btn danger" id="no">Nie pamiętam</button><button class="btn" id="yes">Pamiętam</button>';
        document.getElementById("no").onclick = function () { S.advance(s, false); i++; show(); };
        document.getElementById("yes").onclick = function () { S.advance(s, true); good++; i++; show(); };
      };
    }
    show();
  }

  // ---------- Moje błędy ----------
  V.bledy = function (p) {
    if (p[0] === "cwicz") return practiceErrors();
    var errs = Object.keys(S.data.errors).map(function (k) { return S.data.errors[k]; }).filter(function (e) { return C1.ITEMS[e.id]; });
    var open = errs.filter(function (e) { return !e.learned; });
    var filter = p[0] || "otwarte";
    var byCat = {};
    errs.forEach(function (e) { byCat[e.cat] = (byCat[e.cat] || 0) + e.count; });
    var cats = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; });
    var max = cats.length ? byCat[cats[0]] : 1;
    var html = C1.head("Moje błędy", open.length + " " + P(open.length, "błąd do opanowania", "błędy do opanowania", "błędów do opanowania") + " · " + errs.length + " łącznie");
    if (!errs.length) return C1.render(html + '<p class="empty">Na razie brak błędów. Każda błędna odpowiedź w ćwiczeniach i egzaminie trafi tutaj automatycznie.</p>');
    html += (open.length ? '<button class="mix" data-go="bledy/cwicz"><div class="mix-icon">' + I.error + '</div><div style="flex:1"><div class="mix-title">Ćwicz moje błędy</div><div class="mix-sub">Do 15 ćwiczeń z najczęściej mylonych tematów</div></div>' + I.chev + "</button>" : "") +
      '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Najczęstsze błędy</div>' + cats.slice(0, 8).map(function (c) {
        return '<div class="mod"><span>' + esc(C1.catName(c)) + "</span>" + bar(byCat[c] / max * 100, "bad") + "<em>" + byCat[c] + "</em></div>";
      }).join("") + "</div></section>" +
      '<div class="seg tabs">' + [["otwarte", "Do opanowania"], ["opanowane", "Opanowane"], ["wszystkie", "Wszystkie"]].map(function (t) {
        return '<button data-go="bledy/' + t[0] + '" aria-pressed="' + (t[0] === filter) + '">' + t[1] + "</button>";
      }).join("") + "</div>";
    var list = errs.filter(function (e) { return filter === "wszystkie" || (filter === "opanowane" ? e.learned : !e.learned); })
      .sort(function (a, b) { return b.count - a.count || b.last - a.last; });
    html += list.slice(0, 100).map(function (e) {
      var it = C1.prepare(e.id), last = e.answers[e.answers.length - 1];
      return '<section class="card err' + (e.learned ? " learned" : "") + '" data-e="' + esc(e.id) + '"><div class="card-top"><span class="tag ' + (e.learned ? "green" : "red") + '">' + (e.learned ? "opanowany" : e.count + "×") + '</span><span class="tag grey">' + esc(C1.catName(e.cat)) + '</span><span class="report">' + C1.fmtDate(e.last) + "</span></div>" +
        '<div class="card-body"><div class="q small">' + C1.rich(it.q) + "</div>" +
        '<p class="red">✗ Twoja odpowiedź: ' + esc(last ? last.a || "(brak)" : "—") + "</p>" +
        '<p class="green">✓ Poprawnie: ' + esc(C1.answerText(it)) + "</p>" +
        (it.expl ? '<div class="explain"><span class="why">DLACZEGO</span>' + C1.rich(it.expl) + "</div>" : "") +
        '<div class="word-act" style="margin-top:10px"><button class="mini" data-learn>' + (e.learned ? "↺ Przywróć do nauki" : "✓ Oznacz jako opanowany") + "</button></div></div></section>";
    }).join("") + (list.length > 100 ? '<p class="muted pad">Pokazano 100 z ' + list.length + ".</p>" : "") + (list.length ? "" : '<p class="empty">Pusto.</p>');
    C1.render(html);
    C1.app.querySelectorAll("[data-learn]").forEach(function (b) {
      b.onclick = function () {
        var e = S.data.errors[b.closest("[data-e]").dataset.e];
        e.learned = !e.learned;   // historia błędu zostaje
        var s = S.data.srs[e.id]; if (s && e.learned) s.done = true; else if (s) { s.done = false; s.due = S.startOfDay() + S.DAY; }
        S.save(); C1.route();
      };
    });
  };
  function practiceErrors() {
    var open = Object.keys(S.data.errors).map(function (k) { return S.data.errors[k]; })
      .filter(function (e) { return !e.learned && C1.ITEMS[e.id]; })
      .sort(function (a, b) { return b.count - a.count || b.last - a.last; });
    var ids = open.slice(0, 15).map(function (e) { return e.id; });
    C1.session({ title: "Ćwicz moje błędy", sub: ids.length + " ćwiczeń z Twoich błędów", ids: C1.shuffle(ids), mode: "powtorka", back: "bledy",
      again: practiceErrors, againLabel: "Jeszcze raz",
      onDone: function (res) {
        res.forEach(function (r) { var e = S.data.errors[r.id]; if (r.ok && e) { e.streak = (e.streak || 0) + 1; if (e.streak >= 2) e.learned = true; } else if (e) e.streak = 0; });
        S.save();
      } });
  }

  // ---------- Powtórki ----------
  V.powtorki = function (p) {
    if (p[0] === "start") {
      var ids = A.due("item").slice(0, 20).map(function (s) { return s.key; });
      return C1.session({ title: "Powtórki", sub: ids.length + " do powtórki", ids: ids, mode: "powtorka", back: "powtorki", again: function () { C1.go("powtorki/start"); } });
    }
    var items = A.due("item"), words = A.due("word");
    var all = Object.keys(S.data.srs).map(function (k) { return S.data.srs[k]; });
    var queue = all.filter(function (s) { return !s.done; }).length, done = all.filter(function (s) { return s.done; }).length;
    var rev = S.data.attempts.filter(function (a) { return a.m === "powtorka"; }).slice(-200), acc = A.accuracy(rev);
    var overdue = items.concat(words).filter(function (s) { return s.overdue; }).length;
    var stages = [0, 0, 0, 0, 0];
    all.forEach(function (s) { if (!s.done && s.stage < 5) stages[s.stage]++; });
    var html = C1.head("Powtórki", "Powtórki w odstępach: 1 → 3 → 7 → 14 → 30 dni") +
      '<div class="tiles">' + tile(items.length + words.length, "na dziś") + tile(overdue, "zaległe") + tile(queue, "w kolejce") + tile(done, "opanowane") + tile(acc.pct == null ? "—" : acc.pct + "%", "skuteczność powtórek", acc.n + " prób") + "</div>" +
      (items.length ? C1.row("powtorki/start", "repeat", "Ćwiczenia do powtórki", Math.min(20, items.length) + " z " + items.length + " w tej sesji") : "") +
      (words.length ? C1.row("slownictwo/fiszki", "words", "Słowa do powtórki", words.length + " " + P(words.length, "słowo", "słowa", "słów")) : "") +
      (!items.length && !words.length ? '<p class="empty">Na dziś nie ma nic do powtórki. Błędne odpowiedzi i nowe słowa trafiają tu automatycznie.</p>' : "") +
      '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Etapy</div>' + stages.map(function (n, i) {
        return '<div class="mod"><span>Etap ' + (i + 1) + " (co " + S.SRS_DAYS[i] + " " + P(S.SRS_DAYS[i], "dzień", "dni", "dni") + ")</span>" + bar(queue ? n / queue * 100 : 0) + "<em>" + n + "</em></div>";
      }).join("") + '<p class="muted">Poprawna odpowiedź przesuwa materiał na kolejny etap, błąd cofa go o dwa etapy (ćwiczenia — na początek).</p></div></section>';
    C1.render(html);
  };

  // ---------- Statystyki ----------
  V.statystyki = function () {
    var rd = A.readiness(), d7 = A.period(7), d30 = A.period(30), d90 = A.period(90);
    var html = C1.head("Statystyki", "Postępy i gotowość do egzaminu");
    html += '<section class="card"><div class="card-body"><div class="plan-h">' + I.exam + "<b>Gotowość do egzaminu C1</b></div>" +
      '<p class="muted">Ocena opiera się na ostatnich wynikach w każdym module (nie na liczbie ćwiczeń). Aby zdać, trzeba uzyskać co najmniej ' + A.PASS + "% w <b>każdej</b> części.</p>" +
      rd.modules.map(function (m) {
        return '<div class="mod"><span>' + esc(m.nazwa) + "<small>" + (m.pct == null ? "brak danych" : esc(m.source) + (m.enough ? "" : " · wstępnie")) + "</small></span>" + bar(m.pct, m.pct == null ? "none" : m.pct >= A.PASS ? "ok" : "bad") + "<em>" + pctText(m.pct) + "</em></div>";
      }).join("") +
      '<p class="verdict">' + (rd.known < 5 ? "Ocena niepełna: brak danych z " + (5 - rd.known) + " " + P(5 - rd.known, "modułu", "modułów", "modułów") + "." : rd.passing === 5 ? (rd.preliminary ? "Wstępnie: wszystkie moduły powyżej progu." : "Wszystkie moduły powyżej progu — jesteś na dobrej drodze.") : "Poniżej progu: " + rd.modules.filter(function (m) { return m.pct != null && m.pct < A.PASS; }).map(function (m) { return m.nazwa; }).join(", ") + ".") + "</p></div></section>";

    html += '<div class="tiles">' + tile(pctText(d7.pct), "wynik — 7 dni", d7.n + " prób") + tile(pctText(d30.pct), "wynik — 30 dni", d30.n + " prób") + tile(pctText(d90.pct), "wynik — 90 dni", d90.n + " prób") +
      tile(C1.fmtMin(d30.sec), "nauki — 30 dni") + tile(Object.keys(S.data.words).length, "słów") + tile(S.data.writings.filter(function (w) { return !w.draft; }).length, "prac pisemnych") + "</div>";

    // Wykres aktywności (30 dni)
    var days = [];
    for (var i = 29; i >= 0; i--) {
      var t = Date.now() - i * S.DAY, dd = S.data.days[S.dayKey(t)] || { n: 0, ok: 0, sec: 0 };
      days.push({ t: t, n: dd.n, ok: dd.ok, min: Math.round(dd.sec / 60) });
    }
    var maxN = Math.max.apply(null, days.map(function (x) { return x.n; }).concat([1]));
    html += '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Aktywność — 30 dni</div><svg class="chart" viewBox="0 0 300 110" role="img" aria-label="Liczba ćwiczeń dziennie">' +
      days.map(function (x, i) {
        var h = x.n / maxN * 90, hok = x.ok / maxN * 90;
        return '<g><title>' + C1.fmtDate(x.t) + ": " + x.n + " ćwiczeń, " + x.ok + " poprawnie, " + x.min + ' min</title><rect x="' + (i * 10 + 1) + '" y="' + (95 - h) + '" width="8" height="' + Math.max(h, x.n ? 1 : 0) + '" class="b-all" rx="2"/><rect x="' + (i * 10 + 1) + '" y="' + (95 - hok) + '" width="8" height="' + hok + '" class="b-ok" rx="2"/></g>';
      }).join("") + '<line x1="0" y1="95.5" x2="300" y2="95.5" class="axis"/><text x="0" y="108" class="lbl">' + C1.fmtDate(days[0].t) + '</text><text x="300" y="108" class="lbl" text-anchor="end">dziś</text></svg>' +
      '<p class="legend"><span class="sw ok"></span>poprawne <span class="sw all"></span>wszystkie</p></div></section>';

    // Kategorie
    var cats = A.categories(90, 3);
    html += '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Skuteczność wg tematów (90 dni)</div>' + (cats.length ? cats.map(function (c) {
      return '<div class="mod"><span>' + esc(C1.catName(c.cat)) + "<small>" + c.n + " prób</small></span>" + bar(c.pct, c.pct >= 70 ? "ok" : "bad") + "<em>" + c.pct + "%</em></div>";
    }).join("") : '<p class="muted">Za mało danych.</p>') + "</div></section>";

    // Egzaminy próbne
    var ex = S.data.exams;
    html += '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Egzaminy próbne</div>' + (ex.length ? ex.slice(-10).reverse().map(function (e) {
      return C1.row("egzamin/wynik/" + e.id, "exam", C1.fmtDate(e.date) + (e.full ? " · pełny egzamin" : " · moduł"), Object.keys(e.modules).map(function (k) { return k + " " + pctText(e.modules[k].pct); }).join(" · "),
        e.passed == null ? "" : '<span class="pts ' + (e.passed ? "done" : "warnp") + '">' + (e.passed ? "zdany" : "niezdany") + "</span>");
    }).join("") : '<p class="muted">Jeszcze nie było egzaminu próbnego.</p>') + "</div></section>";
    C1.render(html);
  };

  // ---------- Ustawienia ----------
  V.ustawienia = function () {
    var st = S.data.settings, size = 0;
    try { size = (localStorage.getItem("pl-c1:data") || "").length; } catch (e) {}
    var html = C1.head("Ustawienia", "Cel, poziom, kopia zapasowa") +
      '<section class="card"><div class="card-body form"><label>Poziom ćwiczeń w treningu dnia<select id="lvl">' + C1.LEVELS.map(function (l) { return "<option" + (l === st.level ? " selected" : "") + ">" + l + "</option>"; }).join("") + "</select></label>" +
      '<label>Dzienny cel (minuty)<input id="goal" type="number" min="10" max="240" step="5" value="' + st.goalMin + '"></label>' +
      '<label class="check"><input type="checkbox" id="ru"' + (st.explainRu !== false ? " checked" : "") + '><span>Wyjaśnienia błędów po rosyjsku (tam, gdzie są dostępne — na razie poziom C1)</span></label></div></section>' +
      '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Kopia zapasowa</div><p class="muted">Dane są zapisane tylko w tej przeglądarce (' + Math.round(size / 1024) + " KB). Nagrania audio nie są eksportowane.</p>" +
      '<div class="actions"><button class="btn ghost" id="exp">Eksportuj JSON</button><label class="btn ghost file">Importuj<input type="file" id="imp" accept="application/json,.json" hidden></label></div>' +
      '<div class="actions"><button class="btn danger" id="reset">Usuń wszystkie dane</button></div></div></section>' +
      '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">O aplikacji</div><p class="muted">Ćwiczenia i teksty są oryginalne i przygotowane na wzór formatu egzaminu — nie są to oficjalne zadania egzaminacyjne. Ocena pisania i mówienia to samoocena według kryteriów egzaminu; aplikacja nie ma podłączonej sztucznej inteligencji ani rozpoznawania mowy.</p></div></section>';
    C1.render(html);
    document.getElementById("lvl").onchange = function () { st.level = this.value; S.save(); C1.toast("Zapisano"); };
    document.getElementById("ru").onchange = function () { st.explainRu = this.checked; S.save(); C1.toast("Zapisano"); };
    document.getElementById("goal").onchange = function () { st.goalMin = Math.max(10, Math.min(240, +this.value || 45)); S.save(); C1.toast("Zapisano"); };
    document.getElementById("exp").onclick = function () {
      var blob = new Blob([S.exportJSON()], { type: "application/json" }), a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "polski-c1-kopia-" + S.dayKey() + ".json"; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    };
    document.getElementById("imp").onchange = function () {
      var f = this.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        C1.confirmBox("Import zastąpi obecne dane danymi z pliku. Kontynuować?", "Importuj", function () {
          try { S.importJSON(r.result); C1.toast("Zaimportowano dane"); C1.go(""); } catch (e) { C1.toast("Błąd importu: " + e.message); }
        });
      };
      r.readAsText(f);
    };
    document.getElementById("reset").onclick = function () {
      C1.confirmBox("Na pewno usunąć wszystkie wyniki, błędy, słowa, prace i nagrania? Tego nie da się cofnąć — najpierw zrób eksport.", "Usuń wszystko", function () {
        C1.confirmBox("Ostatnie potwierdzenie: usunąć dane?", "Tak, usuń", function () { S.reset(); C1.toast("Dane usunięte"); C1.go(""); });
      });
    };
  };
})();
