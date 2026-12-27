'use strict';
// Läuft vor app.js: fragt die beiden Abfahrtslisten schon ab, während der Rest der Seite noch lädt.
// app.js übernimmt die Antworten. Weichen die Adressen dort ab, fragt es einfach selbst.
window.haarStart = {at: Date.now()};
let drei;                                      // nur bei Zielen mit zweitem Umstieg: 54, U3 oder U6
let ruhe = false;                              // Nachtpause laut Fahrplan (von app.js gemerkt): keine Abfahrten abfragen
// Damit beim Laden nichts springt: ohne Fußweg ist die Strecke kürzer. Abends kommt oft keine weitere Verbindung,
// dann erscheint alles unter der Strecke erst, wenn das feststeht, spätestens nach 3 Sekunden.
{
  const C = document.documentElement.classList, h = parseInt(new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', hour: 'numeric', hourCycle: 'h23'}).format(Date.now()), 10);
  let o; try { o = JSON.parse(localStorage.getItem('haar-abfahrt')); } catch { /* nichts gespeichert */ }
  try { ruhe = JSON.parse(localStorage.getItem('haar-abfahrt-ruhe'))[(['m', 'p', 'v', 'u', 'b'].includes(o?.dir) ? o.dir : 'm') + (o?.back === true ? 1 : 0)].some(([a, b]) => a <= Date.now() && Date.now() < b); } catch { /* nichts gemerkt */ }
  C.toggle('kurz', o?.walk?.['de:09184:2165'] == null && !(o?.back === true && o.walk?.[{p: 'de:09162:10', v: 'de:09175:4010', u: 'de:09162:30', b: 'de:09162:77'}[o.dir] ?? 'de:09162:1'] != null));
  drei = {u: ['de:09162:2:52:52', 'de:09162:30:51:51', 'UBAHN'], b: ['de:09162:5:3:3', 'de:09162:77:1:1', 'BUS']}[o?.dir];
  if (drei) { C.add('um'); drei = `${drei[o.back === true ? 1 : 0]}&limit=30&transportTypes=${drei[2]}`; }
  if (h >= 20 || h < 4) { C.add('spaet'); setTimeout(() => C.remove('spaet'), 3000); }
}
if (!document.hidden && !ruhe) for (const s of ['de:09184:2165&limit=30&transportTypes=REGIONAL_BUS', 'de:09184:2140&limit=30&transportTypes=SBAHN', ...drei ? [drei] : []]) {
  const u = 'https://www.mvg.de/api/bgw-pt/v3/departures?globalId=' + s;
  try { (window.haarStart[u] = fetch(u, {signal: AbortSignal.timeout(15000), credentials: 'omit', cache: 'no-store'})).catch(() => {}); } catch { /* dann fragt app.js */ }
}
