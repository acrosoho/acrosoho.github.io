// =============================================================
//  Partnerakrobatik Sonthofen – Google Apps Script
//  Gehört zum Google Sheet, das als Datenbank dient.
//  Einrichtung: siehe README.md, Abschnitt "Google Sheet einrichten".
//  Der obere Teil (acroHandle) ist identisch mit core.js.
// =============================================================

// Gemeinsame Logik für Anmeldungen, 10er-Karten und Hinweise.
// Läuft im Browser (Demo-Modus) UND im Google Apps Script (echter Betrieb).
// store: { rows(table), append(table, obj), remove(table, fn), setting(key) }

var ACRO_TABLES = {
  Personen: ["id", "name", "token", "erstellt"],
  Anmeldungen: ["termin", "personId", "name", "erstellt"],
  Karten: ["personId", "name", "felder", "erstellt"],
  Checkins: ["personId", "name", "datum", "termin"],
  Hinweise: ["datum", "titel", "text", "art"],
  Kurse: ["id", "titel", "leitung", "beschreibung", "level", "uhrzeit", "ort", "preis", "plaetze", "aktiv"],
  Kurstermine: ["kursId", "datum", "plaetze"],
  Einstellungen: ["schluessel", "wert"]
};

function acroHandle(req, store, nowIso, newId) {
  var today = nowIso.slice(0, 10);
  function short(name) {
    var p = String(name).trim().split(/\s+/);
    return p.length > 1 ? p[0] + " " + p[p.length - 1].charAt(0).toUpperCase() + "." : p[0];
  }
  function fold(t) { return String(t || "").toUpperCase().replace(/Ä/g, "A").replace(/Ö/g, "O").replace(/Ü/g, "U"); }
  function initialsOf(name) {
    var p = String(name).trim().split(/\s+/);
    return fold(p[0].slice(0, 2)) + fold(p[p.length - 1].charAt(0));
  }
  function initialsOk(t) {
    var v = fold(String(t || "").replace(/[^A-Za-zÄÖÜäöüß]/g, ""));
    if (v.length !== 3) throw new Error("Bitte 2 Buchstaben vom Vornamen und 1 vom Nachnamen eingeben.");
    return v;
  }
  function person(token) {
    var p = store.rows("Personen").filter(function (r) { return r.token && r.token === token; })[0];
    if (!p) throw new Error("UNKNOWN_DEVICE");
    return p;
  }
  function checkPin(pin) {
    var real = String(store.setting("trainerPin") || "");
    if (!real || real === "BITTE-AENDERN") throw new Error("Bitte zuerst im Google Sheet (Blatt „Einstellungen“) eine eigene Trainer-PIN eintragen.");
    if (String(pin) !== real) throw new Error("Falsche PIN.");
  }
  function cardOf(pid) {
    var total = store.rows("Karten").filter(function (k) { return k.personId === pid; })
      .reduce(function (a, k) { return a + (parseInt(k.felder, 10) || 0); }, 0);
    var ch = store.rows("Checkins").filter(function (c) { return c.personId === pid; });
    var cards = store.rows("Karten").filter(function (k) { return k.personId === pid && (parseInt(k.felder, 10) || 0) >= 5; });
    var size = cards.length ? parseInt(cards[cards.length - 1].felder, 10) : 10;
    return { left: total - ch.length, total: total, size: size, history: ch.map(function (c) { return c.datum; }).sort().reverse() };
  }
  function courseKey(kursId, datum) { return datum + "|kurs-" + kursId; }
  // Alle aktiven Kurse mit kommenden Terminen (meId optional: eigene Anmeldung markieren)
  function coursesList(meId, all) {
    var dates = store.rows("Kurstermine");
    return store.rows("Kurse").filter(function (k) { return all || k.aktiv !== "nein"; }).map(function (k) {
      var cap = parseInt(k.plaetze, 10) || 12;
      return { id: k.id, titel: k.titel, leitung: k.leitung, beschreibung: k.beschreibung, level: k.level, uhrzeit: k.uhrzeit,
        ort: k.ort, preis: k.preis, plaetze: cap, aktiv: k.aktiv !== "nein",
        termine: dates.filter(function (d) { return d.kursId === k.id && d.datum >= today; })
          .sort(function (x, y) { return x.datum < y.datum ? -1 : 1; })
          .map(function (d) {
            var list = attendees(courseKey(k.id, d.datum)), p = parseInt(d.plaetze, 10) || cap;
            return { datum: d.datum, key: courseKey(k.id, d.datum), plaetze: p, count: list.length,
              mine: meId ? list.some(function (a) { return a.personId === meId; }) : false };
          }) };
    }).sort(function (x, y) { var a = x.termine[0] ? x.termine[0].datum : "9", b = y.termine[0] ? y.termine[0].datum : "9"; return a < b ? -1 : a > b ? 1 : 0; });
  }
  function capacityFor(key) {
    var m = /^(\d{4}-\d{2}-\d{2})\|kurs-(.+)$/.exec(key);
    if (!m) return 0;
    var d = store.rows("Kurstermine").filter(function (r) { return r.kursId === m[2] && r.datum === m[1]; })[0];
    if (!d) throw new Error("Diesen Kurstermin gibt es nicht.");
    var k = store.rows("Kurse").filter(function (r) { return r.id === m[2]; })[0];
    return parseInt(d.plaetze, 10) || (k && parseInt(k.plaetze, 10)) || 12;
  }
  var KEY_RE = /^\d{4}-\d{2}-\d{2}\|(training|kurs-[A-Za-z0-9]+)$/;
  function attendees(key) { return store.rows("Anmeldungen").filter(function (a) { return a.termin === key; }); }
  function notices() {
    return store.rows("Hinweise").slice().sort(function (a, b) { return a.datum < b.datum ? 1 : -1; }).slice(0, 15);
  }
  function findPerson(id) {
    var p = store.rows("Personen").filter(function (r) { return r.id === id; })[0];
    if (!p) throw new Error("Person nicht gefunden.");
    return p;
  }
  function cleanName(n) {
    n = String(n || "").replace(/\s+/g, " ").trim();
    if (n.length < 2 || n.length > 40) throw new Error("Bitte einen Namen mit 2–40 Zeichen eingeben.");
    return n;
  }

  switch (req.action) {
    case "register": {
      var name = cleanName(req.name);
      var p = { id: newId().slice(0, 8), name: name, token: newId(), erstellt: nowIso };
      store.append("Personen", p);
      return { id: p.id, token: p.token, name: p.name };
    }
    case "findMe": {
      // Bin bereits angemeldet: 2 Buchstaben Vorname + 1 Buchstabe Nachname
      var ini = initialsOk(req.initials);
      return store.rows("Personen").filter(function (r) { return initialsOf(r.name) === ini; })
        .map(function (r) { return { id: r.id, name: short(r.name) }; }).slice(0, 12);
    }
    case "claimMe": {
      var ini2 = initialsOk(req.initials);
      var pc = store.rows("Personen").filter(function (r) { return r.id === req.id; })[0];
      if (!pc || initialsOf(pc.name) !== ini2) throw new Error("Eintrag nicht gefunden.");
      var tok = pc.token;
      if (!tok) { tok = newId(); store.update("Personen", function (r) { return r.id === pc.id; }, { token: tok }); }
      return { id: pc.id, token: tok, name: pc.name };
    }
    case "overview": {
      var me = person(req.token);
      var sessions = {};
      (req.keys || []).forEach(function (key) {
        var list = attendees(key);
        sessions[key] = { count: list.length, names: list.map(function (a) { return short(a.name); }),
          mine: list.some(function (a) { return a.personId === me.id; }) };
      });
      return { me: { id: me.id, name: me.name }, card: cardOf(me.id), sessions: sessions, courses: coursesList(me.id), notices: notices() };
    }
    case "toggle": {
      var me2 = person(req.token), key = String(req.key || "");
      if (!KEY_RE.test(key)) throw new Error("Ungültiger Termin.");
      if (key.slice(0, 10) < today) throw new Error("Dieser Termin ist vorbei.");
      var mine = attendees(key).some(function (a) { return a.personId === me2.id; });
      if (mine) { store.remove("Anmeldungen", function (a) { return a.termin === key && a.personId === me2.id; }); return { joined: false }; }
      var cap = capacityFor(key);
      if (cap && attendees(key).length >= cap) throw new Error("Leider ausgebucht.");
      store.append("Anmeldungen", { termin: key, personId: me2.id, name: me2.name, erstellt: nowIso });
      return { joined: true };
    }
    case "rename": {
      var me3 = person(req.token), nn = cleanName(req.name);
      store.update("Personen", function (r) { return r.id === me3.id; }, { name: nn });
      return { name: nn };
    }

    // ----- Trainer:innen (PIN) -----
    case "adminOverview": {
      checkPin(req.pin);
      var allCh = store.rows("Checkins"), allCards = store.rows("Karten"), allBook = store.rows("Anmeldungen");
      var from = new Date(new Date(today + "T12:00:00").getTime() - 14 * 864e5).toISOString().slice(0, 10);
      var persons = store.rows("Personen").map(function (p) {
        var c = cardOf(p.id);
        return { id: p.id, name: p.name, hasPhone: !!p.token, erstellt: p.erstellt, left: c.left, total: c.total, last: c.history[0] || "",
          checkins: allCh.filter(function (x) { return x.personId === p.id; }).map(function (x) { return x.termin; }).sort().reverse(),
          cards: allCards.filter(function (x) { return x.personId === p.id; }).map(function (x) { return { felder: parseInt(x.felder, 10) || 0, erstellt: x.erstellt }; }),
          bookings: allBook.filter(function (x) { return x.personId === p.id && x.termin.slice(0, 10) >= today; }).map(function (x) { return x.termin; }).sort() };
      }).sort(function (a, b) { return a.name.localeCompare(b.name, "de"); });
      var bookings = {};
      allBook.filter(function (x) { return x.termin.slice(0, 10) >= from; }).forEach(function (x) {
        (bookings[x.termin] = bookings[x.termin] || []).push({ personId: x.personId, name: x.name });
      });
      var stamped = {};
      allCh.forEach(function (c) { (stamped[c.termin] = stamped[c.termin] || []).push(c.personId); });
      return { persons: persons, bookings: bookings, stamped: stamped,
        courses: coursesList(null, true),
        notices: notices() };
    }
    case "addPerson": {
      checkPin(req.pin);
      var n2 = cleanName(req.name);
      if (store.rows("Personen").some(function (r) { return r.name.toLowerCase() === n2.toLowerCase(); }) && !req.force) throw new Error("„" + n2 + "“ gibt es schon.");
      var p2 = { id: newId().slice(0, 8), name: n2, token: "", erstellt: nowIso };
      store.append("Personen", p2);
      return { id: p2.id, name: p2.name };
    }
    case "updatePerson": {
      checkPin(req.pin);
      var pu = findPerson(req.personId), nn2 = cleanName(req.name);
      ["Personen", "Anmeldungen", "Karten", "Checkins"].forEach(function (t) {
        store.update(t, function (r) { return (t === "Personen" ? r.id : r.personId) === pu.id; }, { name: nn2 });
      });
      return true;
    }
    case "deletePerson": {
      checkPin(req.pin);
      var pd = findPerson(req.personId);
      store.remove("Anmeldungen", function (r) { return r.personId === pd.id; });
      store.remove("Karten", function (r) { return r.personId === pd.id; });
      store.remove("Checkins", function (r) { return r.personId === pd.id; });
      store.remove("Personen", function (r) { return r.id === pd.id; });
      return true;
    }
    case "mergePerson": {
      // fromId wird in toId übernommen (z. B. neues Handy)
      checkPin(req.pin);
      var pf = findPerson(req.fromId), pt = findPerson(req.toId);
      if (pf.id === pt.id) throw new Error("Bitte zwei verschiedene Personen wählen.");
      ["Anmeldungen", "Karten", "Checkins"].forEach(function (t) {
        store.update(t, function (r) { return r.personId === pf.id; }, { personId: pt.id, name: pt.name });
      });
      if (pf.token && !pt.token) store.update("Personen", function (r) { return r.id === pt.id; }, { token: pf.token });
      store.remove("Personen", function (r) { return r.id === pf.id; });
      return true;
    }
    case "addCard": {
      checkPin(req.pin);
      var pp = findPerson(req.personId), f = parseInt(req.felder, 10);
      if (!f || f < -50 || f > 50) throw new Error("Bitte eine Zahl zwischen -50 und 50 angeben.");
      store.append("Karten", { personId: pp.id, name: pp.name, felder: f, erstellt: nowIso });
      return cardOf(pp.id);
    }
    case "checkinMany": {
      checkPin(req.pin);
      var dayM = String(req.datum || today).slice(0, 10), done = [], skipped = [], minus = [];
      (req.personIds || []).forEach(function (pid) {
        var pm = store.rows("Personen").filter(function (r) { return r.id === pid; })[0];
        if (!pm) return;
        if (store.rows("Checkins").some(function (c) { return c.personId === pm.id && c.termin === dayM; })) { skipped.push(pm.name + " (schon abgestempelt)"); return; }
        var lf = cardOf(pm.id).left;
        store.append("Checkins", { personId: pm.id, name: pm.name, datum: today, termin: dayM });
        done.push(pm.name);
        if (lf < 1) minus.push(pm.name + " (" + (lf - 1) + ")");
      });
      return { done: done, skipped: skipped, minus: minus };
    }
    case "undoCheckin": {
      checkPin(req.pin);
      store.remove("Checkins", function (c) { return c.personId === req.personId && c.termin === String(req.datum).slice(0, 10); });
      return true;
    }
    case "adminBook": {
      checkPin(req.pin);
      var pb = findPerson(req.personId), kb = String(req.key || "");
      if (!KEY_RE.test(kb)) throw new Error("Ungültiger Termin.");
      if (attendees(kb).some(function (x) { return x.personId === pb.id; })) return true;
      store.append("Anmeldungen", { termin: kb, personId: pb.id, name: pb.name, erstellt: nowIso });
      return true;
    }
    case "adminUnbook": {
      checkPin(req.pin);
      store.remove("Anmeldungen", function (x) { return x.termin === req.key && x.personId === req.personId; });
      return true;
    }
    case "addNotice": {
      checkPin(req.pin);
      if (!req.titel || !req.text) throw new Error("Titel und Text fehlen.");
      store.append("Hinweise", { datum: nowIso, titel: String(req.titel).slice(0, 80), text: String(req.text).slice(0, 600), art: req.art || "info" });
      return true;
    }
    case "deleteNotice": {
      checkPin(req.pin);
      store.remove("Hinweise", function (h) { return h.datum === req.datum; });
      return true;
    }
    case "courses": {
      // öffentlich (Webseite): Kurse ohne Namen der Teilnehmenden
      return coursesList(null);
    }
    case "saveCourse": {
      checkPin(req.pin);
      var c = req.kurs || {}, titel = String(c.titel || "").trim();
      if (titel.length < 2) throw new Error("Bitte einen Kurstitel eingeben.");
      var rec = { titel: titel.slice(0, 80), leitung: String(c.leitung || "").slice(0, 60), beschreibung: String(c.beschreibung || "").slice(0, 600),
        level: String(c.level || "").slice(0, 40), uhrzeit: String(c.uhrzeit || "").slice(0, 20), ort: String(c.ort || "").slice(0, 80),
        preis: String(c.preis || "").slice(0, 40), plaetze: String(parseInt(c.plaetze, 10) || 12), aktiv: c.aktiv === false || c.aktiv === "nein" ? "nein" : "ja" };
      if (c.id && store.rows("Kurse").some(function (k) { return k.id === c.id; })) {
        store.update("Kurse", function (k) { return k.id === c.id; }, rec);
        return { id: c.id };
      }
      rec.id = newId().slice(0, 6);
      store.append("Kurse", rec);
      return { id: rec.id };
    }
    case "deleteCourse": {
      checkPin(req.pin);
      store.remove("Anmeldungen", function (a) { return a.termin.indexOf("|kurs-" + req.id) > 0 && a.termin.slice(11) === "kurs-" + req.id; });
      store.remove("Kurstermine", function (d) { return d.kursId === req.id; });
      store.remove("Kurse", function (k) { return k.id === req.id; });
      return true;
    }
    case "addCourseDate": {
      checkPin(req.pin);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(req.datum)) throw new Error("Datum fehlt.");
      if (!store.rows("Kurse").some(function (k) { return k.id === req.kursId; })) throw new Error("Kurs nicht gefunden.");
      store.remove("Kurstermine", function (d) { return d.kursId === req.kursId && d.datum === req.datum; });
      store.append("Kurstermine", { kursId: req.kursId, datum: req.datum, plaetze: req.plaetze ? String(parseInt(req.plaetze, 10)) : "" });
      return true;
    }
    case "deleteCourseDate": {
      checkPin(req.pin);
      store.remove("Anmeldungen", function (a) { return a.termin === req.datum + "|kurs-" + req.kursId; });
      store.remove("Kurstermine", function (d) { return d.kursId === req.kursId && d.datum === req.datum; });
      return true;
    }
  }
  throw new Error("Unbekannte Aktion.");
}

// ================= Google-Sheets-Anbindung =================
// Einmalig ausführen: Funktion "setup" oben im Editor auswählen → ▶ Ausführen.

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(ACRO_TABLES).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.getRange(1, 1, 1, ACRO_TABLES[name].length).setValues([ACRO_TABLES[name]]).setFontWeight("bold");
    sh.getRange("A:Z").setNumberFormat("@");
    sh.setFrozenRows(1);
  });
  ss.getSheets().forEach(function (s) { if (!ACRO_TABLES[s.getName()] && s.getLastRow() === 0) ss.deleteSheet(s); });
  var st = ss.getSheetByName("Einstellungen");
  if (st.getLastRow() < 2) st.getRange(2, 1, 1, 2).setNumberFormat("@").setValues([["trainerPin", "BITTE-AENDERN"]]);
  var ku = ss.getSheetByName("Kurse");
  if (ku.getLastRow() < 2) ku.getRange(2, 1, 1, 10).setNumberFormat("@").setValues([["sophie", "Kurs mit Sophie", "Sophie", "Partnerakrobatik für alle Level – vom ersten Flug bis zu fortgeschrittenen Flows.", "Alle Level", "20:15", "Alte Turnhalle Sonthofen", "Preis folgt", "12", "ja"]]);
}

function sheetStore_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), cache = {};
  function sh(t) { return ss.getSheetByName(t); }
  function norm(v) {
    if (v instanceof Date) {
      if (v.getFullYear() < 1901) return Utilities.formatDate(v, ss.getSpreadsheetTimeZone(), "HH:mm");
      return Utilities.formatDate(v, "Europe/Berlin", "yyyy-MM-dd");
    }
    return v === null || v === undefined ? "" : String(v);
  }
  function rows(t) {
    if (cache[t]) return cache[t];
    var s = sh(t); if (!s || s.getLastRow() < 2) return (cache[t] = []);
    var cols = ACRO_TABLES[t];
    var vals = s.getRange(2, 1, s.getLastRow() - 1, cols.length).getValues();
    return (cache[t] = vals.map(function (r, i) { var o = { _row: i + 2 }; cols.forEach(function (c, j) { o[c] = norm(r[j]); }); return o; }));
  }
  return {
    rows: rows,
    setting: function (key) { var r = rows("Einstellungen").filter(function (x) { return x.schluessel === key; })[0]; return r ? r.wert : ""; },
    append: function (t, obj) {
      var s = sh(t), cols = ACRO_TABLES[t], row = s.getLastRow() + 1;
      s.getRange(row, 1, 1, cols.length).setNumberFormat("@").setValues([cols.map(function (c) { return obj[c] === undefined ? "" : String(obj[c]); })]);
      delete cache[t];
    },
    remove: function (t, fn) {
      var del = rows(t).filter(fn).map(function (r) { return r._row; }).sort(function (a, b) { return b - a; });
      del.forEach(function (n) { sh(t).deleteRow(n); }); delete cache[t];
    },
    update: function (t, fn, patch) {
      var cols = ACRO_TABLES[t];
      rows(t).filter(fn).forEach(function (r) { Object.keys(patch).forEach(function (k) { sh(t).getRange(r._row, cols.indexOf(k) + 1).setNumberFormat("@").setValue(String(patch[k])); }); });
      delete cache[t];
    }
  };
}

function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

function doGet() { return out_({ ok: true, info: "Partnerakrobatik Sonthofen – Schnittstelle läuft." }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var req = JSON.parse(e.postData.contents);
    var data = acroHandle(req, sheetStore_(), Utilities.formatDate(new Date(), "Europe/Berlin", "yyyy-MM-dd'T'HH:mm:ss"), function () { return Utilities.getUuid().replace(/-/g, ""); });
    return out_({ ok: true, data: data });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
