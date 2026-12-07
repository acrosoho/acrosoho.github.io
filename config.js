// ============================================================
//  EINSTELLUNGEN – diese Datei könnt ihr direkt auf GitHub bearbeiten
//  (Datei öffnen → Stift-Symbol → ändern → "Commit changes").
//  Nach ca. 1 Minute ist die Änderung online.
// ============================================================

window.ACRO = {
  // --- Google Sheet (Datenbank) -------------------------------
  // Web-App-URL des Google Apps Script (Bereitstellen -> Web-App).
  scriptUrl: "https://script.google.com/macros/s/AKfycbwPnGkDD0WIVsHLL6dZfkgD6Hu0GcdyUGzYVe52mjXppIFwheEYW8mTxIqBs8Bvyf2cJg/exec",
  // Link zur Tabelle – erscheint im Trainer-Bereich
  sheetUrl: "https://docs.google.com/spreadsheets/d/1Oef0O4vuYQN4riITfIOiF-dkWmP1WB8De4-PkMCj9O0/edit",

  // --- Kontakt -----------------------------------------------
  email: "info@acrosoho.de",
  whatsapp: "#",   // Einladungslink zur WhatsApp-Gruppe
  instagram: "#",  // z. B. https://instagram.com/...

  // --- Preise ------------------------------------------------
  prices: {
    monday: "10 €",   // Montag: Einsteigerkurs, angeleitetes Training (Blaichach)
    tuesday: "10 €",  // Dienstag: Free Flow Jam / Fortgeschrittene (Alte Turnhalle)
    card5: "50 €",    // 5er-Karte (Alte Turnhalle)
    card10: "100 €"   // 10er-Karte (Alte Turnhalle)
  },

  // --- Wochenplan (0 = Sonntag, 1 = Montag, 2 = Dienstag …) ---
  schedule: [
    {
      day: 1, dayName: "Montag", time: "18:00",
      place: "Blaichach", address: "Sonthofener Str. 41, 87544 Blaichach",
      maps: "https://www.google.com/maps/search/?api=1&query=Sonthofener+Str.+41,+87544+Blaichach",
      price: "10 €",
      items: ["Einsteigerkurs", "Angeleitetes Training"]
    },
    {
      day: 2, dayName: "Dienstag", time: "20:15",
      place: "Alte Turnhalle Sonthofen", address: "Frühlingstraße 4, 87527 Sonthofen",
      maps: "https://www.google.com/maps/search/?api=1&query=Fr%C3%BChlingstra%C3%9Fe+4,+87527+Sonthofen",
      price: "10 €",
      items: ["Free Flow Jam", "Fortgeschrittene (alle 14 Tage)"]
    }
  ],

  // Kurse (z. B. Kurs mit Sophie) legt ihr im Trainer-Bereich an – mit Leitung,
  // Beschreibung, Level, Uhrzeit, Ort, Preis, Plätzen und Terminen.

  // Hinweise (Ausfälle, Ferien …) veröffentlicht ihr im Trainer-Bereich.
};
