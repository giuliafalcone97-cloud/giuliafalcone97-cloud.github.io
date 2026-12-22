/* I percorsi di Calcola percorso, dai dati di esempio: le linee di js/line-network.js, nei due
   versi. Nessuna UI: la disegna <route-planner>.

   I minuti sono di cammino e di viaggio, mai d'attesa: un'attesa è un numero che il servizio
   può non avere (U05), e sommarla lo farebbe sembrare certo. */

const TRIP_VALUES = {
  walkMetresPerMinute: 80,
  // Una strada è più lunga della linea retta.
  walkDetour: 1.25,
  // Fin dove ha senso andare a piedi a prendere un mezzo, o fino in fondo.
  walkToStopMetres: 800,
  walkAllMetres: 1200,
  maxRides: 3
};

const TRIP_HERE = "here";

/* I tratti da una fermata alla successiva, linea per linea, e dove sta ogni fermata. */
const TRIP_NETWORK = (() => {
  const rides = [];
  for (const { line, mode, stops, terminals } of LINE_NETWORK.values()) {
    stops.slice(1).forEach((b, i) => {
      const a = stops[i];
      const same = { line, mode, minutes: b.minutes - a.minutes, stops: 1 };
      rides.push({ ...same, from: a.name, to: b.name, towards: terminals[1] }, { ...same, from: b.name, to: a.name, towards: terminals[0] });
    });
  }
  const from = new Map();
  for (const ride of rides) from.set(ride.from, [...(from.get(ride.from) || []), ride]);
  return { places: linePlaces(), from };
})();

function tripWalk(a, b) {
  const metres = Math.hypot(a[0] - b[0], a[1] - b[1]);
  return { metres, minutes: Math.round((metres * TRIP_VALUES.walkDetour) / TRIP_VALUES.walkMetresPerMinute) };
}

function tripTotal(legs) {
  return {
    legs,
    minutes: legs.reduce((sum, leg) => sum + leg.minutes, 0),
    changes: Math.max(0, legs.filter((leg) => leg.line).length - 1)
  };
}

/* I percorsi fra due posti, dal più veloce. Un posto è il nome di una fermata, o "here", che
   vale le coordinate passate. Resta solo chi è più veloce, o ha meno cambi, di tutti gli altri. */
function planTrip(from, to, hereCoords) {
  const { places, from: ridesFrom } = TRIP_NETWORK;
  const here = hereCoords && cityFromCoords(hereCoords);
  // Verso "qui" si cerca al contrario e si gira il risultato: si scende e si finisce a piedi.
  const fromAt = from === TRIP_HERE ? here : places.get(from);
  const toAt = to === TRIP_HERE ? here : places.get(to);
  if (!fromAt || !toAt || from === to) return [];
  const around = (at, name) => {
    if (name !== TRIP_HERE) return [{ name, minutes: 0 }];
    const all = [...places].map(([n, p]) => ({ name: n, ...tripWalk(at, p) })).sort((a, b) => a.metres - b.metres);
    return all.filter((s, i) => i === 0 || s.metres <= TRIP_VALUES.walkToStopMetres);
  };
  const ends = new Map(around(toAt, to).map((e) => [e.name, e.minutes]));
  const found = [];
  // Chi arriva nello stesso punto, sulla stessa linea e con gli stessi mezzi, ma più tardi, non serve.
  const best = new Map();
  const go = (at, legs, seen) => {
    const ridden = legs.filter((l) => l.line);
    const last = legs[legs.length - 1];
    const spent = legs.reduce((sum, l) => sum + l.minutes, 0);
    const key = `${at}|${ridden.length}|${last?.line}|${last?.towards}`;
    if (best.get(key) <= spent) return;
    best.set(key, spent);
    if (ridden.length && ends.has(at)) {
      const walk = ends.get(at);
      found.push(tripTotal(walk ? [...legs, { from: at, to, minutes: walk }] : legs));
      return;
    }
    for (const ride of ridesFrom.get(at) || []) {
      if (seen.includes(ride.to)) continue;
      // Restare sullo stesso mezzo non è un cambio: il tratto si allunga.
      if (last && last.line === ride.line && last.towards === ride.towards) {
        const longer = { ...last, to: ride.to, minutes: last.minutes + ride.minutes, stops: last.stops + ride.stops };
        go(ride.to, [...legs.slice(0, -1), longer], [...seen, ride.to]);
        continue;
      }
      if (ridden.length === TRIP_VALUES.maxRides || ridden.some((l) => l.line === ride.line)) continue;
      go(ride.to, [...legs, ride], [...seen, ride.to]);
    }
  };
  for (const start of around(fromAt, from)) {
    go(start.name, start.minutes ? [{ from, to: start.name, minutes: start.minutes }] : [], [start.name]);
  }
  const walk = tripWalk(fromAt, toAt);
  if (walk.metres <= TRIP_VALUES.walkAllMetres) found.push(tripTotal([{ from, to, minutes: Math.max(1, walk.minutes) }]));
  found.sort((a, b) => a.minutes - b.minutes || a.changes - b.changes || a.legs.length - b.legs.length);
  const kept = [];
  for (const trip of found) if (!kept.some((k) => k.changes <= trip.changes)) kept.push(trip);
  return kept;
}

/* Un percorso con delle tappe in mezzo: il migliore di ogni pezzo, uno dopo l'altro. */
function planTrips(points, hereCoords) {
  if (points.length === 2) return planTrip(points[0], points[1], hereCoords);
  const pieces = points.slice(1).map((to, i) => planTrip(points[i], to, hereCoords)[0]);
  if (pieces.some((p) => !p)) return [];
  return [tripTotal(pieces.flatMap((p) => p.legs))];
}

// Verifica: da ogni fermata e da ogni posizione si arriva ovunque, e un percorso è una catena.
(function checkTrips() {
  const names = [...TRIP_NETWORK.places.keys()];
  const starts = [...MOCK_STOPS.map((s) => [s.name, null]), ...MOCK_POSITIONS.map((p) => [TRIP_HERE, p.coords])];
  for (const [from, coords] of starts) {
    for (const to of names) {
      if (from === to) continue;
      const trips = planTrip(from, to, coords);
      if (!trips.length) console.error(`trip-planner: nessun percorso da ${from} a ${to}`);
      for (const { legs } of trips) {
        // Da "qui" a una fermata che è già qui non c'è strada da fare, quindi nessun tratto.
        const broken = (from !== TRIP_HERE && legs[0].from !== from) || legs[legs.length - 1].to !== to || legs.some((l, i) => i && l.from !== legs[i - 1].to);
        if (broken) console.error(`trip-planner: il percorso da ${from} a ${to} ha un buco`);
      }
    }
  }
})();
