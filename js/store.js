// Magazyn danych użytkownika: localStorage (z prefiksem, bo domena jest współdzielona z innymi aplikacjami)
// + IndexedDB dla plików audio (nagrania mówienia, własne nagrania do słuchania).
(function () {
  "use strict";

  var KEY = "pl-c1:data";
  var VERSION = 1;
  var DAY = 86400000;
  var SRS_DAYS = [1, 3, 7, 14, 30];     // etapy powtórek; po ostatnim etapie materiał jest opanowany
  var MAX_ATTEMPTS = 15000;

  function empty() {
    return {
      version: VERSION,
      created: Date.now(),
      attempts: [],      // {t, id, sec, cat, ok, m} — m: nauka | egzamin | powtorka | trening
      errors: {},        // id -> {id, sec, cat, first, last, count, answers:[{t,a}], learned}
      srs: {},           // klucz -> {key, kind:'item'|'word', stage, due, reviews, lapses, added}
      words: {},         // id -> {id, pl, ru, note, ex, tags, learned, created, source}
      writings: [],      // {id, promptId, title, form, text, words, created, saved, seconds, scores, exam}
      exams: [],         // historia egzaminów próbnych
      examRun: null,     // egzamin w toku (autozapis)
      speaking: [],      // {id, taskId, title, created, duration, scores, audioKey}
      listening: [],     // własne nagrania: {id, title, cat, transcript, notes, plays, created, blobKey}
      days: {},          // 'RRRR-MM-DD' -> {sec, n, ok}
      best: {},          // klucz zestawu -> najlepszy wynik %
      checklist: {},
      settings: { level: "C1", goalMin: 45, explainRu: true }
    };
  }

  var data = null, saveTimer = null;

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw) {
      try { data = migrate(JSON.parse(raw)); } catch (e) { data = empty(); }
    } else {
      data = migrateLegacy(empty());
      save(true);
    }
    return data;
  }

  // Przyszłe zmiany schematu: kolejne kroki migracji według pola version.
  function migrate(d) {
    var base = empty();
    Object.keys(base).forEach(function (k) { if (d[k] === undefined) d[k] = base[k]; });
    Object.keys(base.settings).forEach(function (k) { if (d.settings[k] === undefined) d.settings[k] = base.settings[k]; });
    d.version = VERSION;
    return d;
  }

  // Przeniesienie danych z poprzedniej wersji strony (klucze bez prefiksu).
  function migrateLegacy(d) {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i), v = localStorage.getItem(k);
        if (/^best:/.test(k)) d.best[k.slice(5)] = +v;
        else if (/^draft:/.test(k) && v && v.trim()) {
          d.writings.push({ id: "w" + Date.now() + i, promptId: k.slice(6), title: k.slice(6), form: "", text: v,
            words: countWords(v), created: Date.now(), saved: Date.now(), seconds: 0, scores: null, draft: true });
        } else if (/^chk:/.test(k)) d.checklist[k.slice(4)] = v === "1";
        else if (k === "level" && /^(B1|B2|C1|C2)$/.test(v)) d.settings.level = v;
      }
    } catch (e) {}
    return d;
  }

  function save(now) {
    clearTimeout(saveTimer);
    var write = function () {
      try { localStorage.setItem(KEY, JSON.stringify(data)); }
      catch (e) {
        // Za mało miejsca: przytnij najstarsze próby i spróbuj ponownie.
        data.attempts = data.attempts.slice(-Math.floor(MAX_ATTEMPTS / 2));
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e2) {}
      }
    };
    if (now) write(); else saveTimer = setTimeout(write, 300);
  }

  function dayKey(t) {
    var d = new Date(t || Date.now());
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function countWords(s) { return (String(s).match(/[^\s–—-]+/g) || []).length; }
  function startOfDay(t) { var d = new Date(t || Date.now()); d.setHours(0, 0, 0, 0); return d.getTime(); }

  // ---------- Wyniki ćwiczeń ----------
  // rec: {id, sec, cat, ok, answer, correct, m}
  function record(rec) {
    var t = Date.now();
    data.attempts.push({ t: t, id: rec.id, sec: rec.sec, cat: rec.cat, ok: !!rec.ok, m: rec.m || "nauka" });
    if (data.attempts.length > MAX_ATTEMPTS) data.attempts = data.attempts.slice(-MAX_ATTEMPTS);
    var day = data.days[dayKey(t)] || (data.days[dayKey(t)] = { sec: 0, n: 0, ok: 0 });
    day.n++; if (rec.ok) day.ok++;

    var e = data.errors[rec.id];
    if (!rec.ok) {
      if (!e) e = data.errors[rec.id] = { id: rec.id, sec: rec.sec, cat: rec.cat, first: t, count: 0, answers: [], learned: false };
      e.last = t; e.count++; e.learned = false;
      e.answers.push({ t: t, a: String(rec.answer || "").slice(0, 200) });
      if (e.answers.length > 10) e.answers = e.answers.slice(-10);
    }
    // Powtórki: błąd dodaje materiał / cofa go na początek; poprawna odpowiedź w powtórce przesuwa dalej.
    var s = data.srs[rec.id];
    if (!rec.ok) {
      if (s) { s.stage = 0; s.lapses++; s.due = startOfDay(t) + DAY * SRS_DAYS[0]; s.reviews++; }
      else data.srs[rec.id] = { key: rec.id, kind: "item", stage: 0, due: startOfDay(t) + DAY * SRS_DAYS[0], reviews: 0, lapses: 0, added: t };
    } else if (s && (rec.m === "powtorka" || s.due <= Date.now())) {
      advance(s, true);
    }
    save();
  }

  function advance(s, ok) {
    s.reviews++;
    if (ok) {
      s.stage++;
      if (s.stage >= SRS_DAYS.length) { s.done = true; s.due = 8.64e15; }
      else s.due = startOfDay() + DAY * SRS_DAYS[s.stage];
    } else {
      s.lapses++;
      s.stage = Math.max(0, s.stage - 2);
      s.due = startOfDay() + DAY * SRS_DAYS[s.stage];
      s.done = false;
    }
    save();
  }

  function addTime(sec) {
    if (!data || sec <= 0) return;
    var day = data.days[dayKey()] || (data.days[dayKey()] = { sec: 0, n: 0, ok: 0 });
    day.sec += Math.round(sec);
    save();
  }

  // ---------- Słowa ----------
  function addWord(w) {
    var id = w.id || ("u" + Date.now().toString(36));
    var existing = Object.keys(data.words).map(function (k) { return data.words[k]; })
      .filter(function (x) { return x.pl.toLowerCase() === String(w.pl).trim().toLowerCase(); })[0];
    if (existing) return existing;
    var word = { id: id, pl: String(w.pl).trim(), ru: String(w.ru || "").trim(), note: w.note || "", ex: w.ex || "",
      tags: w.tags || [], learned: false, created: Date.now(), source: w.source || "ręcznie" };
    data.words[id] = word;
    data.srs["w:" + id] = { key: "w:" + id, kind: "word", stage: 0, due: startOfDay() + DAY, reviews: 0, lapses: 0, added: Date.now() };
    save();
    return word;
  }
  function removeWord(id) { delete data.words[id]; delete data.srs["w:" + id]; save(); }

  // ---------- Eksport / import ----------
  function exportJSON() { return JSON.stringify({ app: "pl-c1", exported: new Date().toISOString(), data: data }, null, 1); }
  function importJSON(text) {
    var obj = JSON.parse(text);
    var d = obj && obj.app === "pl-c1" ? obj.data : obj;
    if (!d || typeof d !== "object" || !Array.isArray(d.attempts)) throw new Error("To nie jest kopia zapasowa tej aplikacji.");
    data = migrate(d);
    save(true);
  }
  function reset() { data = empty(); save(true); idbClear(); }

  // ---------- IndexedDB (audio) ----------
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error("Brak IndexedDB"));
      var r = indexedDB.open("pl-c1-audio", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("blobs"); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function idb(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction("blobs", mode), st = tx.objectStore("blobs"), out = fn(st);
        tx.oncomplete = function () { res(out && out.result); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function putBlob(key, blob) { return idb("readwrite", function (s) { return s.put(blob, key); }); }
  function getBlob(key) { return idb("readonly", function (s) { return s.get(key); }); }
  function delBlob(key) { return idb("readwrite", function (s) { return s.delete(key); }); }
  function idbClear() { return idb("readwrite", function (s) { return s.clear(); }).catch(function () {}); }

  window.STORE = {
    load: load, save: save, get data() { return data; },
    record: record, advance: advance, addTime: addTime, addWord: addWord, removeWord: removeWord,
    exportJSON: exportJSON, importJSON: importJSON, reset: reset,
    putBlob: putBlob, getBlob: getBlob, delBlob: delBlob,
    dayKey: dayKey, countWords: countWords, startOfDay: startOfDay, DAY: DAY, SRS_DAYS: SRS_DAYS
  };
})();
