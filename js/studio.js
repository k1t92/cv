// Pisanie, Mówienie, Słuchanie + wspólny moduł nagrywania głosu.
(function () {
  "use strict";
  var S = window.STORE, C1 = window.C1, B = window.BANK, I = C1.ICONS, V = C1.views, esc = C1.esc, P = C1.plural;

  // ---------- Nagrywanie (MediaRecorder) ----------
  C1.recorder = function (box, key, onSaved) {
    if (!window.MediaRecorder || !navigator.mediaDevices) {
      box.innerHTML = '<p class="muted small">Ta przeglądarka nie obsługuje nagrywania (MediaRecorder).</p>';
      return;
    }
    box.innerHTML = '<div class="rec-row"><button class="btn rec-btn" type="button">● Nagrywaj</button><span class="rec-time">0:00</span></div><div class="rec-play"></div>';
    var btn = box.querySelector(".rec-btn"), time = box.querySelector(".rec-time"), play = box.querySelector(".rec-play");
    var rec, chunks, t0, iv, stream;
    function showAudio(blob) {
      play.innerHTML = "";
      var a = document.createElement("audio"); a.controls = true; a.src = URL.createObjectURL(blob);
      play.appendChild(a);
    }
    S.getBlob(key).then(function (b) { if (b) showAudio(b); }).catch(function () {});
    btn.onclick = function () {
      if (rec && rec.state === "recording") { rec.stop(); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        stream = s; chunks = []; rec = new MediaRecorder(s);
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          clearInterval(iv); stream.getTracks().forEach(function (t) { t.stop(); });
          btn.textContent = "● Nagraj ponownie"; btn.classList.remove("on");
          var blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          showAudio(blob);
          S.putBlob(key, blob).then(function () { if (onSaved) onSaved(key, (Date.now() - t0) / 1000); })
            .catch(function () { C1.toast("Nie udało się zapisać nagrania w przeglądarce — odsłuchaj je teraz."); });
        };
        rec.start(); t0 = Date.now();
        btn.textContent = "■ Zatrzymaj"; btn.classList.add("on");
        iv = setInterval(function () { time.textContent = C1.clock((Date.now() - t0) / 1000); }, 250);
        C1.onLeave(function () { if (rec && rec.state === "recording") rec.stop(); });
      }).catch(function () { C1.toast("Brak dostępu do mikrofonu — zezwól na nagrywanie w ustawieniach przeglądarki."); });
    };
  };

  // ---------- Pisanie ----------
  function exTasks() {
    var out = [];
    window.EGZ_PISANIE.forEach(function (set) {
      set.zestawy.forEach(function (z) {
        z.zadania.forEach(function (t, i) {
          out.push({ id: "egz-" + set.id + "-" + z.nr + "-" + i, title: t.form, form: t.form, task: t.polecenie, min: Math.round(t.slowa * 0.9), max: Math.round(t.slowa * 1.2),
            minutes: t.slowa >= 400 ? 90 : t.slowa >= 250 ? 60 : 30, level: "C1", exam: true, phrases: [], checklist: [] });
        });
      });
    });
    return out;
  }
  function promptById(id) {
    var w = B.writing.filter(function (x) { return x.id === id; })[0];
    if (w) return { id: w.id, title: w.title, form: w.form, task: w.task, min: w.min, max: w.max, minutes: Math.max(20, Math.round(w.max / 6)), level: w.level, phrases: w.phrases, checklist: w.checklist };
    return exTasks().filter(function (x) { return x.id === id; })[0];
  }

  V.pisanie = function (p) {
    if (p[0] === "nowa") return newWriting(p[1]);
    if (p[0] === "edit") return editor(p[1]);
    if (p[0] === "praca") return viewWriting(p[1]);
    var tab = p[0] || "C1";
    var html = C1.head("Pisanie", "Wypowiedzi pisemne · edytor z licznikiem słów i czasem") +
      '<div class="seg tabs">' + C1.LEVELS.concat(["prace"]).map(function (t) {
        return '<button data-go="pisanie/' + t + '" aria-pressed="' + (t === tab) + '">' + (t === "prace" ? "Moje prace" : t) + "</button>";
      }).join("") + "</div>";
    if (tab === "prace") {
      var ws = S.data.writings.slice().sort(function (a, b) { return b.saved - a.saved; });
      html += ws.length ? '<div class="list">' + ws.map(function (w) {
        return C1.row(w.draft ? "pisanie/edit/" + w.id : "pisanie/praca/" + w.id, "pen", w.title, (w.draft ? "Szkic · " : "") + C1.fmtDate(w.saved) + " · " + w.words + " słów",
          w.scores ? '<span class="pts ' + (w.scores.total / w.scores.max >= 0.6 ? "done" : "warnp") + '">' + w.scores.total + "/" + w.scores.max + "</span>" : "");
      }).join("") + "</div>" : '<p class="empty">Brak prac. Wybierz temat i zacznij pisać.</p>';
    } else {
      var list = B.writing.filter(function (w) { return w.level === tab; }).map(function (w) { return promptById(w.id); });
      if (tab === "C1") list = exTasks().concat(list);
      html += '<div class="list stagger">' + list.map(function (w, i) {
        return C1.row("pisanie/nowa/" + w.id, String(i + 1), w.title, (w.exam ? "Format egzaminu · " : "") + w.min + "–" + w.max + " słów · ok. " + w.minutes + " min", null);
      }).join("") + "</div>";
    }
    C1.render(html);
  };

  function newWriting(pid) {
    var pr = promptById(pid);
    if (!pr) return C1.go("pisanie");
    var draft = S.data.writings.filter(function (w) { return w.promptId === pid && w.draft; })[0];
    if (!draft) {
      draft = { id: "w" + Date.now().toString(36), promptId: pid, title: pr.title, form: pr.form, text: "", words: 0, created: Date.now(), saved: Date.now(), seconds: 0, scores: null, draft: true };
      S.data.writings.push(draft); S.save(true);
    }
    location.replace("#/pisanie/edit/" + draft.id);
  }

  function editor(wid) {
    var w = S.data.writings.filter(function (x) { return x.id === wid; })[0];
    if (!w) return C1.go("pisanie");
    var pr = promptById(w.promptId) || { task: "", min: 0, max: 9999, minutes: 60, phrases: [], checklist: [] };
    var html = C1.head(w.title, esc(w.form || "") + (pr.min ? " · " + pr.min + "–" + pr.max + " słów" : ""), "pisanie/prace") +
      '<section class="card"><div class="card-body"><div class="q small">' + C1.rich(pr.task) + "</div>" +
      (pr.phrases && pr.phrases.length ? '<div class="h4">Przydatne zwroty</div><div class="phrases">' + pr.phrases.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>" : "") +
      '<details class="disc-in"><summary>Kryteria oceny (C1)</summary>' + window.KRYT_PISANIE.map(function (k) { return "<p><b>" + esc(k.nazwa) + " (0–" + k.max + "):</b> " + esc(k.ru) + "</p>"; }).join("") + "</details></div></section>" +
      '<div class="writebar"><span id="wc"></span><span id="wt"></span><span id="ws" class="muted"></span></div>' +
      '<textarea class="answer big" id="ta" placeholder="Pisz tutaj… Tekst zapisuje się automatycznie."></textarea>' +
      '<div class="actions"><button class="btn ghost" data-go="pisanie/prace">Zapisz szkic</button><button class="btn" id="fin">Zakończ i oceń</button></div>';
    C1.render(html, { focus: true });
    var ta = document.getElementById("ta"), wc = document.getElementById("wc"), wt = document.getElementById("wt"), ws = document.getElementById("ws");
    ta.value = w.text || "";
    var t0 = Date.now(), base = w.seconds || 0;
    function upd() {
      var n = S.countWords(ta.value);
      wc.textContent = n + " słów";
      wc.className = n && pr.min ? (n >= pr.min && n <= pr.max ? "ok" : "bad") : "";
    }
    ta.oninput = function () { w.text = ta.value; w.words = S.countWords(ta.value); w.saved = Date.now(); S.save(); ws.textContent = "zapisano"; upd(); };
    upd();
    var iv = setInterval(function () {
      var sec = base + (Date.now() - t0) / 1000;
      wt.textContent = "⏱ " + C1.clock(sec) + (pr.minutes ? " / " + pr.minutes + " min" : "");
      wt.className = pr.minutes && sec > pr.minutes * 60 ? "bad" : "";
    }, 1000);
    var stopEd = function () { clearInterval(iv); w.seconds = Math.round(base + (Date.now() - t0) / 1000); S.save(true); };
    C1.onLeave(stopEd);
    document.getElementById("fin").onclick = function () {
      if (!ta.value.trim()) return C1.toast("Najpierw napisz tekst.");
      stopEd(); t0 = Date.now(); base = w.seconds;
      score(w, pr);
    };
  }

  function score(w, pr) {
    var html = C1.head("Samoocena", esc(w.title), "pisanie/edit/" + w.id) +
      '<section class="card"><div class="card-body"><p class="muted">Automatyczna ocena AI nie jest podłączona — to <b>samoocena orientacyjna</b> według kryteriów egzaminu C1, a nie ocena egzaminatora. Przeczytaj tekst na spokojnie i oceń każde kryterium.</p>' +
      '<div class="essay">' + esc(w.text).replace(/\n/g, "<br>") + '</div><p class="muted small">' + w.words + " słów · " + C1.clock(w.seconds) + "</p></div></section>" +
      (pr.checklist && pr.checklist.length ? '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Lista kontrolna</div>' + pr.checklist.map(function (c, i) {
        return '<label class="check"><input type="checkbox" data-cl="' + i + '"><span>' + C1.rich(c) + "</span></label>";
      }).join("") + "</div></section>" : "") +
      '<section class="card"><div class="card-body">' + window.KRYT_PISANIE.map(function (k) {
        return '<div class="crit"><div class="crit-h"><b>' + esc(k.nazwa) + '</b><output data-o="' + k.id + '">0</output>/' + k.max + '</div><p class="muted small">' + esc(k.ru) + '</p><input type="range" min="0" max="' + k.max + '" value="0" data-k="' + k.id + '"></div>';
      }).join("") + '<p class="sum">Razem: <b id="sum">0</b> / 40</p><label class="form"><span class="muted small">Notatki: co poprawić następnym razem?</span><textarea id="notes" class="answer" style="min-height:90px">' + esc(w.notes || "") + "</textarea></label></div></section>" +
      '<div class="actions"><button class="btn" id="save">Zapisz pracę</button></div>';
    C1.render(html, { focus: true });
    var total = function () { var t = 0; C1.app.querySelectorAll("[data-k]").forEach(function (r) { t += +r.value; }); return t; };
    C1.app.querySelectorAll("[data-k]").forEach(function (r) {
      r.oninput = function () { C1.app.querySelector('[data-o="' + r.dataset.k + '"]').textContent = r.value; document.getElementById("sum").textContent = total(); };
    });
    document.getElementById("save").onclick = function () {
      var parts = {}; C1.app.querySelectorAll("[data-k]").forEach(function (r) { parts[r.dataset.k] = +r.value; });
      w.scores = { total: total(), max: 40, parts: parts };
      w.notes = document.getElementById("notes").value;
      w.draft = false; w.saved = Date.now(); S.save(true);
      C1.toast("Praca zapisana w historii");
      C1.go("pisanie/praca/" + w.id);
    };
  }

  function viewWriting(wid) {
    var w = S.data.writings.filter(function (x) { return x.id === wid; })[0];
    if (!w) return C1.go("pisanie/prace");
    var html = C1.head(w.title, C1.fmtDate(w.saved) + " · " + w.words + " słów" + (w.seconds ? " · " + C1.clock(w.seconds) : ""), "pisanie/prace") +
      (w.scores ? '<section class="card"><div class="card-body"><b>Samoocena: ' + w.scores.total + " / " + w.scores.max + "</b>" +
        Object.keys(w.scores.parts || {}).map(function (k) { var kr = window.KRYT_PISANIE.filter(function (x) { return x.id === k; })[0]; return kr ? '<p class="muted small">' + esc(kr.nazwa) + ": " + w.scores.parts[k] + "/" + kr.max + "</p>" : ""; }).join("") +
        (w.notes ? '<p><b>Notatki:</b> ' + esc(w.notes) + "</p>" : "") + "</div></section>" : "") +
      '<section class="card"><div class="card-body"><div class="essay">' + esc(w.text).replace(/\n/g, "<br>") + "</div></div></section>" +
      '<div class="actions">' + (w.exam ? "" : '<button class="btn ghost" id="again">Popraw tekst</button>') + '<button class="btn danger" id="del">Usuń</button></div>';
    C1.render(html);
    var ag = document.getElementById("again");
    if (ag) ag.onclick = function () { w.draft = true; S.save(true); C1.go("pisanie/edit/" + w.id); };
    document.getElementById("del").onclick = function () {
      C1.confirmBox("Usunąć tę pracę?", "Usuń", function () { S.data.writings = S.data.writings.filter(function (x) { return x.id !== w.id; }); S.save(true); C1.go("pisanie/prace"); });
    };
  }

  // ---------- Mówienie ----------
  var MOW_EXTRA = [
    { id: "x-opis", typ: "Opis ilustracji", polecenie: "Proszę opisać zdjęcie: starsza kobieta uczy wnuczka obsługi smartfona przy kuchennym stole. Co mówi to zdjęcie o relacjach między pokoleniami?" },
    { id: "x-wykres", typ: "Analiza wykresu", polecenie: "Fikcyjne dane: w latach 2015–2025 odsetek osób czytających przynajmniej jedną książkę rocznie spadł z 42% do 35%, a słuchających audiobooków wzrósł z 6% do 19%. Proszę omówić dane i zaproponować wyjaśnienie." },
    { id: "x-arg", typ: "Wypowiedź argumentacyjna", polecenie: "Czy szkoły powinny wprowadzić czterodniowy tydzień nauki? Proszę przedstawić argumenty za i przeciw oraz własne stanowisko." },
    { id: "x-porown", typ: "Porównywanie stanowisk", polecenie: "Jedni uważają, że turystyka masowa niszczy miasta, inni — że jest dla nich źródłem rozwoju. Proszę porównać oba stanowiska i ocenić, które argumenty są mocniejsze." },
    { id: "x-opinia", typ: "Wyrażanie opinii", polecenie: "„Media społecznościowe zbliżają ludzi.” Czy zgadza się Pan/Pani z tym stwierdzeniem? Proszę uzasadnić." },
    { id: "x-obrona", typ: "Obrona własnego stanowiska", polecenie: "Proszę wybrać jedno stanowisko: „Praca zdalna powinna być prawem każdego pracownika biurowego” albo „Praca w biurze jest niezastąpiona”. Proszę bronić go przed kontrargumentami, które sam(a) Pan/Pani przytoczy." }
  ];
  function speakTasks() {
    var out = [];
    window.EGZ_MOWIENIE.forEach(function (m) {
      out.push({ id: m.id + "-z1", typ: "Egzamin: zadanie 1", tytul: m.z1.tytul, material: m.z1.material, polecenie: m.z1.polecenie });
      out.push({ id: m.id + "-z2", typ: "Egzamin: zadanie 2", tytul: "Streszczenie i opinia", material: m.z2.tekst, polecenie: m.z2.polecenie });
    });
    return out.concat(MOW_EXTRA.map(function (x) { return { id: x.id, typ: x.typ, tytul: x.typ, material: "", polecenie: x.polecenie }; }));
  }
  var KRYT_JEDNO = [
    { id: "real", nazwa: "Realizacja zadania i argumentacja", max: 10, ru: "Отвечено ли на всё, есть ли аргументы, примеры и вывод." },
    { id: "gram", nazwa: "Poprawność gramatyczna", max: 8, ru: "Падежи, вид, согласование." },
    { id: "slow", nazwa: "Słownictwo i styl", max: 8, ru: "Разнообразие и точность лексики, связки." },
    { id: "wym", nazwa: "Płynność, wymowa i intonacja", max: 4, ru: "Темп без долгих пауз, понятное произношение." }
  ];

  V.mowienie = function (p) {
    if (p[0]) return speakTask(p[0]);
    var tasks = speakTasks(), recs = S.data.speaking.slice().reverse();
    var html = C1.head("Mówienie", "Nagrywaj wypowiedzi z czasem na przygotowanie i odpowiedź") +
      '<p class="muted pad">Nagrania zapisują się tylko w tej przeglądarce. Rozpoznawanie mowy i automatyczna ocena nie są podłączone — po nagraniu oceniasz się sam według kryteriów.</p>' +
      '<div class="list stagger">' + tasks.map(function (t, i) { return C1.row("mowienie/" + t.id, String(i + 1), t.tytul, t.typ, null); }).join("") + "</div>";
    if (recs.length) html += '<div class="label">Moje nagrania</div><div class="list">' + recs.slice(0, 20).map(function (r) {
      return '<div class="card"><div class="card-body"><b>' + esc(r.title) + '</b> <span class="muted small">' + C1.fmtDate(r.created) + (r.scores ? " · " + r.scores.total + "/" + r.scores.max : "") + '</span><div class="rec-play" data-key="' + esc(r.audioKey || "") + '"></div></div></div>';
    }).join("") + "</div>";
    C1.render(html);
    C1.app.querySelectorAll("[data-key]").forEach(function (box) {
      if (!box.dataset.key) return;
      S.getBlob(box.dataset.key).then(function (b) { if (b) { var a = document.createElement("audio"); a.controls = true; a.src = URL.createObjectURL(b); box.appendChild(a); } });
    });
  };

  function speakTask(id) {
    var t = speakTasks().filter(function (x) { return x.id === id; })[0];
    if (!t) return C1.go("mowienie");
    var key = "mow-" + id + "-" + Date.now();
    var html = C1.head(t.tytul, esc(t.typ), "mowienie") +
      '<section class="card"><div class="card-body">' + (t.material ? '<div class="essay">' + C1.rich(t.material) + "</div>" : "") + '<p class="q small">' + esc(t.polecenie) + "</p></div></section>" +
      '<section class="card"><div class="card-body"><div class="timers"><label>Przygotowanie <select id="prep"><option value="60">1 min</option><option value="180" selected>3 min</option><option value="300">5 min</option><option value="600">10 min</option></select></label>' +
      '<label>Odpowiedź <select id="ans"><option value="120">2 min</option><option value="180" selected>3 min</option><option value="300">5 min</option></select></label></div>' +
      '<div class="big-timer" id="bt">—</div><div class="actions"><button class="btn ghost" id="startprep">Start przygotowania</button></div><div id="recbox"></div></div></section>' +
      '<section class="card"><div class="card-body"><div class="h4" style="margin-top:0">Samoocena</div>' + KRYT_JEDNO.map(function (k) {
        return '<div class="crit"><div class="crit-h"><b>' + esc(k.nazwa) + '</b><output data-o="' + k.id + '">0</output>/' + k.max + '</div><p class="muted small">' + esc(k.ru) + '</p><input type="range" min="0" max="' + k.max + '" value="0" data-k="' + k.id + '"></div>';
      }).join("") + '<p class="sum">Razem: <b id="sum">0</b> / 30</p></div></section><div class="actions"><button class="btn" id="save" disabled>Zapisz nagranie i ocenę</button></div>';
    C1.render(html, { focus: true });
    var bt = document.getElementById("bt"), iv = null, saved = null;
    function countdown(sec, label, done) {
      clearInterval(iv);
      var end = Date.now() + sec * 1000;
      var tick = function () { var l = (end - Date.now()) / 1000; bt.textContent = label + " " + C1.clock(l); if (l <= 0) { clearInterval(iv); done(); } };
      tick(); iv = setInterval(tick, 500);
    }
    C1.onLeave(function () { clearInterval(iv); });
    C1.recorder(document.getElementById("recbox"), key, function (k, dur) { saved = { key: k, dur: dur }; document.getElementById("save").disabled = false; });
    document.getElementById("startprep").onclick = function () {
      countdown(+document.getElementById("prep").value, "Przygotowanie:", function () {
        bt.textContent = "Mów teraz!";
        countdown(+document.getElementById("ans").value, "Odpowiedź:", function () { bt.textContent = "Czas minął"; });
      });
    };
    var total = function () { var s = 0; C1.app.querySelectorAll("[data-k]").forEach(function (r) { s += +r.value; }); return s; };
    C1.app.querySelectorAll("[data-k]").forEach(function (r) { r.oninput = function () { C1.app.querySelector('[data-o="' + r.dataset.k + '"]').textContent = r.value; document.getElementById("sum").textContent = total(); }; });
    document.getElementById("save").onclick = function () {
      var parts = {}; C1.app.querySelectorAll("[data-k]").forEach(function (r) { parts[r.dataset.k] = +r.value; });
      S.data.speaking.push({ id: "s" + Date.now(), taskId: id, title: t.tytul, created: Date.now(), duration: saved ? saved.dur : 0, scores: { total: total(), max: 30, parts: parts }, audioKey: saved ? saved.key : "" });
      S.save(true); C1.toast("Zapisano"); C1.go("mowienie");
    };
  }

  // ---------- Słuchanie ----------
  var LCATS = ["Wywiady", "Audycje radiowe", "Podcasty", "Wykłady", "Debaty", "Reportaże", "Materiały publicystyczne", "Dyskusje społeczne"];
  V.sluchanie = function (p) {
    if (p[0]) return listenItem(p[0]);
    var lib = S.data.listening.slice().reverse();
    var html = C1.head("Słuchanie", "Rozumienie ze słuchu") +
      '<section class="card"><div class="card-body"><p class="muted">Aplikacja <b>nie zawiera wbudowanych nagrań</b> — nie podstawiamy sztucznie czytanego tekstu w miejsce prawdziwego słuchania. Dodaj własne pliki audio (np. fragmenty audycji, podcastów, wykładów, do których masz prawo) wraz z transkrypcją. Pliki zostają tylko w tej przeglądarce.</p>' +
      '<form id="addl" class="form"><input type="file" name="f" accept="audio/*" required><input name="title" placeholder="Tytuł *" required><select name="cat">' + LCATS.map(function (c) { return "<option>" + c + "</option>"; }).join("") + '</select>' +
      '<textarea name="tr" class="answer" style="min-height:90px" placeholder="Transkrypcja (opcjonalnie — pokaże się dopiero po wysłuchaniu)"></textarea><button class="btn">Dodaj nagranie</button></form></div></section>';
    html += lib.length ? '<div class="list">' + lib.map(function (l) {
      return C1.row("sluchanie/" + l.id, "ear", l.title, l.cat + " · dodano " + C1.fmtDate(l.created), l.plays ? '<span class="pts">odtworzeń: ' + l.plays + "</span>" : "");
    }).join("") + "</div>" : '<p class="empty">Brak nagrań.</p>';
    C1.render(html);
    var f = document.getElementById("addl");
    f.onsubmit = function (e) {
      e.preventDefault();
      var fd = new FormData(f), file = fd.get("f");
      if (!file || !file.size) return;
      var id = "l" + Date.now().toString(36);
      S.putBlob("lis-" + id, file).then(function () {
        S.data.listening.push({ id: id, title: String(fd.get("title")).trim(), cat: fd.get("cat"), transcript: String(fd.get("tr") || ""), notes: "", plays: 0, created: Date.now(), blobKey: "lis-" + id });
        S.save(true); C1.toast("Dodano nagranie"); C1.route();
      }).catch(function () { C1.toast("Nie udało się zapisać pliku (brak miejsca lub IndexedDB)."); });
    };
  };

  function listenItem(id) {
    var l = S.data.listening.filter(function (x) { return x.id === id; })[0];
    if (!l) return C1.go("sluchanie");
    var mode = sessionStorage.getItem("lmode") || "nauka", limit = mode === "egzamin" ? 2 : Infinity, plays = 0;
    var html = C1.head(l.title, esc(l.cat), "sluchanie") +
      '<div class="seg tabs"><button data-m="nauka" aria-pressed="' + (mode === "nauka") + '">Tryb nauki</button><button data-m="egzamin" aria-pressed="' + (mode === "egzamin") + '">Tryb egzaminacyjny</button></div>' +
      '<p class="muted pad">' + (mode === "egzamin" ? "Nagranie odtworzysz najwyżej 2 razy, transkrypcja jest ukryta." : "Możesz słuchać wielokrotnie; transkrypcja odblokuje się po zakończeniu słuchania.") + "</p>" +
      '<section class="card"><div class="card-body"><audio id="au" controls preload="metadata"></audio><p class="muted small" id="pc"></p>' +
      '<div class="h4">Notatki i odpowiedzi</div><p class="muted small">Zanotuj: główną myśl, stanowisko mówiącego, konkretne informacje (liczby, nazwy), emocje i nastawienie.</p><textarea id="notes" class="answer" style="min-height:140px">' + esc(l.notes || "") + "</textarea>" +
      '<div class="actions"><button class="btn ghost" id="done">Zakończ słuchanie</button><button class="btn danger" id="del">Usuń</button></div><div id="tr"></div></div></section>';
    C1.render(html);
    C1.app.querySelectorAll("[data-m]").forEach(function (b) { b.onclick = function () { sessionStorage.setItem("lmode", b.dataset.m); C1.route(); }; });
    var au = document.getElementById("au"), pc = document.getElementById("pc");
    S.getBlob(l.blobKey).then(function (b) { if (b) au.src = URL.createObjectURL(b); else pc.textContent = "Nie znaleziono pliku w tej przeglądarce."; });
    var updPc = function () { pc.textContent = "Odtworzenia w tej sesji: " + plays + (limit < Infinity ? " / " + limit : ""); };
    au.onplay = function () {
      if (au.currentTime < 0.5) { plays++; l.plays = (l.plays || 0) + 1; S.save(); }
      if (plays > limit) { au.pause(); au.currentTime = 0; plays = limit; C1.toast("Limit odtworzeń w trybie egzaminacyjnym"); }
      updPc();
    };
    updPc();
    document.getElementById("notes").oninput = function () { l.notes = this.value; S.save(); };
    document.getElementById("done").onclick = function () {
      au.pause();
      document.getElementById("tr").innerHTML = l.transcript ? '<div class="h4">Transkrypcja</div><div class="essay">' + esc(l.transcript).replace(/\n/g, "<br>") + "</div>" : '<p class="muted">Brak transkrypcji dla tego nagrania.</p>';
    };
    document.getElementById("del").onclick = function () {
      C1.confirmBox("Usunąć nagranie?", "Usuń", function () { S.delBlob(l.blobKey); S.data.listening = S.data.listening.filter(function (x) { return x.id !== id; }); S.save(true); C1.go("sluchanie"); });
    };
  }
})();
