'use strict';
// Müllabfuhr heute, morgen und übermorgen. Läuft unabhängig von app.js und fragt nichts ab.
// Termine aus dem Müllfahrplan der Stadt Haar (Ausgaben 2026 und 2027), Monat-Tag.
// Feiertage sind darin schon berücksichtigt. Nicht enthalten: Gelbe Tonne. Für ein neues Jahr: Block ergänzen und BIS ändern.
(() => {
const VON = '2026-12-25', BIS = '2027-12-31';
const PLAN = {
  2026: {
    'Biotonne': '12-29',
    'Papiertonne': '12-31',
  },
  2027: {
    'Restmülltonne': '01-09 01-22 02-05 02-19 03-05 03-19 04-03 04-16 04-30 05-14 05-29 06-11 06-25 07-09 07-23 08-06 08-20 09-03 09-17 10-01 10-15 10-29 11-12 11-26 12-10 12-24',
    'Biotonne': '01-05 01-19 02-02 02-16 03-02 03-16 03-31 04-13 04-27 05-04 05-11 05-19 05-25 06-01 06-08 06-15 06-22 06-29 07-06 07-13 07-20 07-27 08-03 08-10 08-17 08-24 08-31 09-07 09-14 09-21 09-28 10-12 10-26 11-09 11-23 12-07 12-21',
    'Papiertonne': '01-14 01-28 02-11 02-25 03-11 03-25 04-08 04-22 05-07 05-21 06-03 06-17 07-01 07-15 07-29 08-12 08-26 09-09 09-23 10-07 10-21 11-05 11-18 12-02 12-16 12-30',
    'Gelber Sack': '01-08 01-21 02-04 02-18 03-04 03-18 04-02 04-15 04-29 05-13 05-28 06-10 06-24 07-08 07-22 08-05 08-19 09-02 09-16 09-30 10-14 10-28 11-11 11-25 12-09 12-22',
    'Gartenabfall, Beginn 7 Uhr': '04-05 11-08',
  },
};
const am = {};                                // Datum → was abgeholt wird
for (const [jahr, arten] of Object.entries(PLAN)) for (const [art, tage] of Object.entries(arten)) for (const t of tage.split(' ')) (am[`${jahr}-${t}`] ||= []).push(art);

const heute = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit'});
const mittag = tag => new Date(tag + 'T12:00:00Z');
const plus = (tag, n) => new Date(+mittag(tag) + n * 864e5).toISOString().slice(0, 10);
const kurz = new Intl.DateTimeFormat('de-DE', {timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short'});
const $ = id => document.getElementById(id);
// Eigene Symbole: jede Art hat eine andere Form, die Farbe kommt nur dazu. Die Farben stehen in style.css.
const TONNE = f => `<path d="M7 11h18l-1.500 17h-15z" style="fill:var(--${f})"/><path d="M5 7.500h22V11H5zM13 7.500V5h6v2.500" style="fill:var(--${f})"/>`;
const BILD = {
  'Restmülltonne': TONNE('m-rest') + '<path d="M12.500 15l.5 9M16 15v9M19.500 15l-.5 9"/>',
  'Biotonne': TONNE('m-bio') + '<path d="M12.500 23c-1-5 2-7.500 7.500-7.500 0 5.500-2.500 8.500-7.500 7.500zM11.500 25l4-5" style="fill:var(--m-hell)"/>',
  'Papiertonne': TONNE('m-papier') + '<path d="M12.500 14.500h7v9.500h-7zM14.500 17.500h3M14.500 20.500h3" style="fill:var(--m-hell)"/>',
  'Gelber Sack': '<path d="M13 9C6 14 4 21 6.500 28h19C28 21 26 14 19 9z" style="fill:var(--m-gelb)"/><path d="M12 4l2 5h4l2-5-4 1.500zM12.500 9.500h7" style="fill:var(--m-gelb)"/>',
  'Gartenabfall, Beginn 7 Uhr': '<path d="M7 25C4 12 12 5 27 5c0 15-7 23-20 20z" style="fill:var(--m-garten)"/><path d="M4 29L19 13M12 21v-6M12 21h6"/>',
};
const bild = a => `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">${BILD[a]}</svg>`;
let gezeigt = '';
function zeige() {
  const h = heute.format(Date.now());
  if (h === gezeigt) return;
  gezeigt = h;
  const T = ['Heute', 'Morgen', 'Übermorgen'].map((name, n) => ({name, tag: plus(h, n)}));
  const L = T.filter(t => am[t.tag]), fehlt = T.some(t => t.tag < VON || t.tag > BIS);
  $('sAbf').hidden = !L.length && !fehlt;      // an drei Tagen keine Abholung: nichts zeigen
  $('abf').innerHTML = L.map(t => `<li><span><b>${t.name}</b> <small>${kurz.format(mittag(t.tag))}</small></span><span>${am[t.tag].map(a => `<span class="art">${bild(a)}<span>${a}</span></span>`).join('')}</span></li>`).join('');
  $('abf').hidden = !L.length;
  $('abfN').textContent = fehlt ? `Termine fehlen: Die Daten auf dieser Seite reichen bis ${BIS.slice(8)}.${BIS.slice(5, 7)}.${BIS.slice(0, 4)}. Neuere stehen im Müllfahrplan der Stadt Haar.` : '';
  $('abfN').hidden = !fehlt;
}
zeige();
setInterval(zeige, 10000);                    // Tageswechsel um Mitternacht
document.addEventListener('visibilitychange', zeige);
addEventListener('pageshow', zeige);
})();
