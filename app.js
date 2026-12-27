'use strict';
(() => {
const $ = id => document.getElementById(id);
const MIN = 60000, HOUR = 60 * MIN;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// ---------- Zeit, immer Europe/Berlin ----------
const fmt = o => new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', ...o});
const F = {
  hm: fmt({hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}),
  h: fmt({hour: 'numeric', hourCycle: 'h23'}),
  day: fmt({year: 'numeric', month: '2-digit', day: '2-digit'}),
  top: fmt({weekday: 'short', day: 'numeric', month: 'long'}),
  wd: fmt({weekday: 'short'}),
  long: fmt({weekday: 'long', day: 'numeric', month: 'long'}),
  date: fmt({day: 'numeric', month: 'long', year: 'numeric'}),
};
const hm = t => F.hm.format(t);
const hour = t => parseInt(F.h.format(t), 10);
const minute = t => Math.floor(t / MIN);
const left = t => minute(t) - minute(Date.now());
const span = m => m < 60 ? `${m} Min` : `${Math.floor(m / 60)} Std${m % 60 ? ` ${m % 60} Min` : ''}`;
const inMin = t => { const m = left(t); return m <= 0 ? 'jetzt' : m < 60 ? `in ${m} Min` : `in ${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} Std`; };
const dayNote = t => F.day.format(t) === F.day.format(Date.now()) ? '' : `<small>${F.wd.format(t)}</small>`;

// ---------- Haltestelle und Einstellungen ----------
const HAAR = 'de:09184:2140';
// Beide Richtungen: 241 zu Haar (S), dann S-Bahn. min = Fahrzeit ab Haar (S), falls die Routenauskunft
// zu einem Zug nichts liefert (Fahrplan Mo 28.12.2026 vormittags, S4 und S6 gleich); wird mit „ca.“ angezeigt.
// her = von der Abfahrt dort bis Haar (S), für die Rückfahrt (Fahrplan 25.12.2026).
const DIRS = {
  m: {ort: 'Karlsplatz', ziel: 'de:09162:1', name: 'Karlsplatz (Stachus)', kurz: 'Karlsplatz', min: 19, her: 22,
    // Halte bis zum Ziel: geplante Bauarbeiten, die nur andere Bahnhöfe betreffen, werden nicht gezeigt
    halte: ['de:09184:2140', 'de:09184:2130', 'de:09162:920', 'de:09162:910', 'de:09162:900', 'de:09162:5', 'de:09162:4', 'de:09162:3', 'de:09162:2', 'de:09162:1']},
  p: {ort: 'Pasing', ziel: 'de:09162:10', name: 'Pasing', kurz: 'Pasing', min: 30, her: 33,
    halte: ['de:09184:2140', 'de:09184:2130', 'de:09162:920', 'de:09162:910', 'de:09162:900', 'de:09162:5', 'de:09162:4', 'de:09162:3', 'de:09162:2', 'de:09162:1', 'de:09162:6', 'de:09162:100', 'de:09162:7', 'de:09162:8', 'de:09162:31', 'de:09162:9', 'de:09162:10']},
  // Baldham: 4000 ist Vaterstetten, der Halt dazwischen
  v: {ort: 'Baldham', ziel: 'de:09175:4010', name: 'Baldham', kurz: 'Baldham', min: 5, her: 4, halte: ['de:09184:2140', 'de:09175:4000', 'de:09175:4010']},
  // Ziele mit einem zweiten Umstieg (um): S-Bahn bis dorthin, dann Bus oder U-Bahn. min und her gelten für die S-Bahn bis zum Umstieg.
  // hin, ab: Bahnsteig am Umstieg und am Ziel, die Liste reicht dort Stunden weit; gleis: S-Bahn Richtung Haar.
  // zu: Fahrtziele der Hinrichtung, kurz: Halte dazwischen, eine Fahrt bis dort hilft nicht. wechsel: so viele Minuten braucht der Umstieg mindestens.
  u: {ort: 'Poccistraße', ziel: 'de:09162:30', name: 'Poccistraße', kurz: 'Poccistraße', min: 17, her: 20,
    halte: ['de:09184:2140', 'de:09184:2130', 'de:09162:920', 'de:09162:910', 'de:09162:900', 'de:09162:5', 'de:09162:4', 'de:09162:3', 'de:09162:2', 'de:09162:50', 'de:09162:40', 'de:09162:30'],
    um: {id: 'de:09162:2', name: 'Marienplatz', art: 'UBAHN', lines: ['U3', 'U6'], hin: 'de:09162:2:52:52', ab: 'de:09162:30:51:51', gleis: 'de:09162:2:41:81', min: 4, wechsel: 3,
      zu: /^(Fürstenried|Klinikum|Großhadern|Harras|Implerstr|Thalkirchen|Basler)/, kurz: /^(Sendlinger Tor|Goetheplatz)/}},
  b: {ort: 'Mauerkircherstraße', ziel: 'de:09162:77', name: 'Mauerkircherstraße', kurz: 'Mauerkircherstr.', min: 10, her: 14,
    halte: ['de:09184:2140', 'de:09184:2130', 'de:09162:920', 'de:09162:910', 'de:09162:900', 'de:09162:5', 'de:09162:46', 'de:09162:23', 'de:09162:570', 'de:09162:133', 'de:09162:134', 'de:09162:76', 'de:09162:77'],
    um: {id: 'de:09162:5', name: 'Ostbahnhof', art: 'BUS', lines: ['54'], hin: 'de:09162:5:3:3', ab: 'de:09162:77:1:1', gleis: 'de:09162:5:45:85', min: 12, wechsel: 5,
      zu: /^(Münchner Freiheit|Giselastr)/, kurz: /^(Haidenauplatz|Grillparzer|Prinzregentenplatz|Galilei|Wehrle|Herkomer)/}},
};
const um = () => DIRS[S.dir].um;             // zweiter Umstieg des gewählten Ziels
const halt = z => z.um?.id ?? z.ziel;        // bis hierhin fährt man mit der S-Bahn
const START = {id: 'de:09184:2165', name: 'Freibadstraße'};
const KNAPP = 5;                             // unter 5 Min: „Knapper Umstieg“
const LOST = 10;                             // ab so vielen verlorenen Minuten werden Wege ohne S-Bahn gezeigt
let verlust = 0;                               // Verlust der nächsten Verbindung durch die S-Bahn, in ms
let dreiVerlust = 0;                           // dasselbe durch die 54, U3 oder U6
let busVerlust = 0;                            // dasselbe durch einen Ausfall oder eine Verspätung der 241
const KEY = 'haar-abfahrt';
const intIn = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const S = {dir: 'm', back: false, walk: {}, change: 3, ride: {}};
try {
  const o = JSON.parse(localStorage.getItem(KEY)) || {};
  if (Object.hasOwn(DIRS, o.dir)) S.dir = o.dir;
  S.back = o.back === true;
  if (intIn(o.change, 1, 15)) S.change = o.change;
  for (const id of [START.id, ...Object.values(DIRS).map(z => z.ziel)]) if (intIn(o.walk?.[id], 0, 60)) S.walk[id] = o.walk[id];
  for (const id of [START.id, HAAR]) {     // Fahrzeit der 241 ab dieser Haltestelle
    const r = o.ride?.[id];
    if (r && intIn(r.min, 1, 90) && r.at > 0) S.ride[id] = {min: r.min, at: r.at};
  }
} catch { /* Speicher gesperrt oder kaputt: ohne gespeicherte Einstellungen weiter */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* egal */ } };
// Fußweg zum ersten Halt. Auf der Rückfahrt hat jeder Ort seinen eigenen; solange er nicht eingestellt ist, gilt der der Hinfahrt.
const walkId = () => S.back ? DIRS[S.dir].ziel : START.id;
const walk = () => S.walk[walkId()] ?? S.walk[START.id] ?? null;
const vorlauf = () => walk() == null ? 0 : walk() + 1;   // Minuten vor der Abfahrt, zu denen man losgeht: Fußweg + 1 Min Reserve

// ---------- Daten laden ----------
const MVG = 'https://www.mvg.de/api/bgw-pt/v3/';
const early = window.haarStart || {};         // von start.js schon gestellte Abfragen: einmal verwendet und nur, wenn sie frisch sind
const getJson = async (url, wait = 15000) => {
  const e = Date.now() - early.at < 10000 && early[url]; delete early[url];
  const r = await (e || fetch(url, {signal: AbortSignal.timeout(wait), credentials: 'omit', cache: 'no-store'}));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};
// Eine Quelle: behält bei Fehlern die letzten Daten und wartet dann immer länger.
function source(every, max, load) {
  const q = {data: null, raw: null, plan: false, at: 0, fails: 0, next: 0, busy: false, tried: 0, old: false};
  q.run = async force => {
    if (q.busy || !force && Date.now() < q.next) return;
    q.busy = true; q.tried = Date.now();
    try {
      const d = await load();
      q.data = q.raw = d; q.at = Date.now(); q.fails = 0; q.old = false;
    } catch (e) {
      console.warn('Laden fehlgeschlagen:', e.message);
      q.fails++;
    }
    q.busy = false;
    q.next = Date.now() + (q.again && !q.fails ? (q.holes === 1 || q.holes === 2 ? 0 : 5000) : q.fails ? Math.min(max, Math.min(every, 45e3) * 2 ** Math.min(q.fails, 8)) : every);
    const gleich = q.again && q.next <= Date.now();
    q.again = false;
    render();
    if (gleich && !document.hidden && !q.plan) q.run();
  };
  return q;
}
const list = d => { if (!Array.isArray(d)) throw new Error('unerwartete Antwort'); return d; };
const toDep = d => {
  const p = d.plannedDepartureTime, r = d.realtimeDepartureTime;
  const I = (Array.isArray(d.infos) ? d.infos : []).filter(i => typeof i?.message === 'string' && i.message.trim());
  const live = d.realtime === true, t = live && Number.isFinite(r) ? r : p;
  return {
    line: String(d.label), trip: d.tripCode ?? null, to: String(d.destination ?? ''), p, d: t, live,
    late: live ? Math.round((t - p) / MIN) : 0,
    off: d.cancelled === true, sev: d.sev === true,
    // Grund der Störung und vorzeitiges Ende („Fährt nur bis Pasing“) stehen in infos
    info: I.filter(i => i.type !== 'EARLY_TERMINATION').map(i => i.message.trim().slice(0, 140)).join(', '),
    end: I.map(i => /^Fährt nur bis (.+)$/.exec(i.message.trim())?.[1]).find(Boolean) ?? null,
    g: d.platform ?? null, gNew: d.platformChanged === true,
  };
};
const deps = (d, keep) => list(d).map(toDep).filter(x => Number.isFinite(x.p) && keep(x)).sort((a, b) => a.d - b.d);

// Die MVG lässt in manchen Antworten Fahrten mittendrin aus (am 25.12.2026 mehrfach, bei gleicher Abfrage).
// Deshalb: nach dem ersten Laden bald noch einmal fragen und fehlende Fahrten erst nach drei weiteren Antworten streichen.
// Nachfragen mit etwas anderer Anzahl, sonst kommt oft dieselbe lückenhafte Antwort zurück
const max = q => 30 - Math.min(q.holes || 0, 3);
const same = x => [x.line, x.p, x.trip ?? x.to].join('|');
function fill(q, L, ab = 0) {              // ab: so viel später beginnt die Liste
  const now = Date.now(), K = new Set(L.map(same)), end = L.length ? L.at(-1).p : 0;
  // Auffällige Lücke von über 65 Minuten in den nächsten drei Stunden: dreimal nachfragen (nachts kann sie stimmen), zweimal sofort und einmal nach 5 Sekunden
  const fresh = now - q.at > 4 * MIN, T = [now + ab, ...L.map(x => x.d)];
  // Bei der 241 ab der Haltestelle gilt eine Lücke als echt, wenn auch der Fahrplan dort keine Fahrt kennt
  const hole = !L.length || L.some((x, i) => T[i] < now + 3 * HOUR && x.d - T[i] > 65 * MIN && !(q === bus && ohne241(T[i], x.p)));
  q.holes = hole ? (fresh ? 0 : q.holes || 0) + 1 : 0;
  q.again = fresh || hole && q.holes <= 3; q.sure = !q.again;
  const old = fresh ? [] : (q.raw || []).filter(x => !K.has(same(x)) && x.d > now && x.p < end && (x.miss || 0) < 3);
  return [...L, ...old.map(x => ({...x, miss: (x.miss || 0) + 1}))].sort((a, b) => a.d - b.d);
}

// „Keine Verbindung“ erst melden, wenn die zweite Abfrage das bestätigt (oder gescheitert ist)
const open = Q => Q.some(q => q.data && !q.plan && !q.sure && !q.fails);
// Das gilt auch, wenn die erste gefundene Fahrt auffällig spät ist
const far = c => !c || left(c.A.d) > 90;
// Bis dahin steht schon da, was bekannt ist, mit diesem Zusatz
const VORL = ' Wird noch geprüft, vielleicht fährt vorher noch eine.';

// 241 läuft bei der MVG als REGIONAL_BUS, nicht als BUS.
const bus = source(45e3, 3 * MIN, async () =>
  fill(bus, deps(await getJson(`${MVG}departures?globalId=${START.id}&limit=${max(bus)}&transportTypes=REGIONAL_BUS`), x => x.line === '241')));
const train = source(45e3, 3 * MIN, async () =>
  fill(train, deps(await getJson(`${MVG}departures?globalId=${HAAR}&limit=${max(train)}&transportTypes=SBAHN`), x => x.line === 'S4' || x.line === 'S6')));

// Nur für die Rückfahrt: 241 ab Haar (S) und S-Bahn ab Karlsplatz, Pasing oder Baldham
const busHaar = source(45e3, 3 * MIN, async () => fill(busHaar, deps(await getJson(`${MVG}departures?globalId=${HAAR}&limit=${max(busHaar)}&transportTypes=REGIONAL_BUS`), () => true)));
const from = Object.fromEntries(Object.entries(DIRS).map(([k, z]) => [k, source(45e3, 3 * MIN, async () => fill(from[k], deps(await getJson(`${MVG}departures?globalId=${z.um?.gleis ?? z.ziel}&limit=${max(from[k])}&transportTypes=SBAHN`), () => true)))]));
// Eine Abfrage reicht werktags nur gut eine Stunde weit; für die Rückfahrt wird die Stunde danach seltener dazugeholt
const later = source(3 * MIN, 15 * MIN, async () => fill(later, deps(await getJson(`${MVG}departures?globalId=${HAAR}&limit=${max(later)}&offsetInMinutes=60&transportTypes=SBAHN`), x => x.line === 'S4' || x.line === 'S6'), HOUR));
const trainsBack = () => [...train.data || [], ...(later.data || []).filter(x => !(train.data || []).some(t => t.line === x.line && t.p === x.p && (t.to === x.to || (t.plan || x.plan) && EAST.test(t.to) === EAST.test(x.to))))];
// Nur für Ziele mit zweitem Umstieg: 54, U3 oder U6, auf der Hinfahrt ab dem Umstieg (0), auf der Rückfahrt ab dem Ziel (1)
const dreiQ = Object.fromEntries(Object.entries(DIRS).filter(([, z]) => z.um).flatMap(([k, z]) => [0, 1].map(back => {
  const u = z.um, passt = x => u.lines.includes(x.line) && !u.kurz.test(x.to), holen = async id => deps(await getJson(`${MVG}departures?globalId=${id}&limit=${max(q)}&transportTypes=${u.art}`), passt);
  const q = source(45e3, 3 * MIN, async () => {
    let L = await holen(back ? u.ab : u.hin);
    if (!L.length) L = (await holen(back ? z.ziel : u.id)).filter(x => u.zu.test(x.to) !== !!back);   // Bahnsteig verlegt?
    return fill(q, L);
  });
  return [k + back, q];
})));
const drei = () => um() && dreiQ[S.dir + (S.back ? 1 : 0)];
const active = () => [...S.back ? [bus, train, busHaar, from[S.dir]] : [bus, train], ...um() ? [drei()] : []];
const alleAbf = [bus, train, busHaar, later, ...Object.values(from), ...Object.values(dreiQ)];
const where = (d = S.dir) => `${S.back ? 'Von' : 'Nach'} ${DIRS[d].ort}`;

// Meldungen der MVG: nach bisheriger Beobachtung vor allem geplante Änderungen. Aktuelle Störungen stehen an den einzelnen Zügen (infos).
const news = source(3 * MIN, 30 * MIN, async () => list(await getJson(`${MVG}messages`)).filter(x => x && typeof x.title === 'string').map(x => ({
  title: plain(x.title), text: plain(x.description), plan: x.type === 'SCHEDULE_CHANGE',
  lines: [...new Set((Array.isArray(x.lines) ? x.lines : []).filter(l => l?.transportType === 'SBAHN' ? /^S[46]$/.test(l.label) : l?.transportType === 'REGIONAL_BUS' ? l.label === '241' : l?.transportType === 'BUS' ? l.label === '54' : l?.transportType === 'UBAHN' && /^U[36]$/.test(l.label)).map(l => l.label))],
  at: Array.isArray(x.stationGlobalIds) ? x.stationGlobalIds : [],
  when: (Array.isArray(x.incidentDurations) && x.incidentDurations.length ? x.incidentDurations : [{from: x.validFrom, to: x.validTo}]).map(d => ({from: d?.from ?? 0, to: d?.to ?? Infinity})),
  links: (Array.isArray(x.links) ? x.links : []).map(l => okLink(l?.url)).filter(Boolean),
})).filter(x => x.lines.length));
// Fremder Text: nur als reiner Text übernehmen (DOMParser führt nichts aus), Links nur zu bekannten amtlichen Seiten
const plain = h => (new DOMParser().parseFromString(String(h ?? '').replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ''), 'text/html').body.textContent || '')
  .replace(/[^\S\n]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim();
const okLink = u => { try { const l = new URL(u); return l.protocol === 'https:' && /(^|\.)(mvg\.de|mvv-muenchen\.de|s-bahn-muenchen\.de|bahn\.de|verkehrslage\.db\.info)$/.test(l.hostname) ? l.href : null; } catch { return null; } };

// Ziele wechseln. Nach Osten sind sie überschaubar, alles andere gilt als Richtung München.
const EAST = /^(Ebersberg|Grafing|Zorneding|Kirchseeon|Vaterstetten|Baldham|Eglharting|Aßling|Ostermünchen|Rosenheim)/;
// Züge, die schon vor dem Karlsplatz enden (z. B. bei Bauarbeiten auf der Stammstrecke)
const SHORT = /(Gronsdorf|Trudering|Berg am Laim|Leuchtenbergring|Ostbahnhof|München Ost|Rosenheimer Platz|Isartor|Marienplatz)/;
// Züge, die zwar den Karlsplatz erreichen, aber vor Pasing enden
const SHORT_P = /(Karlsplatz|Stachus|Hauptbahnhof|Hbf|Hackerbrücke|Donnersbergerbrücke|Hirschgarten|Laim)/;
// Endet der Zug mit diesem letzten Halt, bevor der gewählte Abschnitt geschafft ist?
const SHORT_U = {b: /(Gronsdorf|Trudering|Berg am Laim|Leuchtenbergring)/, u: /(Gronsdorf|Trudering|Berg am Laim|Leuchtenbergring|Ostbahnhof|München Ost|Rosenheimer Platz|Isartor)/};
const tooShort = ort => um() ? SHORT_U[S.dir].test(ort) : S.dir === 'v' ? (S.back ? /^Vaterstetten\b/ : /^(Haar|Vaterstetten)\b/).test(ort) : SHORT.test(ort) || S.dir === 'p' && SHORT_P.test(ort);
const toHaar = b => /^Haar\b/.test(b.to);   // auch „Haar (S) ü. IKEA“

// Routenauskunft: Fahrzeit des Busses (je Haltestelle, gespeichert) und Ankunft der S-Bahn (je Zug)
const legs = async (from, to, type, at) => {
  const u = `${MVG}routes?originStationGlobalId=${from}&destinationStationGlobalId=${to}&routingDateTime=${encodeURIComponent(new Date(at).toISOString())}&routingDateTimeIsArrival=false&transportTypes=${type}`;
  return list(await getJson(u)).flatMap(r => r.parts || [])
    .filter(p => p.from?.stationGlobalId === from && p.to?.stationGlobalId === to)
    .map(p => ({line: p.line?.label, p: Date.parse(p.from.plannedDeparture), min: Math.round((Date.parse(p.to.plannedDeparture) - Date.parse(p.from.plannedDeparture)) / MIN), off: p.isCancelled === true || !!p.line?.sev}))
    .filter(x => intIn(x.min, 1, 90));
};
const lookup = Object.fromEntries(['ride', 'rideHer', ...Object.keys(DIRS).flatMap(k => [k, 'her' + k])].map(k => [k, {next: 0, fails: 0, busy: false}]));
const zielRide = new Map();                  // „m|S6|geplante Abfahrt“ → Minuten bis zum Ziel der Richtung
const herRide = new Map();                   // Rückfahrt: gleicher Schlüssel → geplante Abfahrt dort und Ankunft in Haar (S)
const herMin = {};                            // zuletzt gefundene Fahrzeit bis Haar (S)
const rideKey = (dir, t) => [dir, t.line, t.p].join('|');
async function ask(l, pause, work) {
  if (l.busy || Date.now() < l.next) return;
  l.busy = true;
  try { await work(); l.fails = 0; l.next = Date.now() + pause; }
  catch (e) { console.warn('Routenauskunft:', e.message); l.fails++; l.next = Date.now() + Math.min(15 * MIN, MIN * 2 ** l.fails); }
  l.busy = false; render();
}
function askRoutes() {
  if (document.hidden || !navigator.onLine || ruhe) return;
  const id = S.back ? HAAR : START.id, to = S.back ? START.id : HAAR, known = S.ride[id];
  if (!known || Date.now() - known.at > 7 * 24 * HOUR) {
    const b = bus.data?.find(x => toHaar(x) !== S.back && !x.plan && !x.off && x.p > Date.now());
    if (b) ask(S.back ? lookup.rideHer : lookup.ride, 0, async () => {
      const hit = (await legs(id, to, 'REGIONAL_BUS', b.p - (S.back ? 20 : 1) * MIN)).find(x => x.line === '241');
      if (!hit) throw new Error('keine direkte 241 gefunden');
      S.ride[id] = {min: hit.min, at: Date.now()}; save();
    });
  }
  if (S.back) {
    const dir = S.dir, need = shown.find(t => !t.plan && !herRide.has(rideKey(dir, t)));
    if (need) ask(lookup['her' + dir], 5 * MIN, async () => {
      const L = await legs(halt(DIRS[dir]), HAAR, 'SBAHN', need.p - (DIRS[dir].her + 3) * MIN);
      for (const t of trainsBack()) {
        const x = EAST.test(t.to) === (dir !== 'v') && L.find(x => x.line === t.line && Math.abs(t.p - x.p - x.min * MIN) <= 2 * MIN);
        if (x) herMin[dir] = x.min;
        if (x) herRide.set(rideKey(dir, t), {p: x.p, a: x.p + x.min * MIN});
      }
    });
    return;
  }
  const dir = S.dir, need = shown.find(t => !t.plan && !zielRide.has(rideKey(dir, t)) && t.p > Date.now() - 5 * MIN);
  if (need) ask(lookup[dir], 5 * MIN, async () => {
    for (const x of await legs(HAAR, halt(DIRS[dir]), 'SBAHN', need.p - MIN)) zielRide.set(rideKey(dir, x), x.min);
  });
}
let shown = [];                              // Züge, deren Ankunft gerade angezeigt wird

// ---------- Umstieg ----------
const stale = q => q.fails > 0;
const dated = q => !q.plan && (stale(q) || q.old);         // old: nach einer Pause im Hintergrund, die neue Antwort steht noch aus
const src = (live, at, old) => old ? `Stand ${hm(at)}` : live ? '<span class="live">live</span>' : 'laut Fahrplan';
// Abweichung vom Fahrplan: +2 Min oder −1 Min, vorgelesen als „2 Minuten später“ oder „1 Minute früher“
const abw = (t, unit) => `<span aria-hidden="true">${t.late > 0 ? '+' : '−'}${Math.abs(t.late)}${unit}</span><span class="sr">${Math.abs(t.late)} Minute${Math.abs(t.late) > 1 ? 'n' : ''} ${t.late > 0 ? 'später' : 'früher'}</span>`;
const lateTxt = t => t.late ? ` <span class="late">${abw(t, '')}</span>` : '';
const lateMin = t => abw(t, '\u00a0Min');
const badge = l => `<span class="ln l${esc(l)}">${esc(l)}</span>`;
const gleis = t => t.g == null ? '' : t.gNew ? `<span class="late">Gleis ${esc(t.g)} (geändert)</span>` : `Gleis ${esc(t.g)}`;
// Züge der gewählten Richtung; alle östlichen Ziele liegen hinter Haar, in Haar endende Züge zählen nirgends.
const dirTrains = (L = train.data || []) => L.filter(t => EAST.test(t.to) === ((S.dir === 'v') !== S.back) && !/^Haar\b/.test(t.to));
const trainsHere = () => dirTrains().filter(t => !/^Haar\b/.test(t.end || ''));

// Zweiter Umstieg. D3: Abfahrten der 54, U3 oder U6 mit Fahrzeit r; nach der letzten von der MVG gemeldeten geht es laut Fahrplan weiter
let D3 = [];
function dreiListe() {
  const q = drei(), T = soll()?.drei;
  if (!q?.data) return [];
  const L = q.plan || !T ? q.data : [...q.data, ...sollDrei(q, q.data.at(-1)?.p ?? 0)], ab = S.back ? 'z' : 'u';
  return L.map(t => { const x = t.x ?? T?.find(x => x.line === t.line && !!x.hin !== S.back && x[ab] === t.p); return {...t, r: (x ? Math.round(Math.abs(x.u - x.z) / MIN) : um().min) * MIN, rca: !x}; });
}
const wechsel = () => Math.max(S.change, um().wechsel) * MIN;
const dreiGeht = t => !t.off && !t.sev && !(t.end && um().kurz.test(t.end));
const mitNach = t => `${t.late ? `<span class="late">${lateMin(t)}</span> ` : ''}nach ${esc((t.end || t.to).split(',')[0])}`;
// Hinfahrt: womit man nach der Ankunft am Umstieg zuerst am Ziel ist. soll: wenn alles nach Plan führe
function weiterAb(a, soll) {
  const d = t => soll ? t.p : t.d;
  return D3.filter(t => (soll || dreiGeht(t)) && d(t) >= a + wechsel() && d(t) - a <= HOUR).reduce((m, t) => !m || d(t) + t.r < d(m) + m.r ? t : m, null);
}
function weiter(c, sPlan) {
  const u = um(), z = DIRS[S.dir];
  if (!u || tooShort(c.s.end || c.s.to)) return c;
  const m = zielRide.get(rideKey(S.dir, c.s)) ?? sollZiel(c.s), fahrt = (m ?? z.min) * MIN, a = c.s.d + fahrt, t = weiterAb(a);
  if (!t) return {fehlt: true};
  const an = t.d + t.r, w = weiterAb(c.s.p + fahrt, true), ideal = weiterAb(a, true), vorher = c.lost > 0 && sPlan && weiterAb(sPlan.p + fahrt, true);
  const why = !w || w === t || w.p >= t.p ? '' : `Die ${w.line} um ${hm(w.off ? w.p : w.d)} ${w.off || w.sev ? 'fällt aus' : w.end && u.kurz.test(w.end) ? `fährt nur bis ${w.end}` : w.d >= a + wechsel() ? 'kommt später als die nächste' : 'ist nicht mehr erreichbar'}.`;
  return {...c, why: [c.why, why].filter(Boolean).join(' '), live: c.live && t.live, lost: vorher ? an - vorher.p - vorher.r : c.lost, lostD: ideal ? an - ideal.p - ideal.r : 0,
    um: {a, ca: m == null ? 'ca. ' : '', x: minute(t.d) - minute(a)}, C: {...t, name: gleis(t) || 'Abfahrt', small: mitNach(t)},
    z: {t: an, ca: m == null || t.rca ? 'ca. ' : '', name: z.name, kurz: z.kurz}};
}
let dreiFehlt = false;                         // S-Bahn erreicht, aber danach fährt nichts weiter
function connect(b, ride) {
  const L = trainsHere().filter(t => !t.sev), a = b.d + ride * MIN, need = S.change * MIN;
  const cut = t => tooShort(t.end || t.to);
  // Züge, die vor dem Ziel enden, nur wenn kein anderer gemeldet ist (z. B. Stammstrecke gesperrt)
  const ok = L.filter(t => !t.off && t.d >= a + need && t.d - a <= 2 * HOUR), s = ok.find(t => !cut(t)) ?? ok[0];
  if (!s) return null;
  // Zug, der laut Fahrplan erreicht würde
  const plan = dirTrains().filter(t => !t.sev).sort((x, y) => x.p - y.p).find(t => t.p >= b.p + ride * MIN + need);
  let why = '';
  if (plan && plan !== s && plan.p < s.p) {
    if (plan.off) why = `Die ${plan.line} um ${hm(plan.p)} fällt aus.`;
    else if (cut(plan)) why = `Die ${plan.line} um ${hm(plan.p)} fährt nur bis ${plan.end || plan.to}.`;
    else if (plan.d < a + need) why = `Die ${plan.line} um ${hm(plan.d)} ist nicht mehr erreichbar.`;
  }
  // Verlust durch die S-Bahn (nicht durch einen verspäteten Bus): so viel später als laut Fahrplan geht es weiter
  const lost = cut(s) ? Infinity : plan && (plan.off || cut(plan) || plan.late >= LOST) ? s.d - plan.p : 0;
  const c = weiter({b, s, a, lost, x: minute(s.d) - minute(a), leave: b.d - vorlauf() * MIN, why, live: b.live && s.live,
    A: {...b, name: START.name, small: b.late ? `<span class="late">${lateMin(b)}</span>` : `${ride} Min Fahrt`},
    B: {...s, name: gleis(s) || 'Abfahrt', small: `${s.late ? `<span class="late">${lateMin(s)}</span> ` : ''}nach ${esc(s.end || s.to)}`}}, plan);
  if (c.fehlt) dreiFehlt = true;
  return c.fehlt ? null : c;
}
// Was kostet das Problem der 241? Vergleich mit derselben Fahrt, wenn sie pünktlich käme. Ein dünner Fahrplan ist kein Problem.
function busLoss(B, plan, end, da) {
  const x = B.filter(b => b.off || b.late > 0).map(b => plan({...b, off: false, d: b.p, late: 0, ...(b.end && {end: {...b.end, d: b.end.p}})})).find(c => c?.s);
  return x ? (da ?? Infinity) - end(x) : 0;
}
// Beide Richtungen werden gleich angezeigt: A = erste Fahrt, B = zweite Fahrt, Ankunft in Haar (S) um a, Umstieg x Minuten

// ---------- Rückfahrt ----------
// 241 ab Haar (S), die auch an der Haltestelle hält. Die Liste von dort reicht weiter als die von Haar (S);
// Zeiten ab Haar (S) kommen aus der eigenen Liste oder, wenn die nicht so weit reicht, aus der Fahrzeit.
function busesBack() {
  const ride = rideMin(HAAR), H = busHaar.plan ? [] : busHaar.data || [], until = Math.max(0, ...H.map(h => h.p));
  return (bus.data || []).filter(x => !toHaar(x) && !x.sev).flatMap(x => {
    const h = H.find(h => h.line === '241' && !toHaar(h) && (x.plan ? ride && Math.abs(x.p - ride * MIN - h.p) <= MIN : h.trip != null && h.trip === x.trip) && x.p > h.p && x.p - h.p <= 20 * MIN);
    if (h) return [{...h, off: h.off || x.off, end: x.plan ? {...x, d: x.p + h.d - h.p} : x}];
    if (!ride || x.p - ride * MIN < until) return [];
    return [{...x, p: x.p - ride * MIN, d: x.d - ride * MIN, end: x}];
  });
}
// Abfahrt eines Zuges am Karlsplatz, in Pasing oder in Baldham; null, wenn er dort nicht (mehr) abfährt
function origin(t) {
  const L = from[S.dir].data || [], her = DIRS[S.dir].her * MIN, plan = herVon(t);
  if (t.plan && !plan) return null;             // beginnt laut Fahrplan erst danach
  const o = L.find(o => o.line === t.line && (o.plan || t.plan ? plan && Math.abs(o.p - plan.p) <= MIN : o.trip != null && o.trip === t.trip) && t.p > o.p && t.p - o.p <= HOUR);
  if (o) return o.end && tooShort(o.end) ? {...o, off: true, cut: o.end} : o.sev ? {...o, off: true} : o;
  const p = plan?.p ?? t.p - her;
  if (L.length && !L[0].plan && p < L.at(-1).p - 2 * MIN && !(um() && plan)) return null;
  return {...t, p, d: p, late: 0, live: false, off: t.off, g: null, ca: plan ? '' : 'ca. '};
}
const zuFuss = ({o, f}) => minute((f ?? o).d) - vorlauf() >= minute(Date.now());   // erste Fahrt, die man zu Fuß noch erreicht
// Rückfahrt mit zweitem Umstieg: die späteste 54, U3 oder U6, die diese S-Bahn erreicht. soll: wenn alles nach Plan führe
function zubringer(x, soll) {
  if (!um()) return x;
  const S0 = soll ? x.o.p : x.o.off ? x.o.p : x.o.d, d = t => soll ? t.p : t.d;
  const f = D3.filter(t => (soll || dreiGeht(t)) && d(t) + t.r + wechsel() <= S0 && S0 - d(t) - t.r <= HOUR).reduce((m, t) => !m || d(t) > d(m) ? t : m, null);
  return f && {...x, f: soll ? {...f, d: f.p} : f};
}
// Zu jeder 241 die späteste S-Bahn, die sie erreicht
function connectBack(b, trains) {
  // Reichen die Zugdaten nicht bis zu dieser 241, ist die späteste S-Bahn nicht bekannt
  if (!trains.some(x => x.aPlan + S.change * MIN > b.p)) return {why: ''};
  const need = S.change * MIN, L = trains.filter(zuFuss);
  const ok = L.filter(({t, o, a}) => !t.off && !o.off && a + need <= b.d && b.d - a <= HOUR);
  const pick = (X, k) => X.reduce((m, x) => !m || k(x) > k(m) ? x : m, null);
  const best = pick(ok, x => x.o.d), plan = pick(L.filter(x => x.aPlan + need <= b.p && b.p - x.aPlan <= HOUR), x => x.o.p);
  const why = plan && plan !== best && (!best || plan.o.p > best.o.p) ? `Die ${plan.t.line} um ${hm(plan.o.p)} ${plan.o.cut && !plan.t.off ? `fährt nur bis ${plan.o.cut}` : plan.t.off || plan.o.off ? 'fällt aus' : `erreicht die 241 um ${hm(b.p)} nicht`}.` : '';
  if (!best) return {why, bad: !!plan && (plan.t.off || plan.o.off || plan.t.late > 0)};
  const {t, o, a, f} = best, z = DIRS[S.dir];
  if (f) {
    const an = f.d + f.r, w = zubringer({o: {...o, d: o.p}}, true)?.f, war = w && w.p > f.p && minute(w.p) - vorlauf() >= minute(Date.now());
    const warum = war ? `Die ${w.line} um ${hm(w.p)} ${w.off || w.sev ? 'fällt aus' : w.end && um().kurz.test(w.end) ? `fährt nur bis ${w.end}` : `erreicht die ${t.line} um ${hm(o.d)} nicht`}.` : '';
    return {b, s: t, a, x: minute(b.d) - minute(a), leave: f.d - vorlauf() * MIN, why: [why, warum].filter(Boolean).join(' '), live: b.live && t.live && o.live && f.live,
      um: {a: an, ca: f.rca ? 'ca. ' : '', x: minute(o.d) - minute(an)}, A: {...f, name: z.name, small: [f.g == null ? '' : gleis(f) + ',', mitNach(f)].filter(Boolean).join(' ')},
      S: {...o, line: t.line, info: o.info || t.info, name: gleis(o) || 'Abfahrt', small: `${o.late ? `<span class="late">${lateMin(o)}</span> ` : ''}nach ${esc(t.to)}`},
      B: {...b, g: null, name: 'Abfahrt', small: `${b.late ? `<span class="late">${lateMin(b)}</span> ` : ''}nach ${esc(b.to.split(',')[0])}`},
      end: {t: b.end.d, ca: '', name: START.name, kurz: START.name}};
  }
  return {b, s: t, a, x: minute(b.d) - minute(a), leave: o.d - vorlauf() * MIN, why, live: b.live && t.live && o.live,
    A: {...o, line: t.line, info: o.info || t.info, name: z.name, small: [o.late ? `<span class="late">${lateMin(o)}</span>` : '', gleis(o)].filter(Boolean).join(', ')},
    B: {...b, g: null, name: 'Abfahrt', small: `${b.late ? `<span class="late">${lateMin(b)}</span> ` : ''}nach ${esc(b.to.split(',')[0])}`},
    end: {t: b.end.d, ca: '', name: START.name, kurz: START.name}};
}
function renderBack() {
  const now = Date.now(), z = DIRS[S.dir], wait = q => !q.data && !q.fails;
  if (um() && !drei().data && drei().fails) { headline('Keine Daten', ohneDrei()); return null; }
  if (um() && !drei().data || !bus.data || !train.data || wait(busHaar) || wait(later) || wait(from[S.dir])) { headline([bus, train].some(q => q.fails && !q.data) ? 'Keine Daten' : 'Lädt …', ''); return null; }
  const alle = dirTrains(trainsBack()).filter(t => !t.sev).map(t => {
    const o = origin(t), plan = herVon(t)?.a ?? (o && herMin[S.dir] ? Math.min(t.p, o.p + herMin[S.dir] * MIN) : t.p);
    return {t, o, aPlan: plan, a: plan + (t.d - t.p)};
  }).filter(x => x.o), trains = um() ? alle.map(x => zubringer(x)).filter(Boolean) : alle;
  const B = busesBack().filter(b => minute(b.off ? b.p : b.d) >= minute(now)), next = B.find(b => !b.off);
  const C = B.map(b => ({b, c: b.off ? null : connectBack(b, trains)}));
  // Fährt dieselbe S-Bahn schon zu einer früheren 241, ist die spätere uninteressant
  C.forEach((x, n) => { if (x.c?.s && C.slice(0, n).some(y => y.c?.s === x.c.s)) x.c = {why: ''}; });
  const i = C.findIndex(x => x.c?.s), first = C[i]?.c;
  const soon = trains.find(x => !x.t.off && !x.o.off && zuFuss(x));
  const day = t => `${F.day.format(t) === F.day.format(now) ? '' : F.wd.format(t) + ' '}um ${hm(t)}`;
  const list = n => { const L = C.slice(n).filter(x => x.b.off || x.c.s).slice(0, 4); shown.push(...L.filter(x => x.c).map(x => x.c.s)); return L; };
  const vorl = far(first) && open([...active(), later]), zug = soon?.f ? ` Nächste Verbindung zu Haar (S): ${soon.f.line} um ${hm(soon.f.d)} ab ${z.name}.` : soon ? ` Nächste S-Bahn zu Haar (S): ${soon.t.line} um ${soon.o.ca || ''}${hm(soon.o.d)} ab ${z.name}.` : '';
  if (vorl && (!first || left(first.A.d) > 180)) {
    if (next) { shown = soon ? [soon.t] : []; headline(`Nächste 241 ${day(next.d)}`, `Ab Haar (S).${left(next.d) > 90 ? VORL : ' Die S-Bahn davor wird noch geprüft.'}${zug}`); }
    else headline('Lädt …', 'Verbindungen werden noch einmal geprüft.');
    return null;
  }
  const bad = C.slice(0, i < 0 ? C.length : i).find(x => x.c?.bad);
  if (bad && !vorl) verlust = first ? first.b.end.d - bad.b.end.p : Infinity;
  if (!vorl) busVerlust = busLoss(C.slice(0, i < 0 ? C.length : i + 1).map(x => x.b), b => connectBack(b, trains), c => c.b.end.p, first && first.b.end.d);
  if (um() && !vorl) {                          // Was kostet ein Problem der 54, U3 oder U6?
    const T = alle.map(x => zubringer(x, true)).filter(Boolean), x = B.find(b => !b.off && connectBack(b, T).s);
    dreiVerlust = x ? (first ? first.b.end.d : Infinity) - x.end.d : 0;
  }
  if (!first || !ruhe && left(first.A.d) > 180) {       // z. B. nach der letzten 241 des Tages
    shown = soon ? [soon.t] : [];
    headline('Keine 241 erreichbar', (next ? `Die nächste 241 ab Haar (S) fährt ${day(next.d)}.` : B.length ? 'Alle gemeldeten Fahrten ab Haar (S) fallen aus.' : 'Zurzeit sind ab Haar (S) keine Fahrten gemeldet.') + zug);
    return {first: null, rest: list(0)};
  }
  // Eine ausgefallene 241, deren S-Bahn man zu Fuß ohnehin nicht mehr erreicht, wird nicht erwähnt
  const A = first.A, m = left(A.d), skip = C.slice(0, i).filter(x => !x.b.off || walk() == null || connectBack({...x.b, off: false, d: x.b.p}, trains).s);
  headline(m <= 0 ? `${A.line} fährt jetzt` : `${A.line} in ${span(m)}`,
    skip.map(x => x.b.off ? `241 um ${hm(x.b.p)} fällt aus. ` : x.c.why && x.c.why + ' ').join('') + (first.why || '') + (vorl ? VORL : ''));
  shown = [first.s];
  return {first, rest: list(i + 1)};
}
const standAt = () => Math.min(...active().filter(q => !q.plan).map(q => q.at).filter(Boolean));
const arrival = c => {
  if (c.end || c.z) return c.end || c.z;
  const s = c.s;
  if (tooShort(s.end || s.to)) return null;
  const m = zielRide.get(rideKey(S.dir, s)) ?? sollZiel(s);
  return {t: s.d + (m ?? DIRS[S.dir].min) * MIN, ca: m == null ? 'ca. ' : '', name: DIRS[S.dir].name, kurz: DIRS[S.dir].kurz};
};
// Fahrten einer Verbindung, dazu wann (a) und wo man danach umsteigt
const stufen = c => { const h = {a: c.a, ort: 'Haar (S)', x: c.x}, u = c.um && {...c.um, ort: um().name};
  return c.C ? [{t: c.A, ...h}, {t: c.B, ...u}, {t: c.C}] : c.S ? [{t: c.A, ...u}, {t: c.S, ...h}, {t: c.B}] : [{t: c.A, ...h}, {t: c.B}]; };
const connSrc = c => src(c.live, standAt(), !stufen(c).every(x => x.t.plan) && active().some(dated));
const change = ({x}) => x < KNAPP ? `<span class="late">Knapper Umstieg, ${x} Min</span>` : `${x} Min Umstieg`;

const grund = t => t.info ? `<em class="why">${esc(t.info)}</em>` : '';

const trenn = s => esc(s).replace('kircherstraße', 'kircher&shy;straße');   // Trennstelle für schmale Spalten
// mehr: aufgeklappte Verbindung, je Fahrt mit Planzeit, Fahrzeit und Datenquelle
function trackHtml(c, mehr) {
  const z = arrival(c), w = walk(), {A} = c, F = stufen(c);
  const at = standAt(), old = active().some(dated);
  const leg = (t, to, ca) => mehr ? `<em class="leg">${[t.late && `geplant ${hm(t.p)}`, to && `${ca || ''}${minute(to) - minute(t.d)} Min Fahrt`, src(t.live, at, old && !t.plan)].filter(Boolean).join(', ')}</em>` : '';
  const small = mehr && !S.back ? (A.late ? `<span class="late">${lateMin(A)}</span>` : '') : A.small, end = mehr ? '' : `<small>${connSrc(c)}</small>`;
  return (w == null ? '' : `<li class="gap weg"><b>${c.A.ca ? '<small>ca.</small>' : ''}${hm(c.leave)}</b><span class="los">${goText(c.A.d)}</span><small>${w} Min zu Fuß</small></li>`) +
    F.map(({t, a, ca, ort, x}, i) => `<li class="l${esc(t.line)}"><b>${t.ca ? '<small>ca.</small>' : ''}${hm(t.d)}</b><span>${i ? t.name : trenn(t.name)}</span><small>${badge(t.line)} ${i ? t.small : small}</small>${i < F.length - 1 ? leg(t, a, t.ca || ca) : leg(t, z?.t, z?.ca)}${grund(t)}</li>` +
      (ort ? `<li class="gap"><b>${ca ? '<small>ca.</small>' : ''}${hm(a)}</b><span>${ort}</span><small>${change({x})}</small></li>` : '')).join('') +
    (z ? `<li><b>${z.ca ? '<small>ca.</small>' : ''}${hm(z.t)}</b><span>${trenn(z.name)}</span>${end}</li>`
       : `<li><b>–</b><span>Endet in ${esc(c.s.end || c.s.to)}</span>${end}</li>`);
}
// Weitere Verbindungen: Antippen zeigt die ganze Strecke, immer nur eine ist offen
let openRow = '';
function connRow(b, c) {
  const k = [S.dir, S.back, b.p].join(), on = k === openRow, tap = `<button class="row" data-k="${esc(k)}" aria-expanded="${on}">`;
  if (b.off) return `<li class="off">${tap}<span class="t">${hm(b.p)}${dayNote(b.p)}</span><span class="m">${badge('241')}<span class="note">${S.back ? 'Ab Haar (S), fällt aus' : 'Fällt aus'}</span></span><span class="r"><span class="an"></span></span></button>` +
    (on ? `<div class="mehr"><p><b>Die 241 um ${hm(b.p)} ab ${S.back ? 'Haar (S)' : START.name} nach ${esc(b.to.split(',')[0])} fällt aus.</b></p><p>${b.info ? `Grund: ${esc(b.info)}` : 'Einen Grund meldet die MVG nicht.'}</p></div>` : '') + '</li>';
  const z = arrival(c), {A, B} = c;
  return `<li>${tap}<span class="t">${A.ca ? '<i>ca.</i> ' : ''}${hm(A.d)}${lateTxt(A)}${dayNote(A.d)}${walk() == null ? `<small>${inMin(A.d)}</small>` : `<small>los ${hm(c.leave)}</small>`}</span>` +
    `<span class="m">${stufen(c).map(x => badge(x.t.line)).join('<span class="to" aria-hidden="true">→</span>')}${c.um ? `<small>${stufen(c).slice(0, -1).map(x => x.x < KNAPP ? `<span class="late">${x.x}</span>` : x.x).join(' und ')} Min Umstieg</small>` : `<span>${hm(B.d)}${lateTxt(B)}</span><small>${B.g == null ? '' : gleis(B) + ', '}${change(c)}</small>`}${c.s.info ? `<small>${esc(c.s.info)}</small>` : ''}${c.why ? `<small>${esc(c.why)}</small>` : ''}</span>` +
    `<span class="r"><span class="an">${z ? z.ca + hm(z.t) : ''}</span><small>${connSrc(c)}</small></span></button>` +
    (on ? `<ol class="track mehr" role="list" aria-label="Verbindung um ${hm(A.d)} Uhr">${trackHtml(c, true)}</ol>` : '') + '</li>';
}

// ---------- Störungen ----------
const LATE = 5;                              // ab 5 Min Verspätung gilt ein einzelner Zug als Störung
const AHEAD = 90 * MIN;
// Züge der gewählten Richtung nach Grund zusammenfassen
function trainTrouble() {
  const now = Date.now(), G = new Map();
  for (const t of [...dirTrains(), ...um() ? drei().data || [] : []]) {
    if (t.sev || t.p > now + AHEAD || (t.off ? t.p : t.d) < now - MIN) continue;
    const short = !!t.end && (/^S/.test(t.line) ? tooShort(t.end) : um().kurz.test(t.end)), art = t.line === '54' ? 'Bus' : 'Zug';
    if (!t.info && !t.off && !short) continue;
    const k = t.info || (t.off ? art + ' fällt aus' : art + ' endet vorzeitig');
    if (!G.has(k)) G.set(k, []);
    G.get(k).push({...t, short});
  }
  return [...G].filter(([, T]) => T.length > 1 || T.some(t => t.off || t.short || t.late >= LATE)).map(([title, T]) => ({title, trains: T, lines: [...new Set(T.map(t => t.line))].sort()}));
}
const PLAN_MAX = 14 * 24 * HOUR;             // Geplantes, das länger dauert, wird nicht gezeigt
function notices() {
  const now = Date.now(), today = F.day.format(now), dann = ruhe && F.day.format(ruhe.next), halte = DIRS[S.dir].halte, meine = ['241', 'S4', 'S6', ...um()?.lines ?? []];
  const M = (news.data || []).map(x => ({...x, lines: x.lines.filter(l => meine.includes(l))})).filter(x => x.lines.length).flatMap(x => {
    const d = x.when.find(w => w.to > now && (w.from <= now || [today, dann].includes(F.day.format(w.from))));   // nachts auch, was für die erste Fahrt gilt
    if (x.plan && d && !(d.to - d.from <= PLAN_MAX)) return [];     // monatelange Baustellen kennt man
    if (!d || x.plan && x.at.length && !x.lines.includes('241') && !x.at.some(id => halte.includes(id))) return [];
    const bis = !Number.isFinite(d.to) ? '' : F.day.format(d.to) === today ? `bis ${hm(d.to)} Uhr` : `bis ${F.date.format(d.to)}`;
    return [{...x, time: [d.from > now ? `ab ${hm(d.from)} Uhr` : '', bis].filter(Boolean).join(' ')}];
  }).filter((x, i, a) => a.findIndex(y => y.title === x.title) === i);
  return [...M.filter(x => !x.plan), ...trainTrouble(), ...M.filter(x => x.plan)];
}
const effect = T => {
  const bus = T.every(t => t.line === '54'), off = T.filter(t => t.off).length, end = T.filter(t => !t.off && t.short).length, late = Math.max(...T.map(t => t.off ? 0 : t.late));
  return [off && `${off} ${off > 1 ? (bus ? 'Busse' : 'Züge') + ' fallen' : (bus ? 'Bus' : 'Zug') + ' fällt'} aus`, end && `${end} ${end > 1 ? (bus ? 'Busse' : 'Züge') + ' enden' : (bus ? 'Bus' : 'Zug') + ' endet'} vorzeitig`, late > 0 && `bis +${late} Min`].filter(Boolean).join(', ');
};
let N = [], incHtml = '', incSaid = '';
function renderNotices() {
  N = notices();
  const x = N[0], b = $('inc'), more = N.length - 1;
  const sub = x && [x.trains ? effect(x.trains) : x.time, more > 0 && `+${more} weitere`].filter(Boolean).join(', ');
  const html = x ? `<span><b>${x.plan ? 'Geplant' : 'Störung'}</b> ${x.lines.map(l => `<span class="nr l${esc(l)}">${esc(l)}</span>`).join(' ')} <span>${esc(x.title)}</span></span>${sub ? `<small>${esc(sub)}</small>` : ''}` : '';
  if (html !== incHtml) { incHtml = html; b.innerHTML = html; }
  b.hidden = !x; b.classList.toggle('plan', !!x?.plan);
  const at = $(x?.plan ? 'incPlan' : 'incTop'); if (b.parentNode !== at) at.append(b);   // Geplantes steht unter der Strecke
  const say = N.filter(n => !n.plan).map(n => `Störung ${n.lines.join(', ')}: ${n.title}`).join('. ');
  if (say !== incSaid) { incSaid = say; $('incS').textContent = say; }
}
$('inc').onclick = () => {
  $('dlgT').textContent = 'Meldungen'; $('dlgS').textContent = `${where()}, Stand ${hm(Math.min(...[news.at, train.at].filter(Boolean)))} Uhr`;
  $('dlgB').innerHTML = N.map(n => `<article><h3>${n.lines.map(badge).join(' ')} ${esc(n.title)}</h3>` +
    (n.trains ? `<ul>${n.trains.map(t => `<li>${esc(t.line)} um ${hm(t.p)} nach ${esc(t.to)}: ${t.off ? 'fällt aus' : [t.end && `fährt nur bis ${esc(t.end)}`, t.late > 0 && `+${t.late} Min`].filter(Boolean).join(', ') || 'pünktlich gemeldet'}</li>`).join('')}</ul>`
      : `<p>${n.plan ? 'Geplante Änderung' : 'Störung'}${n.time ? ', ' + n.time : ''}</p><div class="txt">${esc(n.text)}</div>${n.links.map(l => `<p><a href="${esc(l)}" target="_blank" rel="noopener noreferrer">Mehr dazu bei ${esc(new URL(l).hostname)}</a></p>`).join('')}`) + '</article>').join('');
  $('dlg').showModal(); $('dlg').scrollTop = 0;
};

// ---------- Andere Wege, wenn die S-Bahn oder die 241 Probleme macht ----------
// Routenauskunft der MVG, je nach Problem ohne S-Bahn oder ohne 241; bei beiden ohne S-Bahn, aber mit einer 241, die fährt. Abgefragt wird nur, wenn der Block sichtbar ist:
// - die 241 fällt aus oder ist verspätet und man kommt dadurch mindestens LOST Minuten später an,
// - die S-Bahn der nächsten Verbindung fällt aus, endet vorzeitig oder ist verspätet und man verliert dadurch mindestens LOST Minuten,
// - es ist gar keine S-Bahn erreichbar,
// - die MVG meldet eine aktuelle Störung der S4 oder S6 auf dem gewählten Abschnitt,
// - oder jemand tippt bei einer kleineren Störung auf „Wege ohne S-Bahn zeigen“.
const ALT_ALLE = 4 * MIN;
const LOHNT = 5;                             // so viele Minuten früher muss man da sein, damit ein anderer Weg empfohlen wird
const arr = x => Array.isArray(x) ? x : [];
const ALT = new Map();                       // je Richtung: {at, tried, next, fails, busy, data}
let altArt = 's';                             // was gemieden wird: s = S-Bahn, b = 241, d = 54 oder U3 und U6, x = mehreres
// Überschrift, Wege, kein Weg, Verbindung heute, Ankunft auf diesen Wegen
const ALTTXT = {
  s: ['Ohne S-Bahn', 'Wege ohne S-Bahn', 'Keinen Weg ohne S-Bahn', 'der S-Bahn', 'ohne S-Bahn'],
  b: ['Ohne 241', 'Wege ohne 241', 'Keinen Weg ohne 241', 'der 241', 'ohne 241'],
  // Problem mit der 54, U3 oder U6: ohne diese Linien
  get d() { const l = um().lines.join(' und '); return ['Ohne ' + l, 'Wege ohne ' + l, 'Keinen Weg ohne ' + l, l === '54' ? 'der 54' : l, 'ohne ' + l]; },
  x: ['Andere Wege', 'Andere Wege', 'Keinen anderen Weg', '241 und S-Bahn', 'auf anderen Wegen'],
};
const ortKey = () => [S.dir, S.back].join();
const altKey = () => [ortKey(), altArt === 'd' ? 'd' : altArt === 'b'].join();
let altOn = false, altHand = '';             // altHand: Richtung, für die von Hand geöffnet wurde
const KFZ = {TRAM: 'Tram', BUS: 'Bus', REGIONAL_BUS: 'Bus', UBAHN: 'U-Bahn', BAHN: 'Zug', SBAHN: 'S-Bahn'};
const farbig = l => /^(241|S4|S6)$/.test(l) || !!um()?.lines.includes(l);
const badgeAlt = r => farbig(r.line) ? badge(r.line) : `<span class="ln lx">${esc(r.type === 'TRAM' ? 'Tram ' + r.line : r.line)}</span>`;

// Eine Antwort in Fahrten und Fußwege umrechnen; null, wenn etwas fehlt oder nicht (mehr) passt
function route(r) {
  const legs = [];
  let t = null, tp = null;                   // Ankunft am Umstieg: erwartet und laut Fahrplan
  for (const p of arr(r?.parts)) {
    const P = Date.parse(p?.from?.plannedDeparture), Q = Date.parse(p?.to?.plannedDeparture), type = p?.line?.transportType;
    if (!(Q >= P) || type === 'SBAHN' && !/[bd]/.test(altArt) || altArt === 'd' && um().lines.includes(p.line.label) || type === 'REGIONAL_BUS' && p.line.label === '241' && altArt === 'b' || p.isCancelled || p.line.sev && /BAHN$/.test(type)) return null;
    const from = String(p.from.name ?? ''), to = String(p.to.name ?? '');
    if (type === 'PEDESTRIAN') { legs.push({foot: Q - P, from, to}); if (t != null) { t += Q - P; tp += Q - P; } continue; }
    if (!KFZ[type]) return null;
    const infos = arr(p.infos).filter(i => typeof i?.message === 'string');
    if (infos.some(i => i.type === 'EARLY_TERMINATION')) return null;
    const late = Number.isFinite(p.from.departureDelayInMinutes) ? p.from.departureDelayInMinutes : 0, lateTo = Number.isFinite(p.to.arrivalDelayInMinutes) ? p.to.arrivalDelayInMinutes : late;
    let x = {line: String(p.line.label ?? ''), type, dest: String(p.line.destination ?? ''), from, to, p: P, d: P + late * MIN, late, a: Math.max(Q + lateTo * MIN, P + late * MIN), live: p.realTime === true,
      g: p.from.platform ?? null, gNew: p.from.platformChanged === true, info: infos.find(i => i.type === 'INCIDENT')?.message.trim() || ''};
    // Für die 241 ab der festen Starthaltestelle gibt es genauere Daten
    const own = x.line === '241' && p.from.stationGlobalId === START.id && bus.data?.find(b => b.p === P && !toHaar(b));
    if (own) { if (own.off) return null; x = {...x, d: own.d, late: own.late, live: own.live, a: Math.max(x.a, Q + own.late * MIN)}; }
    // Ebenso für die S-Bahn in Haar (S)
    const zug = type === 'SBAHN' && [p.from, p.to].some(o => o.stationGlobalId === HAAR) && dirTrains().find(z => z.line === x.line && z.p === (p.from.stationGlobalId === HAAR ? P : Q));
    if (zug) {
      if (zug.off || zug.sev || tooShort(zug.end || zug.to)) return null;
      if (p.from.stationGlobalId === HAAR) x = {...x, d: zug.d, late: zug.late, live: zug.live, g: zug.g, gNew: zug.gNew, a: Math.max(zug.d, Q + zug.late * MIN)};
    }
    // Beim Umstieg in Haar (S) gilt die eingestellte Zeit
    if (t != null && /[bd]/.test(altArt) && p.from.stationGlobalId === HAAR && x.d - t < S.change * MIN) return null;
    // Umstieg geht durch Verspätung verloren
    if (t != null && minute(x.d) < minute(t) && x.d - t < Math.min(0, P - tp)) return null;
    x.wait = t == null ? 0 : Math.max(0, minute(x.d) - minute(t));
    legs.push(x); t = x.a; tp = Q;
  }
  const rides = legs.filter(l => l.line);
  if (!rides.length) return null;
  const n = legs.indexOf(rides[0]);
  return {legs, rides, dep: rides[0].d - legs.slice(0, n).reduce((s, l) => s + l.foot, 0), arr: t, live: rides.every(x => x.live)};
}
function routesNow() {
  const res = w => minute(w.dep) - vorlauf() >= minute(Date.now());
  const R = arr(ALT.get(altKey())?.data).map(route).filter(w => w && res(w)).sort((x, y) => x.arr - y.arr || y.dep - x.dep || x.rides.length - y.rides.length);
  // Wer später losfährt und nicht später ankommt, gewinnt
  return R.filter((w, i) => !R.some((v, j) => v !== w && v.dep >= w.dep && v.arr <= w.arr && (v.dep > w.dep || v.arr < w.arr || v.rides.length < w.rides.length || v.rides.length === w.rides.length && j < i)));
}
async function askAlt(force) {
  if (document.hidden || !navigator.onLine) return;
  const k = altKey(), now = Date.now(), q = ALT.get(k) ?? {fails: 0, next: 0, tried: 0};
  ALT.set(k, q);
  if (q.busy || now - q.tried < MIN || now < q.next && !force) return;
  q.busy = true; q.tried = now;
  const z = DIRS[S.dir].ziel, at = now + vorlauf() * MIN;
  try {
    const d = await getJson(`${MVG}routes?originStationGlobalId=${S.back ? z : START.id}&destinationStationGlobalId=${S.back ? START.id : z}&routingDateTime=${encodeURIComponent(new Date(at).toISOString())}&routingDateTimeIsArrival=false&transportTypes=${/[bd]/.test(altArt) ? 'SBAHN,' : ''}${altArt === 'd' && um().art === 'UBAHN' ? '' : 'UBAHN,'}TRAM,BUS,REGIONAL_BUS,BAHN`);
    if (!Array.isArray(d)) throw new Error('unerwartete Antwort');
    q.data = d; q.at = Date.now(); q.fails = 0; q.old = false; q.next = q.at + ALT_ALLE;
  } catch (e) { console.warn('Andere Wege:', e.message); q.fails++; q.next = Date.now() + Math.min(15 * MIN, MIN * 2 ** q.fails); }
  q.busy = false; render();
}
const wohin = x => esc(x.line === '241' ? x.dest.split(',')[0] : x.dest);
const wege = n => n ? `${n} Umstieg${n > 1 ? 'e' : ''}` : 'Ohne Umstieg';
function altTrack(r) {
  const w = walk(), at = ALT.get(altKey()), old = dated(at), L = r.legs;
  let h = w == null ? '' : `<li class="gap weg"><b>${hm(r.dep - vorlauf() * MIN)}</b><span class="los">${goText(r.dep)}</span><small>${w} Min zu Fuß</small></li>`;
  let t = r.dep, ort = '';                   // ort: Name des Halts, an dem man gerade steht
  L.forEach((l, i) => {
    if (!l.line) {
      const next = L.slice(i + 1).find(x => x.line), min = minute(l.foot);
      h += `<li class="gap"><b>${hm(t)}</b><span>${esc(l.from)}</span><small>${min} Min zu Fuß${next?.wait ? `, ${next.wait} Min warten` : ''}</small></li>`;
      t += l.foot; ort = ''; return;
    }
    if (ort) h += `<li class="gap"><b>${hm(t)}</b><span>${esc(ort)}</span><small>${l.wait ? l.wait + ' Min Umstieg' : 'Direkt umsteigen'}</small></li>`;
    h += `<li class="${farbig(l.line) ? 'l' + l.line : 'lx'}"><b>${hm(l.d)}</b><span>${ort === l.from ? gleis(l) || 'Abfahrt' : esc(l.from)}</span><small>${badgeAlt(l)} ${l.late ? `<span class="late">${lateMin(l)}</span> ` : ''}${KFZ[l.type]} nach ${wohin(l)}</small>` +
      `<em class="leg">${[l.late && `geplant ${hm(l.p)}`, `${minute(l.a) - minute(l.d)} Min Fahrt`, src(l.live, at.at, old)].filter(Boolean).join(', ')}</em>${grund(l)}</li>`;
    t = l.a; ort = l.to;
  });
  return h + `<li><b>${hm(r.arr)}</b><span>${S.back ? START.name : DIRS[S.dir].name}</span></li>`;
}
function altRow(r, sArr) {
  const k = ['alt', altKey(), ...r.rides.map(x => x.line + x.p)].join(), on = k === openRow, one = r.rides[0], q = ALT.get(altKey());
  const diff = sArr == null ? '' : minute(sArr) - minute(r.arr);
  return `<li><button class="row" data-k="${esc(k)}" aria-expanded="${on}"><span class="t">${hm(r.dep)}${one.late && r.dep === one.d ? lateTxt(one) : ''}${dayNote(r.dep)}${walk() == null ? `<small>${inMin(r.dep)}</small>` : `<small>los ${hm(r.dep - vorlauf() * MIN)}</small>`}</span>` +
    `<span class="m">${r.rides.map(badgeAlt).join('<span class="to" aria-hidden="true">→</span>')}<small>${wege(r.rides.length - 1)}, ${r.legs[0].line ? '' : `zu Fuß bis ${esc(one.from)}, `}${esc(one.line)} nach ${wohin(one)}</small></span>` +
    `<span class="r"><span class="an"><span class="sr">Ankunft </span>${hm(r.arr)}</span>${diff ? `<small>${Math.abs(diff)} Min ${diff > 0 ? 'früher' : 'später'}</small>` : ''}<small>${src(r.live, q.at, dated(q))}</small></span></button>` +
    (on ? `<ol class="track mehr" role="list" aria-label="Weg um ${hm(r.dep)} Uhr">${altTrack(r)}</ol>` : '') + '</li>';
}
function renderAlt(first) {
  const stoer = ruhe ? [] : N.filter(n => !n.plan && n.lines.some(l => l !== '241')), halte = DIRS[S.dir].halte;
  const istD = n => n.lines.every(l => um()?.lines.includes(l)), trifft = n => !n.trains && (!n.at.length || n.at.some(id => halte.includes(id)));
  const zug = verlust >= LOST * MIN || stoer.some(n => !istD(n) && trifft(n)), bus = busVerlust >= LOST * MIN, dritte = dreiVerlust >= LOST * MIN || stoer.some(n => istD(n) && trifft(n));
  const auto = zug || bus || dritte, V = Math.max(verlust, busVerlust, dreiVerlust), nurD = stoer.length > 0 && stoer.every(istD);
  if (altHand && (altHand !== ortKey() || !stoer.length)) altHand = '';
  altArt = zug + bus + dritte > 1 ? 'x' : bus ? 'b' : dritte || !zug && nurD ? 'd' : 's';
  const wegL = altArt === 's' ? first?.s.line : altArt === 'd' ? (first?.C ?? first?.A)?.line : '241', knopf = `Wege ohne ${nurD ? um().lines.join(' und ') : 'S-Bahn'} zeigen`;
  if ($('altB').textContent !== knopf) $('altB').textContent = knopf;
  const [titel, wegeT, keinen, mitWas, wegOhne] = ALTTXT[altArt];
  altOn = auto || !!altHand;
  $('altB').hidden = altOn || !stoer.length;
  $('alt').hidden = !altOn;
  if (!altOn) { setRows('altR', ''); return; }
  if ($('altH').textContent !== titel) $('altH').textContent = titel;
  const q = ALT.get(altKey()), R = q?.data ? routesNow() : [], z = first && arrival(first);
  const besser = z ? R.filter(r => minute(z.t) - minute(r.arr) >= LOHNT) : R;
  let text = '', L = besser.slice(0, 3), link = false;
  if (!q?.data) { link = q?.fails > 0; text = link ? `${wegeT} sind gerade nicht abrufbar.` : `${wegeT} werden gesucht …`; }
  else if (!R.length) { link = !q.busy; text = `${keinen} gefunden.`; }
  else if (z) {
    const mit = `${z.ca}um ${hm(z.t)}`, da = hm(R[0].arr), nah = minute(z.t) - minute(R[0].arr);
    if (V < LOST * MIN) {                // nur gemeldet: ob der Zug wirklich fährt, ist offen
      text = `Wenn die ${altArt === 'd' ? wegL : first.s.line} wie angezeigt fährt, bist du ${mit} da, ${altArt === 'd' ? wegOhne : 'ohne S-Bahn'} um ${da}.`; L = R.slice(0, 3);
    } else if (besser.length) text = `Mit ${mitWas} bist du erst ${mit} da.`;
    else { text = nah > 0 ? `${wegOhne[0].toUpperCase() + wegOhne.slice(1)} bist du kaum früher da: um ${da} statt ${mit}.` : `Warten ist schneller: Mit der ${wegL} bist du ${mit} da, ${wegOhne} erst um ${da}.`; L = R.slice(0, 1); }
  }
  if ($('altT').textContent !== text) $('altT').textContent = text;
  $('altT').hidden = !text; $('altL').hidden = !link;
  setRows('altR', L.length ? `<ul class="rows">${L.map(r => altRow(r, z?.t)).join('')}</ul>` : '');
  // Sind alle bekannten Wege verpasst, früher neu fragen; askAlt fragt höchstens einmal je Minute
  askAlt(!!q?.data?.length && !R.length);
}
$('altB').onclick = () => { altHand = ortKey(); render(); $('alt').focus({preventScroll: true}); };

// ---------- Letzte Verbindung ----------
// Ab 20 Uhr. Als letzte gilt eine 241 nur, wenn in den Daten danach die Nachtpause und die erste Fahrt am Morgen stehen;
// sonst könnten Fahrten fehlen, und es wird nichts gezeigt. Die S-Bahnen dazu kommen aus der Routenauskunft (wenige Abfragen je Abend).
const PAUSE = 3 * HOUR;
const abend = () => { const h = hour(Date.now()); return h >= 20 || h < 4; };
const NIGHT = new Map();
let nightBusy = 0;
function nightLegs(from, to, type, at) {
  const k = [from, to, type, at].join('|'), q = NIGHT.get(k) ?? {fails: 0, next: 0, data: null};
  NIGHT.set(k, q);
  if (nightBusy < 2 && !q.busy && Date.now() >= q.next && !document.hidden && navigator.onLine) {
    nightBusy++; q.busy = true;
    legs(from, to, type, at).then(d => { q.data = d; q.fails = 0; q.next = Date.now() + HOUR; }, e => { console.warn('Letzte Verbindung:', e.message); q.fails++; q.next = Date.now() + Math.min(15 * MIN, MIN * 2 ** q.fails); })
      .finally(() => { nightBusy--; q.busy = false; render(); });
  }
  return q.data;
}
// S-Bahn zu einer 241: {dep, arr}, null = kein Anschluss, undefined = noch nicht bekannt
function pairTo(b) {                          // Hinfahrt: erste S-Bahn nach der 241
  const ride = rideMin(START.id) * MIN, need = S.change * MIN, L = nightLegs(HAAR, halt(DIRS[S.dir]), 'SBAHN', b.p + ride);
  if (!L) return undefined;
  const X = L.flatMap(x => {
    const t = (train.data || []).find(t => t.line === x.line && t.p === x.p && EAST.test(t.to) === (S.dir === 'v')), d = t ? t.d : x.p;
    return x.off || t && (t.off || t.sev || tooShort(t.end || t.to)) || d < b.d + ride + need || d - b.d - ride > 2 * HOUR ? [] : [{dep: b.d, arr: d + x.min * MIN}];
  }).sort((x, y) => x.arr - y.arr);
  if (um()) for (const x of X) {
    const t = weiterAb(x.arr);
    if (t) return {dep: x.dep, arr: t.d + t.r};
    if (!D3.length || D3.at(-1).d < x.arr + HOUR) return undefined;     // so weit reichen die Daten noch nicht
  }
  return um() ? null : X[0] ?? null;
}
function pairFrom(b) {                        // Rückfahrt: späteste S-Bahn vor der 241
  const z = DIRS[S.dir], need = S.change * MIN;
  let L = [], at = b.p - (z.her + 75) * MIN;
  for (let i = 0; ; i++) {                    // bis ein Zug zu spät käme, erst dann ist der späteste bekannt
    const M = nightLegs(halt(z), HAAR, 'SBAHN', at);
    if (!M) return undefined;
    L = [...L, ...M];
    if (L.some(x => x.p + x.min * MIN + need > b.p)) break;
    if (!M.length || i === 3) return undefined;
    at = Math.max(...M.map(x => x.p)) + MIN;
  }
  const X = L.flatMap(x => {
    const o = (from[S.dir].data || []).find(o => o.line === x.line && o.p === x.p && EAST.test(o.to) === (S.dir !== 'v')), t = o?.trip != null && trainsBack().find(t => t.trip === o.trip);
    const d = o ? o.d : x.p, a = d + x.min * MIN;
    return x.off || o && (o.off || o.sev || o.end && tooShort(o.end)) || t && t.off || a + need > b.d || b.d - a > HOUR ? [] : [{dep: d, arr: b.end.d}];
  }).sort((x, y) => y.dep - x.dep);
  if (um()) for (const x of X) {
    const f = zubringer({o: {d: x.dep, p: x.dep}})?.f;
    if (f) return {...x, dep: f.d};
    if (!D3.length || D3.at(-1).d < x.dep) return undefined;
    if (D3[0].d > x.dep - HOUR) return {...x, dep: Date.now() - HOUR};   // schon weg
  }
  return um() ? null : X[0] ?? null;
}
// null = nichts Sicheres bekannt; last fehlt, wenn sie schon weg ist
function lastConn() {
  const o = S.back ? HAAR : START.id, ride = rideMin(o), now = Date.now();
  if (!abend() || !bus.data || active().some(stale) || !ride) return null;
  const own = S.back ? busesBack() : [];
  const B = bus.data.filter(x => toHaar(x) !== S.back && !x.sev).sort((x, y) => x.p - y.p)
    .map(x => S.back ? own.find(b => b.end === x) ?? {...x, p: x.p - ride * MIN, d: x.d - ride * MIN, end: x} : x);
  if (!B.length) return null;
  const i = B[0].p - now > PAUSE ? -1 : B.findIndex((x, n) => B[n + 1]?.p - x.p > PAUSE), first = B[i + 1];
  if (i < 0 && B[0].p - now <= PAUSE || !(hour(first.p) >= 3 && hour(first.p) < 12)) return null;
  // Gegenprobe: Die Routenauskunft darf in der Pause keine 241 kennen
  const probe = nightLegs(o, S.back ? START.id : HAAR, 'REGIONAL_BUS', i < 0 ? first.p - PAUSE : B[i].p + MIN);
  if (probe?.some(x => x.line === '241' && x.p < first.p)) return null;
  const pair = b => b.off ? null : S.back ? pairFrom(b) : pairTo(b);
  let last = null, morgen = null;
  for (let n = i; n >= Math.max(0, i - 2) && !last; n--) { last = pair(B[n]); if (last === undefined) return null; }
  if (i >= 0 && !last) return null;
  const klar = probe && bus.sure && !(S.back && open([...active(), later]));               // bis dahin nur vorab fragen, nichts anzeigen
  if (last && minute(last.dep) - (S.back ? vorlauf() : 0) >= minute(now)) return klar ? {last} : null;
  for (let n = i + 1; n < Math.min(B.length, i + 4) && !morgen; n++) { morgen = pair(B[n]); if (morgen === undefined) return null; }
  return morgen && klar ? {morgen} : null;
}
function renderLast(first) {
  let x = ruhe ? first && abend() ? {morgen: {dep: first.A.d}} : null : lastConn(); if (x?.last && !first) x = null;   // gerade keine Verbindung: der Hinweis würde widersprechen
  const l = x?.last, now = l && first && minute(first.A.d) === minute(l.dep), hot = l && (now || left(l.dep) <= 60);
  const heute = l && (hour(l.dep) < 4 ? 'heute Nacht' : 'heute');
  const text = !x ? '' : !l ? `Heute Nacht keine 241 mit Anschluss mehr. Erste wieder um ${hm(x.morgen.dep)}.` :
    now ? `Das ist die letzte Verbindung ${heute}.` : `Letzte Verbindung ${heute} ${hm(l.dep)}${hot ? ` (${inMin(l.dep)})` : ''}, an ${hm(l.arr)}`;
  if ($('last').textContent !== text) $('last').textContent = text;
  $('last').hidden = !text; $('last').classList.toggle('hot', !!hot);
}

// ---------- Amtliche Warnungen ----------
// Wetterwarnungen des DWD je Gemeinde, über Bright Sky. Für München gilt die Warnzelle der Innenstadt (Ludwigsvorstadt), bei Fahrten von oder nach Pasing auch die von Pasing.
// Hochwasser, Katastrophenschutz und Polizei (warnung.bund.de) lassen sich von fremden Seiten nicht abrufen, daher nur als Link.
// Baldham gehört zur Gemeinde Vaterstetten, die Warnzelle ist die der Gemeinde.
const AREAS = [['Haar', 809184123], ['München', 709162002], ['Baldham', 809175132], ['Pasing', 709162021, 'p']].map(([name, cell, only]) => ({name, only, q: source(5 * MIN, 30 * MIN, async () => {
  const d = await getJson(`https://api.brightsky.dev/alerts?warn_cell_id=${cell}`);
  return list(d?.alerts).filter(a => a && typeof a.event_de === 'string' && (a.status ?? 'actual') === 'actual' && a.response_type !== 'allclear' && !/\bTEST/i.test(`${a.event_de} ${a.headline_de ?? ''}`)).map(a => ({
    title: event(a.event_de) || 'Wetter', level: {minor: 1, moderate: 2, severe: 3, extreme: 4}[a.severity] ?? 2,
    from: Date.parse(a.onset ?? a.effective) || 0, to: Date.parse(a.expires) || Infinity,
    text: plain(a.description_de), tip: plain(a.instruction_de),
  }));
})}));
// „ERGIEBIGER DAUERREGEN“ → „Ergiebiger Dauerregen“
const areas = () => AREAS.filter(a => !a.only || a.only === S.dir);
const event = t => plain(t).toLowerCase().replace(/(^|[\s/(-])(\p{L})(\p{L}*)/gu, (m, a, b, c) => /^(mit|und|vor|in|über|oder|bis|\p{L}+em)$/u.test(b + c) ? m : a + b.toUpperCase() + c);
const LEVEL = [, ['Wetterwarnung', 'Wetterwarnung'], ['Warnung', 'Warnung vor markantem Wetter'], ['Unwetterwarnung', 'Unwetterwarnung'], ['Extremes Unwetter', 'Warnung vor extremem Unwetter']];
function warnings() {
  const now = Date.now(), G = new Map();
  for (const {name, q} of areas()) for (const a of q.data || []) {
    if (a.to <= now) continue;
    const k = JSON.stringify([a.title, a.level, a.from, a.to, a.text]);   // gleiche Warnung für mehrere Orte nur einmal
    if (!G.has(k)) G.set(k, {...a, where: new Set()});
    G.get(k).where.add(name);
  }
  return [...G.values()].map(a => ({...a, where: [...a.where].filter(n => n !== 'Pasing' || !a.where.has('München')).join(', ')})).sort((a, b) => b.level - a.level || a.from - b.from);
}
function warnTime(a) {
  const day = t => F.day.format(t) === F.day.format(Date.now()) ? '' : F.wd.format(t) + ' ';
  const end = !Number.isFinite(a.to) ? '' : hm(a.to) === '00:00' ? `bis ${day(a.to - 1)}24:00 Uhr` : `bis ${day(a.to)}${hm(a.to)} Uhr`;
  return [a.from > Date.now() ? `ab ${day(a.from)}${hm(a.from)} Uhr` : '', end].filter(Boolean).join(' ');
}
let W = [], warnSaid = '';
const TRI = '<svg viewBox="0 0 20 18" aria-hidden="true"><path d="M10 0 20 18H0z" fill="currentColor"/><path d="M10 6v6M10 14v2" stroke="var(--tri)" stroke-width="2"/></svg>';
function warnLine(b, L) {
  const x = L[0], html = x ? `<span>${TRI}<b>${LEVEL[x.level][0]}</b> ${esc(x.title)}</span><small>${esc([x.where === 'Haar, München, Baldham' ? '' : x.where, warnTime(x), L.length > 1 && `+${L.length - 1} weitere`].filter(Boolean).join(', '))}</small>` : '';
  if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; }
  b.hidden = !x; b.classList.toggle('sev', x?.level >= 3);
}
let touch = 0, warnMoved = false;
addEventListener('pointerdown', () => { clearTimeout(touch); touch = -1; }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { clearTimeout(touch); touch = setTimeout(() => { touch = 0; render(); }, 400); }, true);
function renderWarnings() {
  W = warnings();
  // Die Warnung steht über den Knöpfen: nicht ändern, solange ein Finger aufliegt, und die Scrollposition ausgleichen
  if (!touch) {
    const y = $('way').getBoundingClientRect().top;
    warnLine($('warn'), W.filter(a => a.level > 1));   // Stufe 1 (z. B. Frost) steht nur beim Wetter
    const d = $('way').getBoundingClientRect().top - y;
    warnMoved = d !== 0 && scrollY > 0;
    if (warnMoved) { document.documentElement.style.overflowAnchor = 'none'; scrollBy(0, d); }
  }
  warnLine($('mild'), W.filter(a => a.level === 1));
  const miss = areas().filter(a => stale(a.q)).map(a => a.name);
  $('warnMiss').hidden = !miss.length;
  $('warnMiss').textContent = `Amtliche Wetterwarnungen gerade nicht abrufbar für ${miss.join(', ')}.`;
  const say = W.filter(a => a.level >= 3).map(a => `${LEVEL[a.level][0]} ${a.title}, ${a.where}, ${warnTime(a)}`).join('. ');
  if (say !== warnSaid) { warnSaid = say; $('warnS').textContent = say; }
}
$('warn').onclick = $('mild').onclick = () => {
  const at = areas().map(a => a.q.at).filter(Boolean);
  $('dlgT').textContent = 'Amtliche Warnungen'; $('dlgS').textContent = `Deutscher Wetterdienst, Stand ${hm(Math.min(...at))} Uhr`;
  $('dlgB').innerHTML = W.map(a => `<article><h3>${esc(a.title)}</h3><p>${LEVEL[a.level][1]}, Stufe ${a.level} von 4<br>${esc(a.where)}${warnTime(a) ? ', ' + warnTime(a) : ''}</p><div class="txt">${esc(a.text)}</div>${a.tip ? `<div class="txt">${esc(a.tip)}</div>` : ''}</article>`).join('') +
    `<article><p>München gilt hier für die Innenstadt${S.dir === 'p' ? ', Pasing wird zusätzlich geprüft' : ''}. Für Baldham gilt die Warnung der Gemeinde Vaterstetten. Hochwasser, Katastrophenschutz und Polizei sind nicht enthalten.</p><p><a href="https://www.dwd.de/DE/wetter/warnungen_gemeinden/warnWetter_node.html" target="_blank" rel="noopener noreferrer">Warnungen beim DWD</a></p><p><a href="https://warnung.bund.de/meldungen" target="_blank" rel="noopener noreferrer">Alle Warnungen bei warnung.bund.de</a></p></article>`;
  $('dlg').showModal(); $('dlg').scrollTop = 0;
};

// ---------- Anzeige ----------
// Die Liniennummer bekommt einen Rahmen, damit man sie nicht mit Minuten und Uhrzeiten verwechselt.
const nr = t => esc(t).replace(/\b(241|S4|S6|U3|U6)\b/g, '<span class="nr l$1">$1</span>').replace(/(^|Die |: )54(?= (?:in|um|fährt)\b)/g, '$1<span class="nr l54">54</span>');   // 54 kann auch eine Minutenzahl sein
const headline = (h, p, go = '') => { $('goh').innerHTML = nr(h); $('gop').innerHTML = (go && `<b class="los">${esc(go)}.</b> `) + nr(p); $('gop').hidden = !go && !p; };
const lead = dep => left(dep) <= 0 ? '241 fährt jetzt' : `241 in ${span(left(dep))}`;
const ohneDrei = () => `Die Abfahrten der ${um().lines.join(' und ')} sind gerade nicht abrufbar.`;
const goText = dep => { if (walk() == null) return ''; const m = left(dep) - vorlauf(); return m <= 0 ? 'Jetzt losgehen' : `In ${span(m)} losgehen`; };
// Fahrten, die man zu Fuß noch erreicht (Fußweg + 1 Min Reserve)
const rowsHtml = {};
const rowOf = k => [...document.querySelectorAll('.row')].find(b => b.dataset.k === k);
const rowTop = () => rowOf(openRow)?.getBoundingClientRect().top;
function setRows(id, h) {                     // nur bei Änderungen neu schreiben, der Fokus bleibt auf der Zeile
  if (h === (rowsHtml[id] ?? '')) return;
  const f = $(id).contains(document.activeElement) && document.activeElement.dataset.k;
  rowsHtml[id] = h; $(id).innerHTML = h;
  if (f) rowOf(f)?.focus({preventScroll: true});
}
const reachable = f => (bus.data || []).filter(b => f(b) && !b.sev && minute(b.off ? b.p : b.d) - vorlauf() >= minute(Date.now()));

// „ für die 241“, leer, wenn alles betroffen ist
function wofuer(Q) {
  const art = q => q === bus || q === busHaar ? 'die 241' : q === drei() ? (q === dreiQ.b0 || q === dreiQ.b1 ? 'die 54' : 'U3 und U6') : 'die S-Bahn', A = [...new Set(Q.map(art))];
  return A.length === new Set(active().map(art)).size ? '' : ' für ' + A.join(' und ');
}
function render() {
  wahl();
  const now = Date.now(), ort = DIRS[S.dir].ort, w = walk();
  const y = rowTop();                         // eine offene Zeile bleibt beim Aktualisieren an ihrem Platz
  $('clock').textContent = hm(now); $('date').textContent = F.top.format(now);
  for (const b of $('dir').children) {
    b.setAttribute('aria-pressed', b.dataset.v === S.dir);
    b.setAttribute('aria-label', where(b.dataset.v));
  }
  for (const b of $('way').children) b.setAttribute('aria-pressed', (b.dataset.b === '1') === S.back);
  const weg = S.back ? `Fußweg bis ${ort}` : 'Fußweg';
  if ($('walkN').textContent !== weg) { $('walkN').textContent = weg; [['walkM', 'kürzer'], ['walkP', 'länger']].forEach(([id, t]) => $(id).setAttribute('aria-label', `${weg} eine Minute ${t}`)); }
  $('walkO').textContent = w == null ? 'offen' : w + ' Min'; $('chgO').textContent = S.change + ' Min';
  $('fpAt').textContent = fp.data ? `, abgerufen am ${datum(fp.data.abruf)}, Version ${fp.data.feed}, gültig bis ${datum(fp.data.A.reduce((m, x) => x.bis > m ? x.bis : m, ''))}` : '';
  $('setNow').textContent = `${weg} ${$('walkO').textContent}, Umstieg ${S.change} Min`;
  $('walkM').disabled = w == null || w <= 0;
  shown = []; verlust = busVerlust = dreiVerlust = 0; dreiFehlt = false; D3 = um() ? dreiListe() : [];

  if (wx.data && Date.now() - wx.at >= WX_MAX) { wx.data = null; wx.at = 0; }
  // Störungen je Quelle getrennt
  const L = [], ohne = ruhe ? [] : active().filter(q => q.plan && stale(q)), mvg = ruhe ? [] : active().filter(q => stale(q) && !q.plan), at = mvg.filter(q => q.data).map(q => q.at);
  if (ohne.length) L.push(`Keine Live-Daten der MVG${wofuer(ohne)}. Angezeigt wird der Fahrplan, ohne aktuelle Verspätungen und Ausfälle.`);
  if (mvg.length) L.push('Fahrplandaten der MVG gerade nicht erreichbar. ' + (at.length ? `Angezeigt werden Daten von ${hm(Math.min(...at))} Uhr.` : ''));
  if (stale(wx)) L.push('Wetterdaten gerade nicht erreichbar. ' + (wx.data ? `Angezeigt werden Daten von ${hm(wx.at)} Uhr.` : ''));
  const lost = L.map(t => `<p>${t}</p>`).join('');
  if ($('lostT').innerHTML !== lost) $('lostT').innerHTML = lost;
  $('lost').hidden = !L.length;

  let first = null, rows = '';
  if (S.back) {
    const R = renderBack();
    if (R) { first = R.first; if (first) $('track').innerHTML = trackHtml(first); rows = R.rest.map(x => connRow(x.b, x.c)).join(''); }
  } else {
    const B = reachable(toHaar), ride = rideMin(START.id);
    if (um() && !drei().data && drei().fails) headline('Keine Daten', ohneDrei());
    else if (!bus.data || !train.data || um() && !drei().data) headline([bus, train].some(q => q.fails && !q.data) ? 'Keine Daten' : 'Lädt …', '');
    else if (!B.some(b => !b.off) && open([bus])) headline('Lädt …', 'Fahrten werden noch einmal geprüft.');
    else if (!B.some(b => !b.off)) { if (B.length && left(B[0].p) <= 90) busVerlust = Infinity; headline('Keine 241 gefunden', B.length ? 'Alle gemeldeten Fahrten fallen aus.' : 'Zurzeit sind keine Fahrten zu Haar (S) gemeldet.'); }
    else if (!ride) {
      const b = B.find(x => !x.off);
      if (left(b.d) > 90) headline(`Nächste 241 um ${hm(b.d)}`, `Ab ${START.name}.${open([bus]) ? VORL : ''}`);
      else headline(lead(b.d), `241 um ${hm(b.d)} ab ${START.name}. ${lookup.ride.fails ? 'Der Umstieg lässt sich gerade nicht berechnen, die Fahrzeit fehlt.' : 'Umstieg wird berechnet …'}`, goText(b.d));
    } else {
      const C = B.map(b => ({b, c: b.off ? null : connect(b, ride)}));
      first = C.find(x => x.c)?.c; verlust = first?.lost ?? 0; dreiVerlust = first?.lostD ?? 0;
      const lossHin = () => { busVerlust = busLoss(B.filter(b => !first || b.p <= first.b.p), b => connect(b, ride), c => c.z?.t ?? c.s.d, first?.z?.t ?? first?.s.d); };
      const vorl = far(first) && open(active());
      if (vorl) verlust = dreiVerlust = 0;
      if (first) {
        const off = B.filter(b => b.off && b.p < first.b.p);
        headline(lead(first.b.d),
          off.map(b => `241 um ${hm(b.p)} fällt aus. `).join('') + (first.why || '') + (vorl ? VORL : ''));
        $('track').innerHTML = trackHtml(first);
        const rest = C.filter(x => x.c !== first && (x.c || x.b.off)).slice(0, 4);
        shown = [first.s, ...rest.filter(x => x.c).map(x => x.c.s)];
        if (!vorl) lossHin();
        rows = rest.map(x => connRow(x.b, x.c)).join('');
      } else {
        const b = B.find(b => !b.off);
        // Nachts oder frühmorgens reichen die Zugdaten noch nicht bis zur nächsten 241, das ist keine Störung
        if (left(b.d) > 90) headline(`Nächste 241 um ${hm(b.d)}`, `Ab ${START.name}. Für die S-Bahn danach gibt es noch keine Daten.${vorl ? VORL : ''}`);
        else if (vorl) headline(lead(b.d), `241 um ${hm(b.d)} ab ${START.name}. Die S-Bahn danach wird noch geprüft.`, goText(b.d));
        else if (dreiFehlt) { dreiVerlust = Infinity; headline('Kein Anschluss gefunden', `241 um ${hm(b.d)} ab ${START.name}, danach ist ab ${um().name} keine ${um().lines.join(' oder ')} zur ${ort} gemeldet.`); }
        else { verlust = Infinity; headline('Kein Anschluss gefunden', `241 um ${hm(b.d)} ab ${START.name}, in den zwei Stunden danach ist keine S-Bahn Richtung ${ort} gemeldet.`); }
        if (!vorl) lossHin();
      }
    }
  }
  if (ruhe) verlust = busVerlust = dreiVerlust = 0;
  nachtKlar(first);
  $('track').hidden = !first;
  $('sConn').hidden = !rows; setRows('conn', rows && `<ul class="rows">${rows}</ul>`);
  const ok = active().filter(q => !q.plan).map(q => q.at).filter(Boolean), soll = active().filter(q => q.plan);
  const wait = active().some(q => q.old && !q.fails && !q.plan);
  $('upd').textContent = ruhe ? `Fahrplan, live ab ${hm(ruhe.ab)} Uhr` : soll.length === active().length ? `Fahrplan, ${soll.some(stale) ? 'keine Live-Daten' : 'Live-Daten laden'}` : ok.length ? `${wait ? 'Lädt, ' : ''}Stand ${hm(Math.min(...ok))}${wait ? '' : ' Uhr'}${soll.length ? ', teils Fahrplan' : ''}${stale(news) ? ', MVG-Meldungen nicht abrufbar' : ''}` : '';
  $('wxAt').textContent = wx.at ? `Wetter von ${hm(wx.at)} Uhr` : '';
  renderNotices();
  renderAlt(first);
  renderLast(first);
  renderWarnings();
  renderWeather();
  renderMuell();
  askRoutes();
  document.body.classList.toggle('back', S.back); document.documentElement.classList.toggle('um', !!um());
  document.body.classList.toggle('lade', !first && ($('goh').textContent === 'Lädt …' || $('gop').textContent.endsWith('berechnet …')));   // hält den Platz frei
  document.documentElement.classList.toggle('kurz', walk() == null);
  if (!document.body.classList.contains('lade')) document.documentElement.classList.remove('spaet');
  if (!da && fahrtenDa()) setTimeout(poll);     // jetzt Wetter und Müllabfuhr
  document.documentElement.style.overflowAnchor = openRow || warnMoved ? 'none' : '';
  const n = rowTop(); if (n !== y && y >= 0 && y < innerHeight && n != null) scrollBy(0, n - y);
}

// ---------- Wetter ----------
const WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=48.11&longitude=11.73&timezone=Europe%2FBerlin&timeformat=unixtime&forecast_days=7' +
  '&current=temperature_2m,apparent_temperature,weather_code,is_day' +
  '&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,is_day' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset';
const WX_KEY = 'haar-abfahrt-wetter';
const wx = source(15 * MIN, 60 * MIN, async () => {
  const d = await getJson(WX_URL, 30000);
  if (!d?.current || !Array.isArray(d.hourly?.time) || !Array.isArray(d.daily?.time)) throw new Error('unerwartete Antwort');
  try { localStorage.setItem(WX_KEY, JSON.stringify({at: Date.now(), current: d.current, hourly: d.hourly, daily: d.daily})); } catch { /* egal */ }
  return d;
});
// Nur das Wetter wird für den nächsten Besuch gespeichert. Fahrten, Meldungen und Warnungen werden immer neu geladen.
const WX_MAX = 3 * HOUR;                      // älteres Wetter wird nicht mehr gezeigt
try {
  const o = JSON.parse(localStorage.getItem(WX_KEY)), age = Date.now() - o.at, ok = v => v === null || Number.isFinite(v);
  const table = t => t.time.length > 0 && t.time.every(Number.isFinite) && Object.values(t).every(a => a.length === t.time.length && a.every(ok));
  if (age >= 0 && age < WX_MAX && Object.values(o.current).every(ok) && table(o.hourly) && table(o.daily)) { wx.data = o; wx.at = o.at; wx.next = o.at + 15 * MIN; }
} catch { /* nichts gespeichert oder kaputt: neu laden */ }
const wxOld = () => stale(wx) || Date.now() - wx.at > 16 * MIN;
// Nach einem Fehler beim Wetter schneller wieder versuchen als im 15-Minuten-Takt
const wxNext = () => { if (wx.fails) wx.next = Math.min(wx.next, wx.tried + Math.min(15 * MIN, MIN * 2 ** (wx.fails - 1))); };

const kind = c => c == null ? ['cloud', '–'] : c === 0 ? ['sun', 'Klar'] : c === 1 ? ['sun', 'Meist klar'] : c === 2 ? ['part', 'Teils bewölkt'] : c === 3 ? ['cloud', 'Bedeckt'] :
  c <= 48 ? ['fog', 'Nebel'] : c <= 57 ? ['rain', c >= 56 ? 'Gefrierender Niesel' : 'Niesel'] : c <= 67 ? ['rain', c >= 66 ? 'Gefrierender Regen' : 'Regen'] : c <= 77 ? ['snow', 'Schnee'] :
  c <= 82 ? ['rain', 'Schauer'] : c <= 86 ? ['snow', 'Schneeschauer'] : ['storm', 'Gewitter'];
const SHAPE = {
  c: '<path d="M9 24a6 6 0 0 1 .8-12A8 8 0 0 1 25 13.5 5.4 5.4 0 0 1 24.500 24z" style="fill:var(--cloud)"/>',
  d: '<path d="M11 26l-1.500 4M17 26l-1.500 4M23 26l-1.500 4" style="stroke:var(--drop)" stroke-width="2.400" stroke-linecap="round"/>',
  s: '<circle cx="16" cy="16" r="6.500" style="fill:var(--sun)"/><path d="M16 3v3.500M16 25.500V29M3 16h3.500M25.500 16H29M6.800 6.800l2.500 2.500M22.700 22.700l2.500 2.500M6.800 25.200l2.500-2.500M22.700 9.300l2.500-2.500" style="stroke:var(--sun)" stroke-width="2.400" stroke-linecap="round"/>',
  n: '<path d="M21 5a11.500 11.500 0 1 0 6.500 17A10 10 0 0 1 21 5z" style="fill:var(--sun)"/>',
  f: '<g style="fill:var(--drop)"><circle cx="11" cy="28" r="1.700"/><circle cx="17" cy="29.500" r="1.700"/><circle cx="23" cy="28" r="1.700"/></g>',
  z: '<path d="M18 20l-5 6h4l-2 5 6-7h-4l2-4z" style="fill:var(--sun)"/>',
  g: '<path d="M5 10h20M8 16h19M5 22h20" style="stroke:var(--cloud)" stroke-width="3" stroke-linecap="round"/>',
};
function icon(code, day) {
  const [k, name] = kind(code), sky = day === 0 ? SHAPE.n : SHAPE.s;
  const p = {rain: SHAPE.c + SHAPE.d, cloud: SHAPE.c, sun: sky, snow: SHAPE.c + SHAPE.f, storm: SHAPE.c + SHAPE.z, fog: SHAPE.g,
    part: `<g transform="translate(9 -3) scale(.72)">${sky}</g><g transform="translate(-1 4) scale(.92)">${SHAPE.c}</g>`}[k];
  return `<svg viewBox="0 0 32 32" fill="none" role="img" aria-label="${name}">${p}</svg>`;
}
const has = v => typeof v === 'number' && Number.isFinite(v);
const num = (v, dec = 0) => { const s = v.toFixed(dec).replace(/^-(0([.]0+)?)$/, '$1'); return s.replace('-', '−').replace('.', ','); };
const val = (v, unit, dec) => has(v) ? num(v, dec) + unit : null;
const facts = a => `<dl class="facts">${a.filter(x => x[1] != null).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

function hoursNow() {
  const H = wx.data.hourly, now = Date.now(), at = (k, i) => H[k]?.[i];
  const i0 = H.time.findIndex(t => t * 1000 <= now && now < t * 1000 + HOUR);
  if (i0 < 0) return [];
  // Open-Meteo gibt Niederschlag, Risiko und Böen für die vorhergehende Stunde an: für 13–14 Uhr zählt der Wert von 14 Uhr.
  return H.time.slice(i0, i0 + 12).map((t, n) => { const i = i0 + n; return {
    t: t * 1000, code: at('weather_code', i), day: at('is_day', i), temp: at('temperature_2m', i), feels: at('apparent_temperature', i),
    risk: at('precipitation_probability', i + 1), mm: at('precipitation', i + 1), gust: at('wind_gusts_10m', i + 1),
    wind: at('wind_speed_10m', i)}; });
}
const mitMenge = (r, mm) => has(r) ? `${num(r)} %${has(mm) ? `, ${num(mm, 1)} mm` : ''}` : val(mm, ' mm', 1);
const mitBoeen = (w, g) => has(w) ? num(w) + ' km/h' + (has(g) ? `, Böen ${num(g)}` : '') : null;
const hourFacts = h => [['Gefühlt', val(h.feels, ' °C')], ['Niederschlag', mitMenge(h.risk, h.mm)], ['Wind', mitBoeen(h.wind, h.gust)]];

function outlook(H, code) {
  const wet = H.map((h, i) => i === 0 && code >= 51 || h.mm >= 0.5 || h.mm >= 0.1 && h.risk >= 40);
  wet.forEach((w, i) => { if (!w && wet[i - 1] && wet[i + 1]) wet[i] = true; });   // eine trockene Stunde zählt nicht als Pause
  const a = wet.indexOf(true);
  if (a < 0) return {h: H.some(h => h.mm >= 0.1 || h.risk >= 30) ? 'Kaum Niederschlag in den nächsten 12 Stunden' : 'In den nächsten 12 Stunden trocken'};
  let e = a; while (wet[e]) e++;
  const codes = H.slice(a, e).map(h => h.code); if (a === 0) codes.push(code);
  const snowy = c => c >= 71 && c <= 77 || c === 85 || c === 86;
  const what = codes.some(snowy) && !codes.some(c => c >= 51 && !snowy(c)) ? 'Schnee' : 'Regen';
  const end = e < H.length ? hour(H[e].t) : null, from = hour(H[a].t);
  const when = a === 0 ? (end == null ? 'in den nächsten 12 Stunden' : `bis ${end} Uhr`) : `ab ${from} Uhr`;
  const after = end == null || a > 0 ? '' : wet.indexOf(true, e) < 0 ? ', danach trocken' : `, wieder ab ${hour(H[wet.indexOf(true, e)].t)} Uhr`;
  return {h: `${what} ${when}${after}`};
}

// Zwei Stunden zu einem Feld zusammenfassen; Symbol und Risiko von der nasseren Stunde
function slots(H) {
  const R = [];
  for (let i = 0; i < H.length; i += 2) {
    const p = H.slice(i, i + 2), max = k => { const v = p.map(h => h[k]).filter(has); return v.length ? Math.max(...v) : null; };
    const mm = p.map(h => h.mm).filter(has);
    R.push({...p[0], end: p.at(-1).t + HOUR, code: max('code'), risk: max('risk'), gust: max('gust'), mm: mm.length === p.length ? mm.reduce((a, b) => a + b, 0) : null});
  }
  return R;
}
const RISIKO_AB = 20;                        // darunter wird das Risiko nur in den Details gezeigt
const risk = v => has(v) && v >= RISIKO_AB ? `<span class="risk">${num(v)} %</span>` : '';
let drawn = '', H = [], P = [], D = [], C = {};   // C: Wetter jetzt
function renderWeather() {
  const d = wx.data;
  if (!d) { drawn = ''; $('wx').hidden = $('wxBox').hidden = true; $('wxMsg').hidden = false; $('wxH').textContent = 'Wetter'; $('wxMsg').classList.toggle('lade', !wx.fails); $('wxMsg').textContent = wx.fails ? 'Wetterdaten gerade nicht verfügbar.' : 'Wetter wird geladen …'; return; }
  const late = Date.now() - wx.at > 30 * MIN;   // dann gilt für „jetzt“ die Vorhersage dieser Stunde
  const key = [wx.at, late, minute(Date.now() - Date.now() % HOUR)].join();
  if (key === drawn) return;
  drawn = key;
  H = hoursNow();
  P = slots(H);
  const c = C = late && H[0] && has(H[0].temp) ? {temperature_2m: H[0].temp, apparent_temperature: H[0].feels, weather_code: H[0].code, is_day: H[0].day} : d.current;
  $('wx').hidden = !has(c.temperature_2m);
  if (!$('wx').hidden) {
    $('wxi').innerHTML = icon(c.weather_code, c.is_day);
    $('wxt').textContent = num(c.temperature_2m) + ' °C';
    $('wxn').innerHTML = kind(c.weather_code)[1] + (has(c.apparent_temperature) ? `, <i>gefühlt ${num(c.apparent_temperature)} °C</i>` : '');
  }
  const o = H.length ? outlook(H, c.weather_code) : {h: 'Wetter'};
  $('wxH').textContent = o.h;
  $('hours').innerHTML = P.map((h, i) => `<button data-i="${i}" aria-haspopup="dialog" aria-label="${hour(h.t)} bis ${hour(h.end)} Uhr, ${kind(h.code)[1]}${has(h.temp) ? `, ${num(h.temp)} Grad` : ''}${has(h.risk) ? `, Regenrisiko ${num(h.risk)} Prozent` : ''}"><span>${hour(h.t)} Uhr</span>${icon(h.code, h.day)}<b>${val(h.temp, '°') ?? '–'}</b>${risk(h.risk)}</button>`).join('');

  const Y = d.daily, y = (k, i) => Y[k]?.[i], today = F.day.format(Date.now());
  D = Y.time.map((t, i) => ({t: t * 1000 + 12 * HOUR, code: y('weather_code', i), lo: y('temperature_2m_min', i), hi: y('temperature_2m_max', i), risk: y('precipitation_probability_max', i),
    mm: y('precipitation_sum', i), snow: y('snowfall_sum', i), wind: y('wind_speed_10m_max', i), gust: y('wind_gusts_10m_max', i), up: y('sunrise', i), down: y('sunset', i)}))
    .filter(x => has(x.lo) && has(x.hi) && (F.day.format(x.t) === today || x.t > Date.now()));
  $('days').innerHTML = D.map((x, i) => { const n = F.day.format(x.t) === today ? 'Heute' : F.wd.format(x.t); return `<button data-i="${i}" aria-haspopup="dialog" aria-label="${n}, ${kind(x.code)[1]}, ${num(x.lo)} bis ${num(x.hi)} Grad${has(x.risk) ? `, Niederschlagsrisiko ${num(x.risk)} Prozent` : ''}"><span>${n}</span>${icon(x.code)}<b>${num(x.hi)}°</b><small>${num(x.lo)}°</small>${risk(x.risk)}</button>`; }).join('');
  $('wxMsg').hidden = true; $('wxBox').hidden = false;
}
const sunFacts = x => [['Sonnenaufgang', has(x.up) ? hm(x.up * 1000) + ' Uhr' : null], ['Sonnenuntergang', has(x.down) ? hm(x.down * 1000) + ' Uhr' : null]];
function openDlg(title, sub, f) {
  $('dlgT').textContent = title; $('dlgS').textContent = sub + (wxOld() ? `, Stand ${hm(wx.at)}` : '');
  $('dlgB').innerHTML = facts(f); $('dlg').showModal(); $('dlg').scrollTop = 0;
}
$('wx').onclick = () => {
  const c = C, t = D[0] && F.day.format(D[0].t) === F.day.format(Date.now()) ? D[0] : null;
  openDlg(`${kind(c.weather_code)[1]}, ${num(c.temperature_2m)} °C`, 'Jetzt in Haar',
    [...(H[0] ? hourFacts({...H[0], feels: c.apparent_temperature}) : []), ...(t ? [['Heute', `${num(t.lo)} bis ${num(t.hi)} °C`], ...sunFacts(t)] : [])]);
};
$('hours').onclick = e => {
  const b = e.target.closest('button'), h = b && P[+b.dataset.i]; if (!h) return;
  openDlg(`${kind(h.code)[1]}${has(h.temp) ? `, ${num(h.temp)} °C` : ''}`, `${hour(h.t)} bis ${hour(h.end)} Uhr`, hourFacts(h));
};
$('days').onclick = e => {
  const b = e.target.closest('button'), x = b && D[+b.dataset.i]; if (!x) return;
  const snow = x.snow > 0;
  openDlg(`${kind(x.code)[1]}, ${num(x.lo)} bis ${num(x.hi)} °C`, F.long.format(x.t),
    [['Niederschlag', mitMenge(x.risk, x.mm)], ['Neuschnee', snow ? val(x.snow, ' cm', 1) : null],
     ['Wind bis', mitBoeen(x.wind, x.gust)], ...sunFacts(x)]);
};
$('dlgX').onclick = () => $('dlg').close();
$('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };

// ---------- Müllabfuhr ----------
// Termine aus muell.json. Wie beim Wetter steht sofort der gespeicherte Stand da, erneuert wird er erst nach den Fahrten.
const MU_KEY = 'haar-abfahrt-muell';
const TAG = /^\d{4}-\d\d-\d\d$/;
function plan(d) {                             // Datum → was abgeholt wird
  const am = {};
  if (!TAG.test(d.von) || !TAG.test(d.bis)) throw new Error('unerwartete Antwort');
  for (const [art, tage] of Object.entries(d.termine)) for (const t of tage.split(' ')) { if (!TAG.test(t)) throw new Error('unerwartete Antwort'); (am[t] ||= []).push(art); }
  if (!Object.keys(am).length) throw new Error('unerwartete Antwort');
  return {von: d.von, bis: d.bis, am};
}
const mu = source(12 * HOUR, 60 * MIN, async () => {
  const r = await fetch('muell.json', {signal: AbortSignal.timeout(30000), credentials: 'omit', cache: 'no-cache', priority: 'low'});
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json(), p = plan(d);
  try { localStorage.setItem(MU_KEY, JSON.stringify({at: Date.now(), d})); } catch { /* egal */ }
  return p;
});
try {
  const o = JSON.parse(localStorage.getItem(MU_KEY));
  if (o.at > 0 && o.at <= Date.now()) { mu.data = plan(o.d); mu.at = o.at; mu.next = o.at + 12 * HOUR; }
} catch { /* nichts gespeichert oder kaputt: neu laden */ }
// Eigene Symbole: jede Art hat eine andere Form, die Farbe kommt nur dazu. Die Farben stehen in style.css.
const TONNE = f => `<path d="M7 11h18l-1.500 17h-15z" style="fill:var(--${f})"/><path d="M5 7.500h22V11H5zM13 7.500V5h6v2.500" style="fill:var(--${f})"/>`;
const BILD = {
  'Restmülltonne': TONNE('m-rest') + '<path d="M12.500 15l.5 9M16 15v9M19.500 15l-.5 9"/>',
  'Biotonne': TONNE('m-bio') + '<path d="M12.500 23c-1-5 2-7.500 7.500-7.500 0 5.500-2.500 8.500-7.500 7.500zM11.500 25l4-5" style="fill:var(--m-hell)"/>',
  'Papiertonne': TONNE('m-papier') + '<path d="M12.500 14.500h7v9.500h-7zM14.500 17.500h3M14.500 20.500h3" style="fill:var(--m-hell)"/>',
  'Gelber Sack': '<path d="M13 9C6 14 4 21 6.500 28h19C28 21 26 14 19 9z" style="fill:var(--m-gelb)"/><path d="M12 4l2 5h4l2-5-4 1.500zM12.500 9.500h7" style="fill:var(--m-gelb)"/>',
  'Gartenabfall, Beginn 7 Uhr': '<path d="M7 25C4 12 12 5 27 5c0 15-7 23-20 20z" style="fill:var(--m-garten)"/><path d="M4 29L19 13M12 21v-6M12 21h6"/>',
};
const bild = a => !Object.hasOwn(BILD, a) ? '' : `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">${BILD[a]}</svg>`;
const iso = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit'});
const kurz = new Intl.DateTimeFormat('de-DE', {timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short'});
const datum = t => t.split('-').reverse().join('.');
const mittag = tag => new Date(tag + 'T12:00:00Z');
let muGezeigt = '';
function renderMuell() {
  const h = iso.format(Date.now()), d = mu.data, key = [h, mu.at, !d && mu.fails > 0].join();
  if (key === muGezeigt) return;
  muGezeigt = key;
  const T = ['Heute', 'Morgen', 'Übermorgen'].map((name, n) => ({name, tag: new Date(+mittag(h) + n * 864e5).toISOString().slice(0, 10)}));
  const L = d ? T.filter(t => d.am[t.tag]) : [], fehlt = d && T.some(t => t.tag < d.von || t.tag > d.bis);
  $('abf').innerHTML = L.map(t => `<li><span><b>${t.name}</b> <small>${kurz.format(mittag(t.tag))}</small></span><span>${d.am[t.tag].map(a => `<span class="art">${bild(a)}<span>${esc(a)}</span></span>`).join('')}</span></li>`).join('');
  $('abf').hidden = !L.length;
  $('abfN').textContent = fehlt ? `Termine fehlen: Die Daten auf dieser Seite reichen bis ${d.bis.split('-').reverse().join('.')}. Neuere stehen im Müllfahrplan der Stadt Haar.` : !d && mu.fails ? 'Termine gerade nicht abrufbar.' : '';
  $('abfN').hidden = !$('abfN').textContent;
  $('sAbf').hidden = !L.length && $('abfN').hidden;   // an drei Tagen keine Abholung: nichts zeigen
}

// ---------- Fahrplan ----------
// fahrplan.json enthält die geplanten Fahrten (offene Daten des MVV). Gezeigt werden sie nur,
// - nachts zwischen der letzten und der ersten Verbindung, dann wird die MVG nicht nach Abfahrten gefragt,
// - wenn die MVG nicht antwortet. Was sie vorher als ausgefallen gemeldet hat, bleibt ausgefallen.
// Einzelne Fahrten können im Fahrplan fehlen: Er belegt nie, dass keine S-Bahn fährt.
const FP_KEY = 'haar-abfahrt-fahrplan', RUHE_KEY = 'haar-abfahrt-ruhe';
const NACH = 90 * MIN, VOR = 60 * MIN;        // so lange nach der letzten und vor der ersten Verbindung wird live gefragt
const HAENGT = 4000, ZU_ALT = 5 * MIN;        // so lange auf eine Antwort warten; so lange gelten Live-Daten nach einem Fehler noch
function fassungen(d) {
  const falsch = () => { throw new Error('unerwartete Antwort'); };
  const min = s => s === '-' ? null : /^\d\d:[0-5]\d$/.test(s) ? +s.slice(0, 2) * 60 + +s.slice(3) : falsch();
  const A = d.fassungen.map(x => {
    if (!/^(241|S4|S6|54|U3|U6)$/.test(x.linie) || !TAG.test(x.von) || !TAG.test(x.bis)) falsch();
    const plan = Object.fromEntries(Object.entries(x.plan).map(([k, p]) => [k, Object.entries(p).flatMap(([r, Z]) => Object.entries(Z).flatMap(([to, L]) => L.map(s => {
      const c = s.split(' '), h = c.map(u => u.split('/')), an = i => min(h[i][0]), ab = i => min(h[i].at(-1)), t = {line: x.linie, to};
      if (r === 'nach Haar (S)' && c.length === 2) return {...t, F: ab(0), H: an(1)};
      if (r === 'ab Haar (S)' && c.length === 2) return {...t, Hab: ab(0), F: ab(1)};
      if (r === 'nach Westen' && c.length === 4) return {...t, B: ab(0), H: an(1), Hab: ab(1), K: an(2), P: an(3)};
      if (r === 'nach Osten' && c.length === 4) return {...t, ost: true, P: ab(0), K: ab(1), H: an(2), Hab: ab(2), B: an(3)};
      // fahrplan-umstieg.json: u = Umstieg, z = Ziel, O = Ostbahnhof, M = Marienplatz
      if (r === 'zum Ziel' && c.length === 2) return {...t, hin: true, u: ab(0), z: an(1)};
      if (r === 'zum Umstieg' && c.length === 2) return {...t, z: ab(0), u: an(1)};
      if (r === 'nach Westen' && c.length === 3) return {...t, Hab: ab(0), O: an(1), M: an(2)};
      if (r === 'nach Osten' && c.length === 3) return {...t, ost: true, M: ab(0), O: ab(1), H: an(2)};
      return falsch();
    })))]));
    for (const k of ['Mo-Fr', 'Sa', 'So']) if (!plan[x.regel[k]]) falsch();
    for (const k of Object.values(x.ausnahmen)) if (!plan[k]) falsch();
    return {...x, plan};
  });
  if (!A.length || !TAG.test(d.abruf) || !/^\d{8}$/.test(d.feed)) falsch();
  return {A, abruf: d.abruf, feed: d.feed};
}
const planQuelle = (datei, key) => source(12 * HOUR, 60 * MIN, async () => {
  const r = await fetch(datei, {signal: AbortSignal.timeout(30000), credentials: 'omit', cache: 'no-cache', priority: 'low'});
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json(), p = fassungen(d);
  try { localStorage.setItem(key, JSON.stringify({at: Date.now(), d})); } catch { /* egal */ }
  return p;
});
function planGemerkt(q, key) {
  try {
    const o = JSON.parse(localStorage.getItem(key));
    if (o.at > 0 && o.at <= Date.now()) { q.data = fassungen(o.d); q.at = o.at; q.next = o.at + 12 * HOUR; }
  } catch { /* nichts gespeichert oder kaputt: neu laden */ }
}
const fp = planQuelle('fahrplan.json', FP_KEY);
planGemerkt(fp, FP_KEY);
// 54, U3, U6 und die S-Bahn-Zeiten an den Umstiegen: eigene Datei, nur für die Ziele, die sie brauchen
const fpUm = planQuelle('fahrplan-umstieg.json', 'haar-abfahrt-fahrplan-umstieg');
let umGelesen = false;
const umPlan = () => { if (!umGelesen) { umGelesen = true; planGemerkt(fpUm, 'haar-abfahrt-fahrplan-umstieg'); } return fpUm; };

// Fahrten einer Linie an einem Betriebstag. null, wenn nicht genau eine Fassung gilt
function amTag(line, tag, q = fp) {
  const A = q.data.A.filter(x => x.linie === line && x.von <= tag && tag <= x.bis), w = mittag(tag).getUTCDay();
  return A.length !== 1 ? null : A[0].plan[Object.hasOwn(A[0].ausnahmen, tag) ? A[0].ausnahmen[tag] : A[0].regel[w === 0 ? 'So' : w === 6 ? 'Sa' : 'Mo-Fr']];
}
// Gestern, heute und morgen mit echten Zeiten. null, wenn einer der Tage nicht sicher bekannt ist oder die Uhr umgestellt wird
let SOLL = {};
function soll() {
  const h = iso.format(Date.now());
  const u = um() && umPlan().data || null;
  if (SOLL.h === h && SOLL.d === fp.data && SOLL.u === u) return SOLL.T;
  SOLL = {h, d: fp.data, u, T: null};
  if (!fp.data) return null;
  const tage = [-1, 0, 1].map(n => new Date(+mittag(h) + n * 864e5).toISOString().slice(0, 10));
  const null0 = tage.map(t => +mittag(t) - hour(+mittag(t)) * HOUR);
  if (null0[1] - null0[0] !== 24 * HOUR || null0[2] - null0[1] !== 24 * HOUR) return null;
  const T = [];
  for (const [n, tag] of tage.entries()) for (const l of ['241', 'S4', 'S6']) {
    const L = amTag(l, tag);
    if (!L) return null;
    for (const x of L) { const t = {...x}; for (const k of ['F', 'H', 'Hab', 'K', 'P', 'B']) t[k] = x[k] == null ? null : null0[n] + x[k] * MIN; T.push(t); }
  }
  if (u) T.drei = sollUm(T, tage, null0);
  return SOLL.T = T;
}
// Fahrten der 54, U3 und U6; die S-Bahnen in T bekommen ihre Zeiten am Ostbahnhof und am Marienplatz
function sollUm(T, tage, null0) {
  const D = [], Z = new Map(T.filter(zug).map(x => [[x.line, !!x.ost, x.ost ? x.H : x.Hab].join(), x]));
  for (const [n, tag] of tage.entries()) for (const l of ['S4', 'S6', '54', 'U3', 'U6']) {
    const L = amTag(l, tag, fpUm), t = v => v == null ? null : null0[n] + v * MIN;
    if (!L) return null;
    for (const x of L) if (l[0] !== 'S') D.push({...x, u: t(x.u), z: t(x.z)});
      else { const y = Z.get([l, !!x.ost, t(x.ost ? x.H : x.Hab)].join()); if (y) { y.O = t(x.O); y.M = t(x.M); } }
  }
  return D;
}
const sollDa = () => !!soll() && (!um() || !!soll().drei);
const ORTE = {m: 'K', p: 'P', v: 'B', u: 'M', b: 'O'};
const zug = x => x.line !== '241';
const zumZiel = x => zug(x) && !!x.ost === (S.dir === 'v');
const zuHaar = x => zug(x) && !!x.ost === (S.dir !== 'v');
const sollZug = t => t.x ?? soll()?.find(x => zug(x) && x.line === t.line && x.Hab === t.p && !!x.ost === EAST.test(t.to));
const sollZiel = t => { const x = sollZug(t), a = x?.[ORTE[S.dir]]; return a == null ? null : Math.round((a - x.Hab) / MIN); };
const herVon = t => { const o = herRide.get(rideKey(S.dir, t)); if (o) return o; const x = sollZug(t), p = x?.[ORTE[S.dir]]; return p == null ? undefined : {p, a: x.H}; };
// Fahrzeit der 241: aus der Routenauskunft, sonst aus dem Fahrplan
const rideMin = id => { if (S.ride[id]) return S.ride[id].min; const x = soll()?.find(x => !zug(x) && (id === HAAR ? x.Hab : x.H) != null); return x && Math.round((id === HAAR ? x.F - x.Hab : x.H - x.F) / MIN); };
const ohne241 = (a, b) => { const T = soll(); return !!T && b < Date.now() + 24 * HOUR && !T.some(x => !zug(x) && x.F > a && x.F < b); };

// Geplante Abfahrten in der Form der MVG-Daten
const sollEintrag = (q, x, p, gleich) => { const r = Date.now() - q.at < 2 * HOUR && q.raw?.find(r => r.line === x.line && r.p === p && gleich(r));
  return {line: x.line, trip: null, to: x.to, p, d: p, live: false, late: 0, off: r?.off ?? false, sev: r?.sev ?? false, info: r?.info ?? '', end: r?.end ?? null, g: null, gNew: false, plan: true, x}; };
// 54, U3 oder U6 laut Fahrplan, nach der Abfahrt um „nach“
function sollDrei(q, nach = 0) {
  const now = Date.now() - Date.now() % MIN, ab = S.back ? 'z' : 'u';
  return (soll()?.drei || []).filter(x => um().lines.includes(x.line) && !!x.hin !== S.back && x[ab] >= now && x[ab] > nach && x[ab] <= now + 24 * HOUR).map(x => sollEintrag(q, x, x[ab], () => true)).sort((a, b) => a.p - b.p);
}
function sollAbf(q) {
  if (q === drei()) return sollDrei(q);
  const T = soll(), now = Date.now() - Date.now() % MIN, k = Object.keys(from).find(k => from[k] === q), ab = q === later && !train.plan ? train.data?.at(-1)?.p ?? 0 : 0;
  if (q === later && train.plan) return [];
  const zeit = q === bus ? x => zug(x) ? null : x.F : q === busHaar ? x => zug(x) ? null : x.Hab : k ? x => zug(x) && !!x.ost === (k !== 'v') ? x[ORTE[k]] : null : x => zug(x) ? x.Hab : null;
  return T.flatMap(x => {
    const p = zeit(x);
    if (p == null || p < now || p > now + 24 * HOUR || p <= ab) return [];
    return [sollEintrag(q, x, p, r => zug(x) ? EAST.test(r.to) === EAST.test(x.to) : toHaar(r) === toHaar(x))];
  }).sort((a, b) => a.p - b.p);
}

// Geplante Verbindungen der gewählten Richtung: Abfahrt der ersten Fahrt, gleiche Regeln wie bei connect und connectBack
function sollVerb(T, dir, back) {
  const o = ORTE[dir], need = S.change * MIN, Z = T.filter(x => zug(x) && !!x.ost === ((dir === 'v') !== back) && x[o] != null), P = new Set();
  const u = DIRS[dir].um, need2 = u && Math.max(S.change, u.wechsel) * MIN, D = u ? T.drei.filter(x => u.lines.includes(x.line) && !!x.hin !== back) : [];
  for (const b of T) {
    if (zug(b) || (b.H != null) === back) continue;
    if (u) {                                    // mit zweitem Umstieg
      if (back) { const L = Z.filter(x => x.H + need <= b.Hab && b.Hab - x.H <= HOUR).flatMap(x => D.filter(y => y.u + need2 <= x[o] && x[o] - y.u <= HOUR).map(y => y.z)); if (L.length) P.add(Math.max(...L)); }
      else if (Z.some(x => x.Hab >= b.H + need && x.Hab - b.H <= 2 * HOUR && D.some(y => y.u >= x[o] + need2 && y.u - x[o] <= HOUR))) P.add(b.F);
      continue;
    }
    if (back) { const L = Z.filter(x => x.H + need <= b.Hab && b.Hab - x.H <= HOUR); if (L.length) P.add(Math.max(...L.map(x => x[o]))); }
    else if (Z.some(x => x.Hab >= b.H + need && x.Hab - b.H <= 2 * HOUR)) P.add(b.F);
  }
  return [...P].sort((a, b) => a - b);
}
// Nachtpausen je Richtung. start.js liest sie und fragt dann nicht nach Abfahrten.
const klar = {};                              // Richtung → erste Verbindung am Morgen, sobald die MVG bestätigt, dass davor nichts mehr kommt
let ruhe = null, PAUSEN = {k: null, L: {}}, ruheText = '';
const richtung = () => S.dir + (S.back ? 1 : 0);
function pausen() {
  const T = soll();
  if (PAUSEN.k === T && PAUSEN.c === S.change) return PAUSEN.L;
  PAUSEN = {k: T, c: S.change, L: {}};
  if (T) for (const dir of Object.keys(DIRS).filter(k => !DIRS[k].um || T.drei)) for (const back of [false, true]) {
    const P = sollVerb(T, dir, back);
    PAUSEN.L[dir + (back ? 1 : 0)] = P.flatMap((p, i) => P[i + 1] - p > PAUSE ? [{letzte: p, next: P[i + 1], ab: P[i + 1] - VOR}] : []);
  }
  if (T && !ruheText) {                       // beim letzten Besuch schon von der MVG bestätigt?
    try { const o = JSON.parse(localStorage.getItem(RUHE_KEY)); for (const [k, L] of Object.entries(PAUSEN.L)) for (const x of L) if (o[k]?.some(([a, b]) => a === x.letzte && b === x.ab)) klar[k] = x.next; } catch { /* nichts gemerkt */ }
  }
  if (T) merkRuhe();
  return PAUSEN.L;
}
const ruheVon = (k, x) => klar[k] === x.next ? x.letzte : x.letzte + NACH;
function merkRuhe() {
  let alt = {}; try { alt = JSON.parse(localStorage.getItem(RUHE_KEY)) || {}; } catch { /* nichts gemerkt */ }
  const L0 = {}; for (const k of ['u0', 'u1', 'b0', 'b1']) if (alt[k] && !PAUSEN.L[k]) L0[k] = alt[k];   // gerade nicht berechnet: behalten
  const t = JSON.stringify({...Object.fromEntries(Object.entries(PAUSEN.L).map(([k, L]) => [k, L.map(x => [ruheVon(k, x), x.ab])])), ...L0});
  if (t !== ruheText) { ruheText = t; try { localStorage.setItem(RUHE_KEY, t); } catch { /* egal */ } }
}
const nimmPlan = q => sollDa() && (!!ruhe || !(q.raw && Date.now() - q.at < ZU_ALT) && (q.fails > 0 || q.busy && Date.now() - q.tried > HAENGT || q.plan));
// Entscheidet für jede Quelle, ob die Antwort der MVG oder der Fahrplan angezeigt wird
function wahl() {
  const now = Date.now(), k = richtung(), A = S.back ? [...active(), later] : active();
  ruhe = pausen()[k]?.find(x => ruheVon(k, x) <= now && now < x.ab) ?? null;
  for (const q of alleAbf) { q.plan = A.includes(q) && nimmPlan(q); q.data = q.plan ? sollAbf(q) : q.raw; }
}
// Nach der letzten Verbindung: Sagt die MVG selbst, dass vor dem Morgen nichts mehr kommt, wird nicht weiter gefragt
function nachtKlar(first) {
  const now = Date.now(), k = richtung(), x = !ruhe && pausen()[k]?.find(x => x.letzte < now && now < x.letzte + NACH);
  if (!x || klar[k] === x.next || first && first.A.d < x.next - 30 * MIN) return;
  if (!(S.back ? [...active(), later] : active()).every(q => !q.plan && q.raw && q.sure && !q.fails && !q.old && q.at > x.letzte + MIN)) return;
  klar[k] = x.next; merkRuhe(); setTimeout(render);
}

// ---------- Bedienung und Takt ----------
$('walk').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  S.walk[walkId()] = Math.min(60, Math.max(0, (walk() ?? 0) + +b.dataset.d)); save(); render();
};
$('chg').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  S.change = Math.min(15, Math.max(1, S.change + +b.dataset.d)); save(); render();
};
$('conn').onclick = $('altR').onclick = e => { const b = e.target.closest('button'); if (!b) return;
  const k = b.dataset.k, y = b.getBoundingClientRect().top;
  openRow = k === openRow ? '' : k; render();
  scrollBy(0, (rowOf(k)?.getBoundingClientRect().top ?? y) - y);   // schließt darüber eine andere, springt nichts
};
$('dir').onclick = e => { const b = e.target.closest('button'); if (b) { S.dir = b.dataset.v; save(); render(); poll(); } };
$('way').onclick = e => { const b = e.target.closest('button'); if (b) { S.back = b.dataset.b === '1'; save(); render(); poll(); } };

// Die Fahrten haben Vorrang: Wetter und Müllabfuhr werden erst geladen, wenn die Verbindung dasteht, spätestens nach 3 Sekunden.
// Ausnahme: Fehlen die Mülltermine noch ganz, kommt die kleine Datei gleich nach den Abfragen der Abfahrten, sie liegt auf demselben Server wie die Seite.
let ab = performance.now(), da = false;
const fahrtenDa = () => da ||= performance.now() - ab > 3000 || !document.body.classList.contains('lade') && active().every(q => q.fails || q.plan || q.data && !q.old);
function poll(force) {
  if (document.hidden) return;                // im Hintergrund wird nichts geladen
  wxNext(); wahl();
  return Promise.all([...(ruhe ? [] : active().map(q => q.run(force))), S.back && !ruhe && later.run(force), (force || fahrtenDa()) && wx.run(force), (force || !fp.data || fahrtenDa()) && fp.run(), um() && (force || !umPlan().data || fahrtenDa()) && fpUm.run(), (force || !mu.data || fahrtenDa()) && mu.run(), (force || !ruhe || Date.now() - news.at > 15 * MIN) && news.run(force), force && altOn && askAlt(true), ...areas().map(a => a.q.run(force))]);
}
let lastRef = 0;
$('ref').onclick = async () => {
  if (Date.now() - lastRef < 5000) return;    // nicht öfter als alle 5 Sekunden
  lastRef = Date.now();
  $('ref').disabled = true; $('refT').textContent = 'Lädt …';
  await poll(true);
  $('ref').disabled = false; $('refT').textContent = 'Aktualisieren';
};
// Zurück aus dem Hintergrund oder über „Zurück“: alles außer dem Wetter, was älter als eine Minute ist, sofort neu laden.
// Bis die Antwort da ist, steht an den alten Zeiten ihr Stand und nicht „live“.
function wake() {
  if (document.hidden) return;
  const now = Date.now();
  for (const q of [bus, train, busHaar, later, ...Object.values(from), ...Object.values(dreiQ), news, ...AREAS.map(a => a.q), ...ALT.values()]) {
    if (q.data && now - q.at > MIN) q.old = true;
    if (now - (q.tried || 0) > MIN) q.next = 0;
  }
  ab = performance.now(); da = false;
  if (wx.fails && now - wx.tried > MIN) wx.next = 0;   // sonst bleibt es beim 15-Minuten-Takt
  poll(); render();
}
document.addEventListener('visibilitychange', wake);
addEventListener('pageshow', e => { if (e.persisted) wake(); });
addEventListener('online', () => { for (const q of [...alleAbf, wx, news, ...AREAS.map(a => a.q)]) if (q.fails) q.next = 0; ALT.clear(); poll(); render(); });
let last = -1;
setInterval(() => {
  if (document.hidden) return;
  if (minute(Date.now()) !== last || active().some(q => q.plan !== nimmPlan(q))) { last = minute(Date.now()); render(); }
  poll();
}, 1000);
poll(); render();                             // erst abfragen, dann zeichnen
})();
