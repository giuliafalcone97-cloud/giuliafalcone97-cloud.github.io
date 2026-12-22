/* The context-aware first view — U03 and U10 of
   knowledge-base/specs/context-aware-first-view.md.

   Decides what the service opens on: the arrivals of the stop the person uses (U02/U03),
   or the ticket, when they are walking up to a station (U10). It decides only; the screen
   is rendered elsewhere. Global logic, no UI, so it lives in js/ and not in a component.

   The four numbers below are the spec's *Values set here*: decisions taken when writing
   it, not research findings. The first usability test is what calibrates them, and this
   is the one place to change them. */

const FIRST_VIEW_VALUES = {
  approachingStationMetres: 300,
  recentDays: 30,
  usesThatMakeItUsual: 3
};

const RECENT_MINUTES = FIRST_VIEW_VALUES.recentDays * 24 * 60;

function metresBetween(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function recentUses(profile, stopId) {
  return profile.uses.filter((u) => u.stopId === stopId && u.minutesAgo <= RECENT_MINUTES);
}

/* La fermata su cui si apre: la più vicina a dove sei, qualunque sia. Decisione
   dell'owner del 30/11/2026, al posto di U03 (una fermata entro 150 m e usata almeno tre
   volte in 30 giorni): chi è alla fermata vuole quella fermata, anche la prima volta.
   Vive qui e non dentro <stop-map> perché è una decisione, non un disegno: la mappa la
   legge per sapere dove inquadrare, la schermata per sapere cosa aprire. */
function nearestStop(position, stops) {
  if (!position || !stops || stops.length === 0) return null;
  let best = null;
  for (const stop of stops) {
    const metres = metresBetween(position.coords, stop.coords);
    if (!best || metres < best.metres) best = { stop, metres };
  }
  return best.stop;
}

/* U03 — the line that comes first at that stop: taken often enough from there.
   Tie-break: most recently used, then the more often used. Returns one line or null. */
function usualLineAt(profile, stopId) {
  const uses = recentUses(profile, stopId);
  const lines = [...new Set(uses.map((u) => u.line))]
    .filter((line) => line !== null)
    .map((line) => {
      const ofLine = uses.filter((u) => u.line === line);
      return { line, count: ofLine.length, lastUsed: Math.min(...ofLine.map((u) => u.minutesAgo)) };
    })
    .filter((l) => l.count >= FIRST_VIEW_VALUES.usesThatMakeItUsual);

  if (lines.length === 0) return null;
  lines.sort((a, b) => a.lastUsed - b.lastUsed || b.count - a.count);
  return lines[0].line;
}

/* U01's last clause: selecting a stop counts as a use of it, and feeds this history —
   otherwise a stop chosen every morning would never become the first view. The selection
   names no line, so it makes the stop usual without making any line usual. */
function recordStopUse(profile, stopId) {
  profile.uses.unshift({ stopId, line: null, minutesAgo: 0 });
}

/* U10 — the person is walking up to a station: the station they are closest to, or null. */
function stationApproached(position, stations) {
  let nearest = null;
  for (const station of stations) {
    for (const entrance of station.entrances) {
      const metres = metresBetween(position.coords, entrance.coords);
      if (metres <= FIRST_VIEW_VALUES.approachingStationMetres && (!nearest || metres < nearest.metres)) {
        nearest = { station, metres };
      }
    }
  }
  return nearest ? nearest.station : null;
}

/* The whole decision, recomputed at every opening: nothing is kept from the last one.
   Precedence (the spec): near a stop and a station at once, the ticket comes first and the
   arrivals stay one step away. */
function firstView(position, stops, stations, profile) {
  const stop = nearestStop(position, stops);
  return {
    station: stationApproached(position, stations),
    stop,
    firstLine: stop ? usualLineAt(profile, stop.id) : null
  };
}

// Self-check: the decision has to be total and single-valued — one stop or none, one first
// line or none, for every position the prototype can be in, and no use of a stop that the
// stops file does not have.
(function checkFirstView() {
  // La Home carica il profilo e le fermate ma non le posizioni: lì non c'è niente da
  // controllare, e pretenderle fermerebbe la pagina.
  if (typeof MOCK_POSITIONS === "undefined" || typeof MOCK_STATIONS === "undefined") return;
  for (const use of MOCK_PROFILE.uses) {
    if (!MOCK_STOPS.some((s) => s.id === use.stopId)) {
      console.error(`data/commuter-profile.js: la fermata "${use.stopId}" non esiste in data/stops-and-arrivals.js`);
    }
  }
  for (const stop of MOCK_STOPS) {
    if (!stop.coords) console.error(`data/stops-and-arrivals.js: la fermata "${stop.id}" non ha coordinate`);
  }
  for (const position of MOCK_POSITIONS) {
    // La fermata più vicina può non avere nessuna linea abituale: è il caso normale di
    // una fermata dove non sei mai stato.
    const view = firstView(position, MOCK_STOPS, MOCK_STATIONS, MOCK_PROFILE);
    if (view.stop && !MOCK_STOPS.includes(view.stop)) {
      console.error(`js/first-view.js: da "${position.id}" la fermata più vicina non è una fermata nota`);
    }
  }
})();
