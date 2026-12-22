/* Il disegno della città: trasforma data/map-drawing.js in forme e le dipinge su una tela.
   Nessuna interfaccia qui — <stop-map> decide quando e dove disegnare — quindi sta in js/.

   Gli isolati sono una ragnatela attorno al centro, come la pianta di Milano, piegata da
   un'onda perché non sembri fatta col compasso. Il caso è seminato: stessa città ogni volta. */

const CITY_LAT = MOCK_MAP_DRAWING.origin.lat;
const CITY_LON = MOCK_MAP_DRAWING.origin.lon;
const CITY_M_LAT = 111320;
const CITY_M_LON = CITY_M_LAT * Math.cos((CITY_LAT * Math.PI) / 180);

function cityFromCoords({ lat, lon }) {
  return [(lon - CITY_LON) * CITY_M_LON, (lat - CITY_LAT) * CITY_M_LAT];
}
function cityToLatLng([x, y]) {
  return [CITY_LAT + y / CITY_M_LAT, CITY_LON + x / CITY_M_LON];
}

/* Una curva morbida che passa per tutti i punti (Catmull-Rom). */
function citySmooth(points, closed) {
  const at = (i) => closed ? points[(i + points.length) % points.length] : points[Math.max(0, Math.min(points.length - 1, i))];
  const out = [];
  for (let i = 0; i < (closed ? points.length : points.length - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < 10; s++) {
      const t = s / 10;
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
  }
  out.push(closed ? out[0] : points[points.length - 1]);
  return out;
}

function cityChance(a, b, c) {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

function cityWarp(x, y) {
  return [x + 34 * Math.sin(y / 270) + 20 * Math.sin(x / 190 + 1), y + 34 * Math.sin(x / 310 + 2) + 18 * Math.sin(y / 170)];
}

/* Isolati ed edifici: anelli di 84 metri, ognuno diviso in pezzi lunghi circa 110. */
function cityBlocks() {
  const blocks = [];
  for (let ring = 0, r = 90; r < 4700; ring++, r += 84) {
    const n = Math.max(8, Math.round((2 * Math.PI * r) / 112));
    for (let k = 0; k < n; k++) {
      const turn = (2 * Math.PI) / n;
      const gap = 11 / (r + 40);
      const a0 = k * turn + cityChance(ring, 3, 1) + gap / 2;
      const a1 = a0 + turn - gap;
      // Un punto dell'isolato: u lungo l'arco, v verso l'esterno, tutti e due da 0 a 1.
      const at = (u, v) => {
        const a = a0 + (a1 - a0) * u;
        const d = r + 73 * v;
        return cityWarp(d * Math.cos(a), d * Math.sin(a));
      };
      const quad = (u0, v0, u1, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
      const block = { shape: quad(0, 0, 1, 1), buildings: [] };
      const parts = 2 + Math.floor(cityChance(ring, k, 7) * 2);
      for (let p = 0; p < parts; p++) {
        for (const side of [0, 1]) {
          if (cityChance(ring * 3 + side, k, p + 11) < 0.16) continue;
          const u0 = 0.06 + (0.88 * p) / parts;
          const u1 = u0 + 0.88 / parts - 0.04;
          const deep = 0.22 + 0.2 * cityChance(ring, k * 5 + p, side + 19);
          block.buildings.push(side ? quad(u0, 0.94 - deep, u1, 0.94) : quad(u0, 0.07, u1, 0.07 + deep));
        }
      }
      blocks.push(block);
    }
  }
  return blocks;
}

function cityBox(points, margin = 0) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [Math.min(...xs) - margin, Math.min(...ys) - margin, Math.max(...xs) + margin, Math.max(...ys) + margin];
}
function cityTouches(a, b) {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

const CITY = (() => {
  const d = MOCK_MAP_DRAWING;
  const point = (p) => typeof p === "string" ? cityFromCoords(MOCK_STOPS.find((s) => s.id === p).coords) : p;
  const roads = d.roads.map((r) => ({ ...r, line: citySmooth(r.points.map(point), r.closed) }));
  const water = d.water.map((w) => ({ ...w, line: citySmooth(w.points) }));
  const parks = d.parks.map((p, i) => ({
    ...p,
    shape: Array.from({ length: 28 }, (_, k) => {
      const a = (k / 28) * 2 * Math.PI;
      const wob = 0.86 + 0.16 * Math.sin(3 * a + i) + 0.06 * Math.sin(7 * a);
      return [p.at[0] + p.size[0] * wob * Math.cos(a), p.at[1] + p.size[1] * wob * Math.sin(a)];
    })
  }));
  const blocks = cityBlocks().map((b) => ({ ...b, box: cityBox(b.shape) }));
  for (const list of [roads, water]) for (const r of list) r.box = cityBox(r.line, r.width);
  for (const p of parks) p.box = cityBox(p.shape);
  const names = d.streetNames.map((n) => {
    const { line, width } = roads.find((r) => r.id === n.road);
    let i = 0;
    line.forEach((p, k) => { if (Math.hypot(p[0] - n.near[0], p[1] - n.near[1]) < Math.hypot(line[i][0] - n.near[0], line[i][1] - n.near[1])) i = k; });
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    let angle = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (angle > Math.PI / 2) angle -= Math.PI;
    if (angle < -Math.PI / 2) angle += Math.PI;
    return { ...n, at: line[i], angle, width };
  });
  return { roads, water, parks, blocks, names, railway: citySmooth(d.railway) };
})();

/* Dipinge il pezzo di città che cade in una tela quadrata di `size` pixel: `left` e `top`
   sono il suo angolo in pixel dal centro della città, `scale` i pixel per metro. */
function drawCity(ctx, { left, top, size, scale, zoom, colour }) {
  const X = (p) => p[0] * scale - left;
  const Y = (p) => -p[1] * scale - top;
  const pad = 140 / scale; // i nomi sbordano dalla loro tela: li disegna anche la vicina
  const box = [left / scale - pad, -(top + size) / scale - pad, (left + size) / scale + pad, -top / scale + pad];
  const path = (points, close) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))));
    if (close) ctx.closePath();
  };
  const stroke = (points, width, style) => {
    path(points);
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.stroke();
  };
  ctx.lineJoin = ctx.lineCap = "round";

  ctx.fillStyle = zoom >= 13 ? colour.ground : colour.block;
  ctx.fillRect(0, 0, size, size);

  if (zoom >= 13) {
    const near = CITY.blocks.filter((b) => cityTouches(b.box, box));
    ctx.fillStyle = colour.block;
    for (const b of near) { path(b.shape, true); ctx.fill(); }
    if (zoom >= 16) {
      ctx.fillStyle = colour.building;
      for (const b of near) for (const shape of b.buildings) { path(shape, true); ctx.fill(); }
    }
  }

  ctx.fillStyle = colour.park;
  for (const p of CITY.parks) if (cityTouches(p.box, box)) { path(p.shape, true); ctx.fill(); }
  for (const w of CITY.water) if (cityTouches(w.box, box)) stroke(w.line, Math.max(2, w.width * scale), colour.water);
  stroke(CITY.railway, Math.max(1, 5 * scale), colour.edge);

  // Le strade principali sono linee piene di un solo colore, senza bordo: moodboard/15.
  const roads = CITY.roads.filter((r) => cityTouches(r.box, box));
  for (const r of roads) stroke(r.line, Math.max(2.5, r.width * scale * 0.55), colour.road);

  // I nomi, con un contorno chiaro; quelli delle vie stanno accanto alla strada, perché sopra
  // ci corre il nastro della linea.
  const write = (text, at, font, style, angle = 0, dy = 0) => {
    ctx.save();
    ctx.translate(X(at), Y(at));
    ctx.rotate(angle);
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = colour.halo;
    ctx.strokeText(text, 0, dy);
    ctx.fillStyle = style;
    ctx.fillText(text, 0, dy);
    ctx.restore();
  };
  const inside = (at) => cityTouches([at[0], at[1], at[0], at[1]], box);
  if (zoom <= 13) write(MOCK_MAP_DRAWING.city, [-700, 420], `500 26px ${colour.font}`, colour.ink);
  if (zoom >= 13 && zoom <= 15) {
    ctx.letterSpacing = "1px";
    for (const d of MOCK_MAP_DRAWING.districts) if (inside(d.at)) write(d.text.toUpperCase(), d.at, `500 11px ${colour.font}`, colour.ink);
    ctx.letterSpacing = "0px";
  }
  if (zoom >= 15) {
    for (const n of CITY.names) if (inside(n.at)) write(n.text, n.at, `500 11px ${colour.font}`, colour.ink, n.angle, -(n.width * scale) / 2 - 9);
    // Un'aiuola più piccola del suo nome lo lascerebbe cadere sulla strada.
    for (const p of CITY.parks) if (p.size[0] >= 60 && inside(p.at)) write(p.name, p.at, `500 11px ${colour.font}`, colour.parkInk);
  }
  if (zoom >= 16) {
    for (const p of MOCK_MAP_DRAWING.places) {
      if (!inside(p.at)) continue;
      ctx.beginPath();
      ctx.arc(X(p.at), Y(p.at), 8, 0, 7);
      ctx.fillStyle = colour.halo;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(X(p.at), Y(p.at), 3.5, 0, 7);
      ctx.fillStyle = colour.ink;
      ctx.fill();
      write(p.text, p.at, `600 11px ${colour.font}`, colour.ink, 0, 17);
    }
  }
}

/* Il percorso di una linea da una fermata: i punti lungo la strada e le fermate che seguono,
   ognuna con la sua distanza in metri da dove si parte. Null se non è disegnato. */
function cityRoute(stop, arrival) {
  const route = MOCK_MAP_DRAWING.routes[`${stop.id}|${arrival.line}|${arrival.destination}`];
  if (!route) return null;
  const road = CITY.roads.find((r) => r.id === route.road);
  const here = cityFromCoords(stop.coords);
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const line = road.closed ? road.line.slice(0, -1) : road.line;
  let i = line.reduce((best, p, k) => (gap(p, here) < gap(line[best], here) ? k : best), 0);
  const wanted = route.stops.length * route.step;
  const points = [line[i]];
  const metres = [0];
  while (metres[metres.length - 1] < wanted) {
    i += route.dir;
    if (road.closed) i = (i + line.length) % line.length;
    if (!line[i]) break;
    metres.push(metres[metres.length - 1] + gap(line[i], points[points.length - 1]));
    points.push(line[i]);
  }
  const length = metres[metres.length - 1];
  const stops = route.stops.map((name, k) => {
    // Una fermata che il prototipo conosce sta dove sta davvero.
    const known = MOCK_STOPS.find((s) => s.name === name);
    const at = known && cityFromCoords(known.coords);
    const near = at && points.reduce((best, p, n) => (gap(p, at) < gap(points[best], at) ? n : best), 0);
    const d = near ? metres[near] : (length * (k + 1)) / route.stops.length;
    const n = Math.max(1, metres.findIndex((m) => m >= d - 0.01));
    const t = (d - metres[n - 1]) / (metres[n] - metres[n - 1]);
    return { name, metres: d, minutes: lineMinutes(arrival.line, stop.name, name), at: [0, 1].map((x) => points[n - 1][x] + (points[n][x] - points[n - 1][x]) * t) };
  });
  return { points, stops };
}

/* Il disegno di una linea intera: una curva che passa per le sue fermate. */
function cityLine(stops, places) {
  const on = stops.map((s) => ({ ...s, at: places.get(s.name) }));
  return { points: citySmooth(on.map((s) => s.at)), stops: on };
}

/* Il contorno della zona a fuoco: un giro irregolare, come un confine. I raggi sono due, uno
   verso est e uno verso nord. */
function cityOutline(centre, [rx, ry], seed) {
  return Array.from({ length: 44 }, (_, k) => {
    const a = (k / 44) * 2 * Math.PI;
    const r = (0.88 + 0.16 * cityChance(k, seed, 5) + 0.06 * Math.sin(3 * a + seed));
    return [centre[0] + rx * r * Math.cos(a), centre[1] + ry * r * Math.sin(a)];
  });
}

// Verifica: ogni linea di ogni fermata ha un percorso che parte dal suo palo e le cui fermate
// si susseguono, o il nastro sulla mappa direbbe una cosa diversa dall'elenco.
(function checkCity() {
  for (const stop of MOCK_STOPS) {
    const here = cityFromCoords(stop.coords);
    for (const arrival of stop.lines) {
      const route = cityRoute(stop, arrival);
      const name = `${stop.id} / ${arrival.line} per ${arrival.destination}`;
      if (!route) { console.error(`data/map-drawing.js: manca il percorso di ${name}`); continue; }
      if (Math.hypot(route.points[0][0] - here[0], route.points[0][1] - here[1]) > 1) console.error(`data/map-drawing.js: il percorso di ${name} non parte dalla fermata`);
      if (route.stops.some((s, k) => k && s.metres <= route.stops[k - 1].metres)) console.error(`data/map-drawing.js: le fermate di ${name} non sono in ordine`);
      if (route.stops.some((s, k) => !(s.minutes > (k ? route.stops[k - 1].minutes : 0)))) console.error(`data/map-drawing.js: i minuti di ${name} non crescono`);
    }
  }
})();
