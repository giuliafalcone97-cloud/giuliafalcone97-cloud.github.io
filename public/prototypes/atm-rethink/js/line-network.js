/* La rete: una linea, le sue fermate in ordine, i suoi capolinea. Un posto solo per il dettaglio
   di una linea, i percorsi, la ricerca e i minuti lungo il nastro della mappa, così non possono
   dire cose diverse. Nessuna UI. Legge data/line-stops.js, data/network-lines.js e
   data/stops-and-arrivals.js. */

const LINE_NETWORK = new Map(Object.entries(MOCK_LINE_STOPS).map(([line, stops]) => {
  const known = MOCK_NETWORK_LINES.find((n) => n.line === line);
  const seen = MOCK_STOPS.flatMap((s) => s.lines).find((l) => l.line === line);
  return [line, {
    line,
    mode: known ? known.mode : seen.mode,
    stops,
    // I due capolinea, nell'ordine delle fermate. Il nome della rete può tenere due rami insieme.
    terminals: known ? known.directions : [stops[0].name, stops[stops.length - 1].name]
  }];
}));

/* Le fermate nel verso di un capolinea (0 o 1), con i minuti da dove si parte. */
function lineStopsTowards(line, end) {
  const { stops } = LINE_NETWORK.get(line);
  const along = end === 1 ? stops : [...stops].reverse();
  return along.map((s) => ({ ...s, minutes: Math.abs(s.minutes - along[0].minutes) }));
}

function lineMinutes(line, from, to) {
  const { stops } = LINE_NETWORK.get(line);
  const at = (name) => stops.find((s) => s.name === name)?.minutes;
  return Math.abs(at(from) - at(to));
}

/* Le linee che passano da un posto, per nome. */
function linesAt(name) {
  return [...LINE_NETWORK.values()].filter((entry) => entry.stops.some((s) => s.name === name));
}

/* "Metro M3 e tram 9 e 12": le linee raccolte per mezzo, a parole. Il numero da solo non dice
   che il 9 è un tram. */
const LINE_MODE_WORDS = { metro: "metro", tram: "tram", bus: "bus" };
function linesInWords(lines) {
  const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} e ${list.at(-1)}` : list[0]);
  const byMode = new Map();
  for (const line of lines) {
    const mode = LINE_NETWORK.get(line)?.mode;
    byMode.set(mode, [...(byMode.get(mode) || []), line]);
  }
  const said = and([...byMode].map(([mode, list]) => `${LINE_MODE_WORDS[mode] || ""} ${and(list)}`.trim()));
  return said[0].toUpperCase() + said.slice(1);
}

function lineTrouble(line) {
  return typeof MOCK_DISRUPTIONS === "undefined" ? [] : MOCK_DISRUPTIONS.filter((d) => d.inForce && d.lines.includes(line));
}

/* Dove sta ogni fermata nella città disegnata: dove dice data/line-stops.js, se no dove sta il
   suo palo, se no dove la mette il disegno. Serve js/city-drawing.js. */
function linePlaces() {
  const places = new Map();
  const put = (name, at) => { if (!places.has(name)) places.set(name, at); };
  for (const { stops } of LINE_NETWORK.values()) for (const s of stops) if (s.at) put(s.name, s.at);
  for (const s of MOCK_STOPS) put(s.name, cityFromCoords(s.coords));
  for (const s of MOCK_STOPS) for (const a of s.lines) for (const r of cityRoute(s, a).stops) put(r.name, r.at);
  return places;
}

// Verifica: le linee a parole.
if (LINE_NETWORK.has("M3") && LINE_NETWORK.has("9") && LINE_NETWORK.has("12") && linesInWords(["M3", "9", "12"]) !== "Metro M3 e tram 9 e 12") {
  console.error("js/line-network.js: linesInWords non raccoglie le linee per mezzo");
}

// Verifica: i minuti crescono, e quello che una fermata dichiara è sulla linea che dichiara.
(function checkNetwork() {
  for (const { line, stops } of LINE_NETWORK.values()) {
    if (stops.some((s, i) => i && s.minutes <= stops[i - 1].minutes)) console.error(`data/line-stops.js: i minuti della ${line} non crescono`);
  }
  for (const stop of MOCK_STOPS) {
    for (const { line, destination } of stop.lines) {
      const entry = LINE_NETWORK.get(line);
      if (!entry?.stops.some((s) => s.name === stop.name)) console.error(`data/line-stops.js: la ${line} non passa da ${stop.name}`);
      else if (!entry.terminals.includes(destination)) console.error(`data/line-stops.js: ${destination} non è un capolinea della ${line}`);
    }
  }
})();
