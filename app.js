(function () {
  var C = window.ACRO, API = window.API, root = document.getElementById("app");
  var ME_KEY = "acro-me";
  var S = { tab: "training", data: null, busy: false, msg: null };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ymd(d) { var z = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); }
  function fmt(iso, o) { return new Date(String(iso).slice(0, 10) + "T12:00:00").toLocaleDateString("de-DE", o || { weekday: "long", day: "numeric", month: "long" }); }
  function me() { try { return JSON.parse(localStorage.getItem(ME_KEY)); } catch (e) { return null; } }
  function setMe(v) { try { v ? localStorage.setItem(ME_KEY, JSON.stringify(v)) : localStorage.removeItem(ME_KEY); } catch (e) {} }
  var ICON = {
    training: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    kurse: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.4 3.5 5.2"/>',
    karte: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
    hinweise: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'
  };
  function svg(p, s, c) { return '<svg aria-hidden="true" width="' + (s || 24) + '" height="' + (s || 24) + '" viewBox="0 0 24 24" fill="none" stroke="' + (c || "currentColor") + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>"; }
  function msg() { return S.msg ? '<p class="msg ' + S.msg.kind + '" role="status">' + esc(S.msg.text) + "</p>" : ""; }
  function flash(kind, text) { S.msg = { kind: kind, text: text }; render(); clearTimeout(flash.t); flash.t = setTimeout(function () { S.msg = null; render(); }, 3500); }

  // Nächste Trainings aus dem Wochenplan
  function sessions() {
    var now = new Date(), out = [];
    for (var w = 0; w < 2; w++) C.schedule.forEach(function (s) {
      if (s.planned) return;
      var d = new Date(now), hm = s.time.split(":");
      d.setHours(+hm[0], +hm[1], 0, 0);
      d.setDate(d.getDate() + ((s.day - now.getDay() + 7) % 7) + 7 * w);
      if (d.getTime() + 3 * 3600e3 < now.getTime()) d.setDate(d.getDate() + 7);
      out.push({ d: d, s: s, key: ymd(d) + "|training" });
    });
    out.sort(function (a, b) { return a.d - b.d; });
    var seen = {};
    return out.filter(function (x) { if (seen[x.key]) return false; seen[x.key] = 1; return true; }).slice(0, 4);
  }

  // ---------- Erster Start: Name ----------
  function welcome() {
    root.innerHTML = '<main class="screen" style="padding-bottom:40px">' +
      '<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px"><img src="logo.png" alt="Logo Partnerakrobatik Sonthofen" width="150" style="height:auto;flex:none">' +
      '<h1 class="t">Willkommen!</h1><p style="color:var(--muted)">Sag uns einmal, wie du heißt – dann kannst du dich mit einem Tipp zu Trainings und Kursen anmelden. Kein Passwort, keine E-Mail.</p></div>' + msg() +
      '<form id="f" style="display:flex;flex-direction:column;gap:14px">' +
      '<label class="f">Dein Name<input name="name" autocomplete="name" required minlength="2" maxlength="40" placeholder="z. B. Lena Berger"></label>' +
      '<label style="display:flex;gap:10px;align-items:flex-start;font-size:15px;color:var(--muted)"><input type="checkbox" name="ok" required style="width:22px;height:22px;flex:none;margin-top:2px"><span>Mein Vorname und der erste Buchstabe meines Nachnamens dürfen in den Teilnehmerlisten für andere sichtbar sein. (<a href="datenschutz.html">Datenschutz</a>)</span></label>' +
      '<button class="btn btn-primary" type="submit" id="go">Los geht’s</button></form>' +
      '<section class="box" style="display:flex;flex-direction:column;gap:12px"><p style="font-weight:600">Bin bereits angemeldet</p>' +
      '<p style="font-size:14px;color:var(--muted)">Neues Handy oder Browser gewechselt? Gib die ersten 2 Buchstaben deines Vornamens und den ersten deines Nachnamens ein.</p>' +
      '<form id="fm" style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap">' +
      '<label class="f" style="flex:0 0 auto">Vorname<input name="a" required minlength="2" maxlength="2" autocomplete="off" autocapitalize="characters" placeholder="LE" style="width:84px;text-align:center;text-transform:uppercase;font-size:20px;letter-spacing:.1em"></label>' +
      '<label class="f" style="flex:0 0 auto">Nachname<input name="b" required maxlength="1" autocomplete="off" autocapitalize="characters" placeholder="B" style="width:64px;text-align:center;text-transform:uppercase;font-size:20px"></label>' +
      '<button class="btn btn-outline btn-sm" id="fmgo" style="flex:1 1 120px">Suchen</button></form><div id="fmr" style="display:flex;flex-direction:column;gap:8px"></div></section>' +
      '<div class="box" style="background:var(--teal-light);border:none;color:var(--teal-dark);font-size:14px">Tipp: Als App installieren – im Browser auf <b>Teilen</b> → <b>Zum Home-Bildschirm</b>.</div>' +
      '<p style="text-align:center"><a href="index.html">← Zur Webseite</a></p></main>';
    var f = document.getElementById("f");
    f.onsubmit = async function (e) {
      e.preventDefault();
      var b = document.getElementById("go"); b.disabled = true; b.textContent = "Einen Moment …";
      try { setMe(await API.call("register", { name: f.name.value })); S.msg = null; await refresh(); }
      catch (err) { S.msg = { kind: "err", text: err.message }; welcome(); }
    };
    var fm = document.getElementById("fm"), out = document.getElementById("fmr");
    fm.a.oninput = function () { if (fm.a.value.length >= 2) fm.b.focus(); };
    fm.onsubmit = async function (e) {
      e.preventDefault();
      var ini = (fm.a.value + fm.b.value).toUpperCase();
      out.innerHTML = '<p style="font-size:14px;color:var(--muted)">Suche …</p>';
      try {
        var list = await API.call("findMe", { initials: ini });
        if (!list.length) { out.innerHTML = '<p style="font-size:14px;color:var(--bad)">Niemanden gefunden. Prüf die Buchstaben oder melde dich oben neu an.</p>'; return; }
        out.innerHTML = '<p style="font-size:14px;color:var(--muted)">Das bin ich:</p>' + list.map(function (p) { return '<button class="btn btn-primary btn-sm" data-claim="' + esc(p.id) + '">' + esc(p.name) + "</button>"; }).join("");
        out.querySelectorAll("[data-claim]").forEach(function (b) {
          b.onclick = async function () {
            b.disabled = true; b.textContent = "Einen Moment …";
            try { setMe(await API.call("claimMe", { id: b.dataset.claim, initials: ini })); S.msg = null; await refresh(); }
            catch (err) { out.innerHTML = '<p style="font-size:14px;color:var(--bad)">' + esc(err.message) + "</p>"; }
          };
        });
      } catch (err) { out.innerHTML = '<p style="font-size:14px;color:var(--bad)">' + esc(err.message) + "</p>"; }
    };
  }

  // ---------- Daten laden ----------
  async function refresh() {
    var m = me(); if (!m) return welcome();
    try {
      S.data = await API.call("overview", { token: m.token, keys: sessions().map(function (x) { return x.key; }) });
    } catch (e) {
      if (e.message === "UNKNOWN_DEVICE") { setMe(null); S.msg = { kind: "err", text: "Dein Eintrag wurde nicht gefunden – bitte melde dich neu an." }; return welcome(); }
      S.msg = { kind: "err", text: "Keine Verbindung: " + e.message };
    }
    render();
  }

  // Abgesagte Trainings kommen als Hinweis mit art "abgesagt:<termin>"
  function cancelOf(key) { return ((S.data && S.data.notices) || []).filter(function (n) { return String(n.art) === "abgesagt:" + key; })[0]; }

  // ---------- Ansichten ----------
  // Ein Block pro Tag: Training und Kurse zusammen, jeweils mit eigenem Haken
  function training() {
    var D = S.data, today = ymd(new Date()), days = {};
    function day(ds) { return days[ds] = days[ds] || { ds: ds, items: [] }; }
    sessions().forEach(function (x) {
      var info = D.sessions[x.key] || { count: 0, names: [], mine: false };
      day(ymd(x.d)).items.push({ kind: "training", key: x.key, time: x.s.time, title: "Training", s: x.s, info: info, ab: cancelOf(x.key) });
    });
    var last = Object.keys(days).sort().pop() || today;
    (D.courses || []).forEach(function (k) {
      k.termine.forEach(function (t) {
        if (t.datum < today || t.datum > last) return;
        day(t.datum).items.push({ kind: "kurs", key: t.key, time: k.uhrzeit || "", title: k.titel, k: k, t: t });
      });
    });
    var list = Object.keys(days).sort().map(function (ds) { var b = days[ds]; b.items.sort(function (a, c) { return a.time < c.time ? -1 : a.time > c.time ? 1 : 0; }); return b; });
    var tick = svg('<path d="M20 6 9 17l-5-5"/>', 18, "#fff");

    function row(it) {
      if (it.kind === "training") {
        var s = it.s, i = it.info;
        var sub = [s.items.join(" · "), s.price].filter(Boolean).join(" · ");
        if (it.ab) {
          var grund = String(it.ab.text).split(" – ")[1] || "";
          return '<div class="trow off"><p class="abgesagt">ABGESAGT</p><div class="tline"><span class="tick" aria-hidden="true"></span><div class="tbody"><p class="tt"><s>Training</s> <span>' + esc(it.time) + ' Uhr</span></p><p class="ts">' + esc(grund || sub) + "</p></div></div></div>";
        }
        var who = i.count ? i.count + (i.count === 1 ? " kommt: " : " kommen: ") + esc(i.names.join(", ")) : "Noch niemand eingetragen";
        return '<button class="trow' + (i.mine ? " on" : "") + '" data-toggle="' + esc(it.key) + '" role="checkbox" aria-checked="' + !!i.mine + '"><span class="tline"><span class="tick">' + (i.mine ? tick : "") + '</span><span class="tbody"><span class="tt">Training <span>' + esc(it.time) + ' Uhr</span></span><span class="ts">' + esc(sub) + '</span><span class="tw">' + who + "</span></span></span></button>";
      }
      var k = it.k, t = it.t, free = t.plaetze - t.count, full = !t.mine && free <= 0;
      var meta = [k.leitung ? "mit " + k.leitung : "", k.level, k.preis].filter(Boolean).map(esc).join(" · ");
      var status = t.mine ? "Du bist dabei" : full ? "Ausgebucht" : free + " von " + t.plaetze + " Plätzen frei";
      var info = k.beschreibung ? '<details class="tinfo"><summary>Mehr zum Kurs</summary><p>' + esc(k.beschreibung) + (k.ort ? "<br><b>" + esc(k.ort) + "</b>" : "") + "</p></details>" : "";
      return '<div class="tgroup"><button class="trow kurs' + (t.mine ? " on" : "") + (full ? " full" : "") + '"' + (full ? " disabled" : ' data-toggle="' + esc(t.key) + '"') + ' role="checkbox" aria-checked="' + !!t.mine + '"><span class="tline"><span class="tick">' + (t.mine ? tick : "") + '</span><span class="tbody"><span class="tt">' + esc(k.titel) + (it.time ? " <span>" + esc(it.time) + " Uhr</span>" : "") + '</span><span class="ts">' + meta + '</span><span class="tw' + (full ? " bad" : "") + '">' + status + "</span></span></span></button>" + info + "</div>";
    }

    var head = '<header style="display:flex;align-items:center;gap:10px"><img src="logo.png" alt="" width="44" style="height:auto;flex:none"><div><p style="font-size:14px;color:var(--soft)">Hallo,</p><p style="font-size:20px;font-weight:600">' + esc(D.me.name.split(" ")[0]) + "</p></div></header>" + msg();
    var banner = D.notices[0] ? '<a href="#hinweise" class="box" style="background:var(--orange-light);border:none;text-decoration:none;color:var(--ink);display:flex;gap:12px;align-items:center">' + svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>', 22, "#6B3511") + '<span style="flex:1"><b>' + esc(D.notices[0].titel) + ":</b> " + esc(D.notices[0].text) + "</span></a>" : "";
    var planned = (C.schedule || []).filter(function (s) { return s.planned; }).map(function (s) {
      return '<section class="box" style="border:2px dashed var(--line);background:transparent;display:flex;flex-direction:column;gap:6px"><p style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b style="font-size:17px">' + esc(s.title || "Weiterer Termin") + '</b><span class="chip warm">in Arbeit</span></p><p style="font-size:15px;color:var(--muted)">' + esc(s.note || "") + "</p></section>";
    }).join("");
    return head + banner +
      list.map(function (b, i) {
        var tr = b.items.filter(function (x) { return x.kind === "training"; })[0];
        var place = tr ? tr.s.place : (b.items[0].k.ort || "");
        var time = b.items[0].time;
        var allOff = b.items.every(function (x) { return x.ab; });
        var big = i === 0;
        var route = tr && tr.s.maps && !tr.ab ? '<a class="btn btn-sm ' + (big ? "btn-light" : "btn-outline") + ' troute" href="' + esc(tr.s.maps) + '" target="_blank" rel="noopener">' + svg('<path d="m3 11 18-8-8 18-2-8z"/>', 16) + " Route</a>" : "";
        var rows = b.items.map(row).join("");
        if (big) {
          var label = (b.ds === today ? "HEUTE · " : "") + fmt(b.ds, { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
          return '<section class="today tday" aria-label="Nächster Termin">' + (allOff ? '<p class="abgesagt">ABGESAGT</p>' : "") +
            '<div class="thead"><span class="k" style="color:var(--peach)">' + esc(label) + "</span>" + route + "</div>" +
            '<p style="font-size:44px;font-weight:600;line-height:1' + (allOff ? ';text-decoration:line-through;opacity:.7' : "") + '">' + esc(time) + ' Uhr</p>' +
            '<p style="font-size:17px;color:#E3EEF1"><b style="color:#fff">' + esc(place) + "</b></p>" + rows + "</section>" + (list.length > 1 ? '<h2 class="s">Danach</h2>' : "");
        }
        return '<section class="box tday' + (allOff ? " off" : "") + '">' + (allOff ? '<p class="abgesagt">ABGESAGT</p>' : "") +
          '<div class="item"><div class="when"><small>' + esc(fmt(b.ds, { weekday: "short", day: "numeric", month: "numeric" })) + "</small><b" + (allOff ? ' style="text-decoration:line-through"' : "") + ">" + esc(time) + '</b></div><div style="flex:1;min-width:0"><p style="font-weight:600">' + esc(place) + "</p></div>" + route + "</div>" + rows + "</section>";
      }).join("") + planned;
  }

  function karte() {
    var c = S.data.card, size = c.size || 10, neg = Math.min(0, c.left || 0), has = !!c.total || neg < 0, left = Math.max(0, c.left || 0),
        used = has ? size - Math.min(size, left) : 0, pills = "";
    for (var i = 1; i <= size; i++) {
      var tilt = ((i * 37) % 9 - 4) * 0.8;
      if (i <= used) pills += '<span class="pill-st on" style="--r:' + tilt + 'deg;--d:' + (i * 70) + 'ms">' + svg('<path d="M20 6 9 17l-5-5"/>', 16, "#fff") + "</span>";
      else pills += '<span class="pill-st' + (has && i === used + 1 ? " next" : "") + '"></span>';
    }
    var status = neg < 0 ? neg + (neg === -1 ? " Training" : " Trainings") + " im Minus" : has ? (left ? "Noch " + left + " von " + size + " Trainings" : "Karte aufgebraucht") : "Noch keine Karte",
        minusBox = neg < 0 ? '<div class="box" style="background:var(--bad-bg);border-color:#F0D3CA;display:flex;gap:12px;align-items:center"><b style="font-size:28px;color:var(--bad);flex:none">' + neg + '</b><p style="font-size:15px">Du hast ' + (-neg) + (neg === -1 ? " Training" : " Trainings") + " mehr gemacht, als auf deiner Karte war. Das wird mit deiner nächsten Karte verrechnet.</p></div>" : "",
        price = size === 5 ? C.prices.card5 : C.prices.card10,
        extra = left > size ? '<p style="text-align:center;font-size:14px;color:var(--muted)">+ ' + (left - size) + " weitere Felder auf deiner nächsten Karte</p>" : "",
        rows = (C.schedule || []).filter(function (s) { return !s.planned; }).map(function (s) {
          return '<div class="sc-row"><span>' + svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 22, "var(--muted)") + "<b>" + esc(s.dayName ? s.dayName + "s" : ["So","Mo","Di","Mi","Do","Fr","Sa"][s.day] + ".") + " " + esc(s.time) + ' Uhr</b></span><span>' + svg('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', 22, "var(--muted)") + "<b>" + esc(String(s.place || "").replace("Alte Turnhalle ", "")) + "</b></span></div>";
        }).join('<i class="sc-dots"></i>');
    if (!has) return '<header class="sc-head"><p class="sc-eyebrow">ACRO YOGA IN SONTHOFEN</p><h1 class="sc-title">Deine Karte</h1><p class="sc-script">für alle, die gern bleiben wollen</p></header>' +
      '<section class="box" style="display:flex;flex-direction:column;gap:10px;text-align:center;padding:24px 18px"><img src="logo-neg.png" alt="" width="80" style="margin:0 auto;height:auto"><p style="font-size:20px;font-weight:600">Du hast noch keine Karte</p>' +
      '<p style="color:var(--muted)">Mit einer 5er- oder 10er-Karte musst du nicht jedes Mal an Bargeld denken. Kauf sie einfach beim Training – wir schalten sie frei und stempeln dich ab.</p>' +
      '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><span class="chip">5er-Karte · ' + esc(C.prices.card5) + '</span><span class="chip">10er-Karte · ' + esc(C.prices.card10) + "</span></div></section>" +
      (rows ? '<div class="sc-info">' + rows + "</div>" : "") +
      (c.history.length ? '<h2 class="s">Verlauf</h2><div class="box" style="padding:4px 16px">' + c.history.slice(0, 10).map(function (d, i, a) { return '<div style="display:flex;justify-content:space-between;padding:12px 0;' + (i < a.length - 1 ? "border-bottom:1px solid #EFEAE0" : "") + '"><span>Training</span><span style="color:var(--soft)">' + esc(fmt(d, { weekday: "short", day: "numeric", month: "long" })) + "</span></div>"; }).join("") + "</div>" : "") +
      '<p style="text-align:center;font-size:13px;color:var(--soft)">Einzelpreis: ' + esc(C.prices.tuesday) + " pro Abend</p>";
    return '<header class="sc-head"><p class="sc-eyebrow">ACRO YOGA IN SONTHOFEN</p><h1 class="sc-title">' + (has ? size : 10) + '-er Karte</h1><p class="sc-script">für alle, die gern bleiben wollen</p></header>' +
      '<div class="sc-stage"><svg class="sc-blob" viewBox="0 0 400 300" aria-hidden="true"><path d="M58 52C120 6 260 -8 330 30s78 120 50 178-120 92-210 84S18 250 8 180 4 92 58 52z"/></svg>' +
      '<section class="sc-card' + (has ? "" : " empty") + '" aria-label="Stempelkarte: ' + esc(status) + '">' +
        '<div class="sc-top"><div><p class="sc-brand">ACRO SOHO</p><p class="sc-type">' + (has ? size + "ER KARTE" : "STEMPELKARTE") + '</p><p class="sc-name">' + esc(S.data.me.name) + '</p></div><img src="logo-neg.png" alt="" class="sc-logo"></div>' +
        '<div class="sc-pills' + (size === 5 ? " five" : "") + '">' + pills + "</div>" +
        '<div class="sc-foot"><span>' + esc(status) + '</span><b>' + esc(price) + "</b></div>" +
        (has ? "" : '<p class="sc-hint">Kauf deine Karte bar beim Training – wir schalten sie frei.</p>') +
      "</section></div>" + minusBox + extra +
      (rows ? '<div class="sc-info">' + rows + "</div>" : "") +
      '<div class="box" style="display:flex;flex-direction:column;gap:6px"><p style="font-weight:600">Karten für die Alte Turnhalle (dienstags)</p><p style="font-size:15px;color:var(--muted)">5er-Karte: <b style="color:var(--ink)">' + esc(C.prices.card5) + "</b> · 10er-Karte: <b style=\"color:var(--ink)\">" + esc(C.prices.card10) + '</b><br>Bar beim Training kaufen – die Trainer:innen schalten sie frei und stempeln dich ab.</p></div>' +
      '<h2 class="s">Verlauf</h2><div class="box" style="padding:4px 16px">' +
      (c.history.slice(0, 10).map(function (d, i, a) { return '<div style="display:flex;justify-content:space-between;padding:12px 0;' + (i < a.length - 1 ? "border-bottom:1px solid #EFEAE0" : "") + '"><span>Training</span><span style="color:var(--soft)">' + esc(fmt(d, { weekday: "short", day: "numeric", month: "long" })) + "</span></div>"; }).join("") || '<p style="padding:12px 0;color:var(--muted)">Noch keine Trainings abgestempelt.</p>') + "</div>" +
      '<p style="text-align:center;font-size:13px;color:var(--soft)">Einzelpreis: ' + esc(C.prices.tuesday) + " pro Abend</p>";
  }

  function hinweise() {
    var D = S.data;
    return '<header><p class="k" style="color:var(--orange-dark)">HINWEISE</p><h1 class="t">Neuigkeiten</h1></header>' + msg() + '<div class="list">' +
      (D.notices.length ? D.notices.map(function (n) { return '<div class="box"><p style="font-weight:600">' + esc(n.titel) + '</p><p style="color:var(--muted)">' + esc(n.text) + '</p><p style="font-size:13px;color:var(--soft);margin-top:4px">' + esc(fmt(n.datum, { day: "numeric", month: "long" })) + "</p></div>"; }).join("") : '<p class="box">Keine aktuellen Hinweise.</p>') + "</div>" +
      '<p style="font-size:13px;color:var(--soft)">Wichtige Änderungen kommen zusätzlich in die WhatsApp-Gruppe.</p>' +
      '<h2 class="s">Auf diesem Handy</h2><div class="box" style="display:flex;flex-direction:column;gap:12px"><p>Angemeldet als <b>' + esc(D.me.name) + '</b></p>' +
      '<form id="rn" style="display:flex;gap:8px"><label style="flex:1"><span class="sr">Neuer Name</span><input name="name" value="' + esc(D.me.name) + '" style="width:100%;font:inherit;font-size:16px;padding:10px 12px;border:1px solid #CFC8BA;border-radius:12px"></label><button class="btn btn-outline btn-sm">Ändern</button></form>' +
      '<button class="btn btn-sm" id="forget" style="color:var(--bad);border-color:var(--bad);align-self:flex-start">Dieses Handy abmelden</button>' +
      '<p style="font-size:13px;color:var(--soft)">Achtung: Danach erkennt die App dich nicht mehr. Deine 10er-Karte bleibt erhalten, muss dann aber von den Trainer:innen neu zugeordnet werden.</p></div>';
  }

  var VIEWS = { training: training, karte: karte, hinweise: hinweise };
  var LABEL = { training: "Termine", karte: "Karte", hinweise: "Hinweise" };

  function render() {
    if (!S.data) { root.innerHTML = '<main class="screen">' + (msg() || '<p style="text-align:center;color:var(--muted);padding-top:80px">Lädt …</p>') + "</main>"; return; }
    root.innerHTML = '<main class="screen">' + VIEWS[S.tab]() + '</main><nav class="tabs" aria-label="App-Navigation"><div>' +
      Object.keys(VIEWS).map(function (k) { return '<a class="tab" href="#' + k + '"' + (k === S.tab ? ' aria-current="page"' : "") + ' style="text-decoration:none">' + svg(ICON[k]) + LABEL[k] + "</a>"; }).join("") + "</div></nav>";
    bind();
  }

  function bind() {
    root.querySelectorAll("[data-toggle]").forEach(function (b) {
      b.onclick = async function () {
        if (S.busy) return; S.busy = true; b.disabled = true; if (b.classList.contains("trow")) b.classList.add("busy"); else b.textContent = "…";
        try { var r = await API.call("toggle", { token: me().token, key: b.dataset.toggle }); await refresh(); flash("ok", r.joined ? "Eingetragen – bis dann!" : "Ausgetragen."); }
        catch (e) { flash("err", e.message); } finally { S.busy = false; }
      };
    });
    var rn = document.getElementById("rn");
    if (rn) rn.onsubmit = async function (e) { e.preventDefault(); try { var r = await API.call("rename", { token: me().token, name: rn.name.value }); var m = me(); m.name = r.name; setMe(m); await refresh(); flash("ok", "Name geändert."); } catch (err) { flash("err", err.message); } };
    var fg = document.getElementById("forget");
    if (fg) fg.onclick = function () { if (fg.dataset.sure) { setMe(null); S.data = null; welcome(); } else { fg.dataset.sure = 1; fg.textContent = "Wirklich abmelden? Nochmal tippen"; } };
  }

  window.addEventListener("hashchange", function () { var t = location.hash.slice(1); if (t === "kurse") t = "training"; if (VIEWS[t]) { S.tab = t; render(); } });
  window.addEventListener("focus", function () { if (S.data) refresh(); });
  var t0 = location.hash.slice(1); if (t0 === "kurse") t0 = "training"; if (VIEWS[t0]) S.tab = t0;
  render(); refresh();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
