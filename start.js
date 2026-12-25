'use strict';
// Läuft vor app.js: fragt die beiden Abfahrtslisten schon ab, während der Rest der Seite noch lädt.
// app.js übernimmt die Antworten. Weichen die Adressen dort ab, fragt es einfach selbst.
window.haarStart = {at: Date.now()};
if (!document.hidden) for (const s of ['de:09184:2165&limit=30&transportTypes=REGIONAL_BUS', 'de:09184:2140&limit=30&transportTypes=SBAHN']) {
  const u = 'https://www.mvg.de/api/bgw-pt/v3/departures?globalId=' + s;
  try { (window.haarStart[u] = fetch(u, {signal: AbortSignal.timeout(15000), credentials: 'omit', cache: 'no-store'})).catch(() => {}); } catch { /* dann fragt app.js */ }
}
