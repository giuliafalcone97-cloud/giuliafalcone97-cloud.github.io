/* <stop-map> — la mappa come terreno della scheda Cerca: instructions/style.md regola 1,
   dalla nota di moodboard/1, e la stessa cosa che fa l'app ATM in app-as-is/cerca-mappa/.

   È una città disegnata, non una mappa: somiglia a Milano e basta. Il disegno è di
   js/city-drawing.js, dai dati di data/map-drawing.js; Leaflet (js/vendor/leaflet/) ci mette
   lo spostamento, lo zoom e i segni. Non serve la rete.

   L'aspetto è quello di moodboard/15 (Waymo):
   · la zona che conta è a colori dentro un confine bianco irregolare, fuori la stessa città è
     velata di blu. La zona è il quartiere della fermata scelta, o quella che il percorso
     attraversa; da lontano, la città;
   · dove sei è un punto blu con il fascio, la fermata un punto nero con la sua etichetta bianca;
   · il percorso della linea è un nastro che da azzurro diventa blu scuro.
   Resta da moodboard/18 che la fermata scelta sta ferma nello stesso punto e si muove la mappa,
   e da moodboard/12 che ogni fermata porta i minuti, o il nome dove non c'è un tempo (U05).

   Il percorso si tocca: toccando il nastro, o l'etichetta della fermata, si apre la vista del
   percorso intero (`route-open`); lì si trascina il cursore lungo il nastro, o si usano le
   frecce, e si ferma sulle fermate che la linea farà. La freccia indietro la chiude
   (`route-close`).

   `show(stops, position, selectedId, arrival)` la riempie: `arrival` è la linea in cima, con la
   sua destinazione. Toccare una fermata lancia `stop-chosen`
   con il suo id.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const MAP_LABELS = {
  nearest: "Vai alla pensilina più vicina",
  fit: "Inquadra tutte le fermate",
  you: "Sei qui",
  sign: (code) => `Pensilina ${code}`,
  back: "Torna alla fermata",
  route: (line, destination) => `Linea ${line} per ${destination}`,
  openRoute: (line, destination) => `Apri il percorso della linea ${line} per ${destination}`,
  slider: "Fermate del percorso: trascina o usa le frecce",
  // I minuti sono di viaggio, non d'attesa: quella la dice solo la fermata (U05).
  ahead: (name, n, minutes) => `${name} · ${n === 1 ? "1 fermata" : `${n} fermate`} · ${minutes} min di viaggio`,
  start: (name) => `${name} · si parte da qui`
};

// Le pagine in html/ stanno un livello sotto la radice.
const MAP_CSS = `${location.pathname.includes("/html/") ? "../" : ""}js/vendor/leaflet/leaflet.css`;

const MAP_CLOSE_ZOOM = 16;
// "Vai alla pensilina più vicina" si avvicina di più: la pensilina si deve trovare a occhio.
const MAP_NEAR_ZOOM = 17.5;
// Il raggio, in metri, della zona che resta a colori intorno alla fermata scelta.
const MAP_FOCUS_METRES = 250;
// Da lontano la zona è la città intera, in metri dal suo centro.
const MAP_CITY_METRES = 3900;
// Quanto ci mette la mappa ad arrivare: misurato sui fotogrammi di moodboard/18.
const MAP_PAN_SECONDS = 0.4;
// Segno ed etichetta stanno sopra il punto e "Sei qui" sotto: sono i pixel che servono.
const MAP_PIN_LIFT = 8;
const MAP_PIN_FOOT = 38;

/* moodboard/12: ogni segno sulla mappa porta un'etichetta che si legge da sola. Per una
   fermata quello che conta è fra quanto passa il prossimo mezzo. Dove nessuna linea ha un
   tempo affidabile non si inventa un numero (U05, waiting-time-reliability-states) e
   l'etichetta porta il nome, che è sempre vero. */
function stopLabel(stop, arrival) {
  if (typeof waitingTimeState === "function") {
    // Con una linea davanti i minuti sono i suoi, come nel foglio: quelli di un'altra
    // smentirebbero la schermata.
    const minutes = (arrival ? [arrival] : stop.lines)
      .map((line) => waitingTimeState(line))
      .filter((state) => state.name === "time-available")
      .map((state) => state.minutes);
    if (minutes.length > 0) return `${Math.min(...minutes)} min`;
  }
  return stop.name;
}

/* nearestStop e metresBetween stanno in js/first-view.js: quale sia la fermata più vicina
   è una decisione sola, e la mappa la legge come la legge la schermata. */

class StopMap extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    this.build();
    // Le etichette portano dei tempi, e un tempo invecchia: senza questo la mappa direbbe
    // "8 min" mentre l'elenco ha già tolto quel numero (U05).
    this.clock = setInterval(() => this.drawMarks(), 1000);
    // Il foglio si apre e si chiude: il riquadro cambia misura e Leaflet va avvisato.
    this.watcher = new ResizeObserver(() => {
      if (!this.map) return;
      this.map.invalidateSize({ pan: false });
      if (!this.following) return;
      if (this.routeOpen) this.frameSoon();
      else this.frame(false);
    });
    this.watcher.observe(this);
  }

  disconnectedCallback() {
    clearInterval(this.clock);
    clearTimeout(this.framing);
    if (this.watcher) this.watcher.disconnect();
    if (this.map) this.map.remove();
  }

  build() {
    const style = this.styleTag();
    // Il foglio di stile di Leaflet non attraversa il confine dello shadow DOM: va
    // portato dentro, o la mappa esce dal suo riquadro.
    const leafletCss = document.createElement("link");
    leafletCss.rel = "stylesheet";
    leafletCss.href = MAP_CSS;

    const box = document.createElement("div");
    box.className = "map";

    const tools = document.createElement("div");
    tools.className = "tools";
    tools.append(
      this.tool(MAP_LABELS.nearest, "near", '<path d="M12 21.2c0-.1 6.7-6.2 6.7-10.8a6.7 6.7 0 1 0-13.4 0c0 4.6 6.7 10.7 6.7 10.8z"/><circle cx="12" cy="10.2" r="2.5"/>', () => this.goToNearest()),
      this.tool(MAP_LABELS.fit, "fit", '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>', () => this.fitAll())
    );

    const bar = document.createElement("div");
    bar.className = "bar";
    const back = this.tool(MAP_LABELS.back, "back", '<path d="M19 12H5M11 6l-6 6 6 6"/>', () => this.closeRoute());
    this.routeName = document.createElement("span");
    this.routeName.className = "bar__name";
    bar.append(back, this.routeName);

    this.shadowRoot.replaceChildren(style, leafletCss, box, bar, tools);
    this.box = box;

    this.map = L.map(box, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 12,
      zoomSnap: 0.5,
      maxZoom: 18,
      // I gesti restano quelli di una mappa: trascinare e pizzicare. La rotella no: la
      // pagina sotto deve poter scorrere senza che la mappa se la prenda.
      scrollWheelZoom: false
    });
    this.ground().addTo(this.map);
    // Il grigio è un livello che toglie il colore a quello che ha sotto, con un buco: sta fra
    // la città e i nastri. Il margine largo serve a non scoprirsi mentre la mappa scorre.
    // Margine largo: il velo non deve scoprirsi mentre la mappa scorre.
    this.map.createPane("outside").style.zIndex = 250;
    this.outside = L.svg({ pane: "outside", padding: 1 });
    this.veil = L.layerGroup().addTo(this.map);
    this.routeLayer = L.layerGroup().addTo(this.map);
    this.marks = L.layerGroup().addTo(this.map);
    this.map.setView([45.4642, 9.19], 12);
    this.map.on("zoomend", () => this.drawVeil());
    // L'etichetta del cursore si riposiziona rispetto ai bordi.
    this.map.on("moveend", () => { if (this.knob) this.drawKnob(); });
    // Chi trascina la mappa vuole guardare altrove: non la si riporta indietro.
    this.map.on("dragstart", () => { this.following = false; });
    if (this.stops) this.show(this.stops, this.position, this.selectedId);
  }

  /* La città, dipinta a riquadri solo dove serve. I colori sono token: una tela non legge il
     CSS, quindi glieli si passa. */
  ground() {
    const css = getComputedStyle(this);
    const token = (name) => css.getPropertyValue(name).trim();
    const colour = {
      ground: token("--map-ground"), block: token("--map-block"), building: token("--map-building"),
      road: token("--map-road"), halo: token("--map-halo"), edge: token("--map-edge"), park: token("--map-park"),
      parkInk: token("--map-park-ink"), water: token("--map-water"), ink: token("--map-ink"),
      font: token("--font-ui")
    };
    const Ground = L.GridLayer.extend({
      createTile(coords) {
        const size = this.getTileSize().x;
        const dense = Math.min(2, window.devicePixelRatio || 1);
        const tile = document.createElement("canvas");
        tile.width = tile.height = size * dense;
        const ctx = tile.getContext("2d");
        ctx.scale(dense, dense);
        const centre = this._map.project([CITY_LAT, CITY_LON], coords.z);
        drawCity(ctx, {
          left: coords.x * size - centre.x, top: coords.y * size - centre.y, size,
          scale: (256 * 2 ** coords.z) / (360 * CITY_M_LON), zoom: coords.z, colour
        });
        return tile;
      }
    });
    return new Ground();
  }

  tool(label, name, path, onClick) {
    const button = document.createElement("button");
    button.className = `tool tool--${name}`;
    button.type = "button";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
    button.addEventListener("click", onClick);
    return button;
  }

  show(stops, position, selectedId, arrival) {
    const before = this.selectedId;
    this.stops = stops || [];
    this.position = position || null;
    this.selectedId = selectedId || null;
    const key = arrival ? `${selectedId}|${arrival.line}|${arrival.destination}` : "";
    const newRoute = key !== this.routeKey;
    this.routeKey = key;
    this.arrival = arrival || null;
    if (newRoute) {
      this.route = this.chosen && arrival ? cityRoute(this.chosen, arrival) : null;
      this.step = 0;
      this.routeName.textContent = arrival ? MAP_LABELS.route(arrival.line, arrival.destination) : "";
    }
    if (!this.map) return;
    if (newRoute) this.drawRoute(true);
    if (newRoute && this.routeOpen) this.frame(this.moves());
    this.drawMarks(true);
    if (this.selectedId && this.selectedId !== before) {
      this.near = false;
      this.focusChosen(Boolean(before));
    }
  }

  /* Una linea intera, per il suo dettaglio: il nastro da un capolinea all'altro, con lo stesso
     cursore. Spostandolo lancia `route-step` con la fermata su cui si ferma. */
  showLine({ points, stops }) {
    const [first, ...rest] = stops;
    const [lat, lon] = cityToLatLng(first.at);
    this.wholeLine = { id: "line", name: first.name, coords: { lat, lon } };
    this.stops = [this.wholeLine];
    this.position = null;
    this.route = { points, stops: rest };
    this.step = 0;
    this.routeOpen = this.following = true;
    this.toggleAttribute("route", true);
    this.toggleAttribute("line", true);
    if (!this.map) return;
    // Una linea intera è più larga della città che si guarda di solito.
    this.map.setMinZoom(11);
    this.drawRoute(true);
    this.drawMarks(true);
    this.frameSoon();
  }

  labelOf(stop) {
    return stopLabel(stop, stop.id === this.selectedId ? this.arrival : null);
  }

  get chosen() {
    if (this.wholeLine) return this.wholeLine;
    return (this.stops || []).find((stop) => stop.id === this.selectedId) || null;
  }

  /* Quanta mappa è coperta in alto (la ricerca) e in basso (l'avviso): il segno sta al centro
     di quella che si vede, non di quella che c'è. */
  setInset(top, bottom) {
    if (top === this.insetTop && bottom === this.inset) return;
    this.insetTop = top;
    this.inset = bottom;
    if (this.map && this.following) this.frame(this.moves());
  }

  refocus() {
    this.near = false;
    if (this.map) this.focusChosen(true);
  }

  focusChosen(animate) {
    this.following = true;
    this.frame(animate && this.moves());
  }

  /* Il percorso si inquadra quando la mappa ha finito di cambiare altezza: farlo prima vorrebbe
     dire inquadrarlo in un riquadro che non c'è più. */
  frameSoon() {
    clearTimeout(this.framing);
    this.framing = setTimeout(() => this.frame(this.moves()), 90);
  }

  openRoute() {
    if (!this.route || this.routeOpen) return;
    this.routeOpen = true;
    this.toggleAttribute("route", true);
    this.following = true;
    this.drawRoute(false);
    this.drawMarks(true);
    this.frameSoon();
    this.tour();
    this.dispatchEvent(new CustomEvent("route-open", { bubbles: true }));
  }

  /* Aperto il percorso, il cursore lo corre una volta fino in fondo, per dare l'idea della
     strada, e torna alla fermata. Si ferma appena lo si tocca. */
  tour() {
    this.stopTour();
    if (!this.moves()) return;
    const last = this.route.stops.length;
    let k = 0;
    this.touring = setTimeout(() => {
      this.touring = setInterval(() => {
        k += 1;
        if (k > last) { this.stopTour(); this.stepTo(0); return; }
        this.stepTo(k);
      }, Math.max(90, 2400 / last));
    }, 500);
  }

  stopTour() {
    clearTimeout(this.touring);
    clearInterval(this.touring);
    this.touring = null;
  }

  closeRoute() {
    if (!this.routeOpen || this.wholeLine) return;
    this.routeOpen = false;
    this.stopTour();
    clearTimeout(this.framing);
    this.toggleAttribute("route", false);
    this.step = 0;
    this.drawRoute(false);
    this.drawMarks(true);
    this.focusChosen(true);
    this.dispatchEvent(new CustomEvent("route-close", { bubbles: true }));
  }

  frame(animate) {
    const stop = this.chosen;
    const height = this.map.getSize().y;
    if (!stop || !height) return;
    if (this.routeOpen && this.route) {
      this.map.fitBounds(L.latLngBounds(this.route.points.map(cityToLatLng)), {
        paddingTopLeft: [44, this.wholeLine ? 44 : 112], paddingBottomRight: [44, (this.inset || 0) + (this.wholeLine ? 40 : 72)], maxZoom: MAP_CLOSE_ZOOM, animate
      });
      return;
    }
    const seen = height - (this.inset || 0);
    const above = this.insetTop || 0;
    const y = Math.max(0, Math.min((above + seen) / 2 + MAP_PIN_LIFT, seen - MAP_PIN_FOOT));
    const zoom = this.near ? MAP_NEAR_ZOOM : MAP_CLOSE_ZOOM;
    const point = this.map.project([stop.coords.lat, stop.coords.lon], zoom).add([0, height / 2 - y]);
    const centre = this.map.unproject(point, zoom);
    if (this.map.getZoom() !== zoom) {
      if (animate) this.map.flyTo(centre, zoom, { duration: MAP_PAN_SECONDS });
      else this.map.setView(centre, zoom, { animate: false });
      return;
    }
    this.map.panTo(centre, animate ? { animate: true, duration: MAP_PAN_SECONDS } : { animate: false });
  }

  bounds() {
    const points = [
      ...this.stops.map((stop) => [stop.coords.lat, stop.coords.lon]),
      ...(this.position ? [[this.position.coords.lat, this.position.coords.lon]] : [])
    ];
    return points.length ? L.latLngBounds(points) : null;
  }

  /* Il pulsante: l'inquadratura va sul palo più vicino a dove sei. Sceglie per distanza e
     basta — non è la fermata su cui si apre la schermata, che è la stessa cosa solo
     perché così ha deciso l'owner (js/first-view.js). */
  goToNearest() {
    const stop = nearestStop(this.position, this.stops);
    if (!stop || !this.map) return;
    if (stop.id !== this.selectedId) {
      this.dispatchEvent(new CustomEvent("stop-chosen", { detail: { stopId: stop.id }, bubbles: true }));
    }
    this.near = true;
    this.focusChosen(true);
    // Il segno batte un colpo: la risposta si vede anche se la mappa era già lì.
    const dot = this.shadowRoot.querySelector(".pin--chosen .pin__dot");
    if (dot && this.moves()) dot.animate([{ scale: 1 }, { scale: 1.9 }, { scale: 1 }], { duration: 500, easing: "ease-out" });
  }

  fitAll() {
    const bounds = this.bounds();
    if (!bounds || !this.map) return;
    this.following = false;
    this.near = false;
    /* Lo spazio in più sta sopra per i comandi e sotto per la scheda dell'avviso: i segni
       stanno in mezzo, dove non li copre niente. */
    this.map.fitBounds(bounds, {
      paddingTopLeft: [48, (this.insetTop || 0) + 82],
      paddingBottomRight: [64, (this.inset || 0) + 10],
      animate: this.moves()
    });
  }

  moves() {
    return !matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* Il percorso della linea in cima: un nastro che da azzurro diventa blu scuro. Leaflet non sa
     fare una sfumatura lungo una linea, quindi è fatto di pezzi, ognuno del suo colore; entrano
     uno dopo l'altro, così si vede da che parte va. */
  drawRoute(enter) {
    this.routeLayer.clearLayers();
    this.knob = null;
    if (!this.route) return;
    const points = this.route.points.map(cityToLatLng);
    L.polyline(points, { className: "route__edge", weight: 11, interactive: false }).addTo(this.routeLayer);

    const n = Math.min(40, points.length - 1);
    for (let k = 0; k < n; k++) {
      const from = Math.floor((k * (points.length - 1)) / n);
      const to = Math.floor(((k + 1) * (points.length - 1)) / n);
      const piece = L.polyline(points.slice(from, to + 1), { className: "route__piece", weight: 6, interactive: false }).addTo(this.routeLayer);
      const el = piece.getElement();
      el.style.stroke = `color-mix(in srgb, var(--route-end) ${Math.round((100 * k) / (n - 1 || 1))}%, var(--route-start))`;
      if (enter && this.moves()) {
        el.style.animation = "route-in .16s ease-out both";
        el.style.animationDelay = `${k * 14}ms`;
      }
    }

    // Dalla posizione al palo si va a piedi: puntini, se c'è della strada da fare.
    if (this.position && metresBetween(this.position.coords, this.chosen.coords) > 20) {
      L.polyline([[this.position.coords.lat, this.position.coords.lon], points[0]], {
        className: "walk", weight: 5, dashArray: "0 10", interactive: false
      }).addTo(this.routeLayer);
    }

    if (this.routeOpen) {
      for (const stop of this.route.stops) {
        L.circleMarker(cityToLatLng(stop.at), { className: "stop-on-route", radius: 4.5, weight: 2.5, interactive: false }).addTo(this.routeLayer);
      }
    }

    // Una linea invisibile e larga sopra il nastro: è quella che si tocca.
    const hit = L.polyline(points, { className: "route__hit", weight: 34 }).addTo(this.routeLayer);
    const el = hit.getElement();
    L.DomEvent.disableClickPropagation(el);
    if (!this.routeOpen) {
      el.addEventListener("click", () => this.openRoute());
    } else {
      this.grab(el);
      this.drawKnob();
    }
  }

  /* Il cursore che corre sul nastro e si ferma sulle fermate. */
  drawKnob() {
    const places = [this.route.points[0], ...this.route.stops.map((s) => s.at)];
    const at = cityToLatLng(places[this.step]);
    const label = this.step === 0
      ? MAP_LABELS.start(this.chosen.name)
      : MAP_LABELS.ahead(this.route.stops[this.step - 1].name, this.step, this.route.stops[this.step - 1].minutes);
    if (!this.knob) {
      this.knob = L.marker(at, {
        keyboard: false,
        zIndexOffset: 2000,
        icon: L.divIcon({ className: "knob", html: '<span class="label label--knob"></span><span class="knob__dot"></span>', iconSize: [0, 0], iconAnchor: [0, 0] })
      }).addTo(this.routeLayer);
      const el = this.knob.getElement();
      el.tabIndex = 0;
      el.setAttribute("role", "slider");
      el.setAttribute("aria-label", MAP_LABELS.slider);
      el.setAttribute("aria-valuemin", "0");
      el.setAttribute("aria-valuemax", String(places.length - 1));
      el.addEventListener("keydown", (event) => {
        const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
        const to = event.key === "Home" ? 0 : event.key === "End" ? places.length - 1 : move ? this.step + move : null;
        this.stopTour();
        if (event.key === "Escape") this.closeRoute();
        if (to === null) return;
        event.preventDefault();
        event.stopPropagation();
        this.stepTo(to);
      });
      L.DomEvent.disableClickPropagation(el);
      this.grab(el);
    }
    const el = this.knob.getElement();
    this.knob.setLatLng(at);
    const text = el.querySelector(".label");
    text.textContent = label;
    el.setAttribute("aria-valuenow", String(this.step));
    el.setAttribute("aria-valuetext", label);
    // L'etichetta non esce dal telefono: se il cursore è vicino a un bordo, scivola di lato.
    const x = this.map.latLngToContainerPoint(at).x;
    const half = text.offsetWidth / 2 + 10;
    const shift = Math.max(half - x, 0) - Math.max(x + half - this.map.getSize().x, 0);
    text.style.setProperty("--shift", `${shift}px`);
  }

  stepTo(step) {
    const to = Math.max(0, Math.min(this.route.stops.length, step));
    if (to === this.step) return;
    this.step = to;
    this.drawKnob();
    this.dispatchEvent(new CustomEvent("route-step", { detail: { step: to }, bubbles: true }));
  }

  grab(el) {
    el.addEventListener("pointerdown", (event) => {
      this.stopTour();
      event.stopPropagation();
      event.preventDefault();
      this.map.dragging.disable();
      this.knob.getElement().focus({ preventScroll: true });
      const places = [this.route.points[0], ...this.route.stops.map((s) => s.at)];
      const follow = (e) => {
        const box = this.box.getBoundingClientRect();
        const finger = L.point(e.clientX - box.left, e.clientY - box.top);
        const away = places.map((p) => this.map.latLngToContainerPoint(cityToLatLng(p)).distanceTo(finger));
        this.stepTo(away.indexOf(Math.min(...away)));
      };
      const end = () => {
        removeEventListener("pointermove", follow);
        removeEventListener("pointerup", end);
        removeEventListener("pointercancel", end);
        this.map.dragging.enable();
      };
      addEventListener("pointermove", follow);
      addEventListener("pointerup", end);
      addEventListener("pointercancel", end);
      follow(event);
    });
  }

  /* moodboard/15: il confine della zona a colori, e fuori la stessa città velata di blu. */
  drawVeil() {
    const chosen = this.chosen;
    this.veil.clearLayers();
    if (!chosen) return;
    let ring;
    if (this.routeOpen && this.route) {
      // Guardando un percorso, la zona è quella che attraversa.
      const [x0, y0, x1, y1] = cityBox(this.route.points);
      ring = cityOutline([(x0 + x1) / 2, (y0 + y1) / 2], [(x1 - x0) * 0.62 + 420, (y1 - y0) * 0.62 + 420], 3);
    } else if (this.map.getZoom() < 14) {
      // Da lontano il quartiere è un puntino e resterebbe tutto velato: la zona è la città.
      ring = cityOutline([0, -100], [MAP_CITY_METRES, MAP_CITY_METRES], 3);
    } else {
      ring = cityOutline(cityFromCoords(chosen.coords), [MAP_FOCUS_METRES, MAP_FOCUS_METRES], chosen.name.length);
    }
    ring = ring.map(cityToLatLng);
    const world = [[85, -180], [85, 180], [-85, 180], [-85, -180]];
    const look = { interactive: false, pane: "outside", renderer: this.outside };
    L.polygon([world, ring], { ...look, className: "veil", stroke: false }).addTo(this.veil);
    L.polygon(ring, { ...look, className: "border", fill: false, weight: 5 }).addTo(this.veil);
  }

  drawMarks(force) {
    if (!this.map || !this.stops) return;
    const chosen = this.chosen;
    /* L'orologio batte ogni secondo ma le etichette cambiano di rado. Rifare i segni
       quando non è cambiato niente costerebbe il fuoco della tastiera, che si perderebbe
       una volta al secondo su chi sta navigando senza mouse. */
    const signature = this.wholeLine ? "line" : this.stops.map((stop) => `${stop.id}:${this.labelOf(stop)}`).join("|") + `#${this.selectedId}`;
    if (!force && signature === this.signature) return;
    this.signature = signature;

    // Rifacendo i segni si perde quello che aveva il fuoco: lo si ridà allo stesso.
    const focused = this.shadowRoot.activeElement?.dataset.stop;
    this.marks.clearLayers();
    this.drawVeil();

    // Dove sei: il punto blu, e il fascio verso la fermata quando c'è della strada da fare.
    if (this.position) {
      const [hx, hy] = cityFromCoords(this.position.coords);
      const [cx, cy] = chosen ? cityFromCoords(chosen.coords) : [hx, hy];
      const beam = Math.hypot(cx - hx, cy - hy) > 20 ? `<span class="here__beam" style="rotate:${Math.atan2(cx - hx, cy - hy)}rad"></span>` : "";
      L.marker([this.position.coords.lat, this.position.coords.lon], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: "here",
          html: `${beam}<span class="here__dot"></span><span class="label label--under">${MAP_LABELS.you}</span>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        })
      }).addTo(this.marks);
    }

    for (const stop of this.stops) {
      const isChosen = stop === chosen;
      // Guardando un percorso restano le sue fermate: le altre confonderebbero.
      if (this.routeOpen && !isChosen) continue;
      const wait = this.wholeLine ? stop.name : this.labelOf(stop);
      const name = document.createElement("span");
      // Il tempo porta la sua linea: "3 min" da solo, a una fermata con quattro linee, si
      // legge come il tempo di quella che cerchi (agent test 14/12/2026, task 2).
      const timed = this.arrival ? `${this.arrival.line} ${wait}` : wait;
      name.textContent = isChosen && wait !== stop.name ? `${stop.name} · ${timed}` : wait;
      const opens = isChosen && this.route;
      const arrow = opens ? '<svg class="label__go" viewBox="0 0 24 24" aria-hidden="true"><path d="m10 7 5 5-5 5"/></svg>' : "";
      const label = this.routeOpen ? "" : `<span class="label${isChosen ? " label--chosen" : ""}">${name.outerHTML}${arrow}</span>`;
      const mark = L.marker([stop.coords.lat, stop.coords.lon], {
        icon: L.divIcon({ className: "pin" + (isChosen ? " pin--chosen" : ""), html: `${label}<span class="pin__dot"></span>`, iconSize: [0, 0], iconAnchor: [0, 0] }),
        keyboard: true,
        riseOnHover: true,
        interactive: !this.routeOpen,
        zIndexOffset: isChosen ? 1000 : 0
      }).addTo(this.marks);
      const node = mark.getElement();
      node.dataset.stop = stop.id;
      if (this.routeOpen) continue;
      // La fermata già scelta apre il suo percorso; le altre si scelgono.
      mark.on("click", () => opens
        ? this.openRoute()
        : this.dispatchEvent(new CustomEvent("stop-chosen", { detail: { stopId: stop.id }, bubbles: true })));
      node.setAttribute("role", "button");
      node.setAttribute("aria-label", opens
        ? `${stop.name}. ${MAP_LABELS.openRoute(this.arrival.line, this.arrival.destination)}`
        : `${stop.name} · ${MAP_LABELS.sign(stop.code)}`);
      if (focused === stop.id) node.focus({ preventScroll: true });
    }
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: block; height: 100%; position: relative; }
      :host([hidden]) { display: none; }
      .map { height: 100%; background: var(--map-block); isolation: isolate; }
      .veil { fill: var(--map-outside); fill-opacity: .62; }
      .border { stroke: var(--card); stroke-linejoin: round; }

      .route__edge { stroke: var(--card); stroke-linecap: round; stroke-linejoin: round; }
      .route__piece { stroke-linecap: round; stroke-linejoin: round; }
      .route__hit { stroke: var(--card); stroke-opacity: 0; cursor: pointer; pointer-events: stroke; touch-action: none; }
      :host([route]) .route__hit { cursor: grab; }
      @keyframes route-in { from { opacity: 0; } to { opacity: 1; } }
      .walk { stroke: var(--route-start); stroke-linecap: round; }
      .stop-on-route { fill: var(--card); fill-opacity: 1; stroke: var(--route-end); }

      /* Un'etichetta sola per tutto quello che sta sulla mappa. */
      .label {
        position: absolute;
        left: 0;
        bottom: 14px;
        transform: translateX(calc(-50% + var(--shift, 0px)));
        display: var(--map-tools, flex);
        align-items: center;
        gap: var(--space-sm);
        white-space: nowrap;
        padding: 4px var(--space-md);
        border-radius: var(--radius-md);
        background: var(--card);
        color: var(--text);
        font-size: var(--text-size-small);
        font-weight: 600;
        box-shadow: 0 3px 12px rgba(0, 0, 0, .22);
      }
      .label--chosen { padding: 6px 6px 6px var(--space-md); border-radius: var(--radius-lg); }
      .label--under { bottom: auto; top: 16px; padding: 2px var(--space-sm); font-size: 11px; }
      .label--knob { bottom: 20px; background: var(--text); color: var(--card); }
      .label__go { width: 24px; height: 24px; border-radius: 50%; background: var(--line); fill: none; stroke: var(--text); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }

      .pin { cursor: pointer; }
      .pin__dot {
        position: absolute; left: -7px; top: -7px; width: 14px; height: 14px;
        border-radius: 50%; background: var(--muted); border: 3px solid var(--card);
        box-shadow: 0 1px 4px rgba(0, 0, 0, .3);
      }
      .pin--chosen .pin__dot { left: -8px; top: -8px; width: 16px; height: 16px; background: var(--text); border-width: 2px; }
      .pin:focus-visible { outline: none; }
      .pin:focus-visible .label { outline: 2px solid var(--text); outline-offset: 2px; }

      .here__dot {
        position: absolute; left: -12px; top: -12px; width: 24px; height: 24px;
        border-radius: 50%; background: var(--here-dot); border: 4px solid var(--card);
        box-shadow: 0 2px 8px rgba(0, 0, 0, .25);
      }
      .here__beam {
        position: absolute; left: -30px; top: -56px; width: 60px; height: 56px; transform-origin: 50% 100%;
        background: linear-gradient(to top, var(--here-dot), transparent); opacity: .45;
        clip-path: polygon(50% 100%, 0 0, 100% 0);
      }

      .knob { cursor: grab; touch-action: none; }
      .knob:focus { outline: none; }
      .knob__dot {
        position: absolute; left: -13px; top: -13px; width: 26px; height: 26px;
        border-radius: 50%; background: var(--card); border: 7px solid var(--route-end);
        box-shadow: 0 2px 10px rgba(0, 0, 0, .35);
      }
      .knob:focus-visible .knob__dot { outline: var(--focus-ring); outline-offset: 2px; }

      /* La vista del percorso: indietro e nome della linea, al posto della ricerca. */
      .bar { position: absolute; left: 12px; top: 12px; right: 12px; z-index: 600; display: none; align-items: center; gap: var(--space-sm); pointer-events: none; }
      :host([route]) .bar { display: var(--map-tools, flex); }
      .bar > * { pointer-events: auto; }
      .bar__name { padding: var(--space-sm) var(--space-lg); border-radius: 999px; background: var(--card); font-weight: 700; box-shadow: 0 3px 12px rgba(0, 0, 0, .18);
                   min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      :host([route]) .tools, :host([line]) .bar { display: none; }

      /* I comandi stanno in alto a destra: è il posto che hanno in moodboard/12 e
         moodboard/15, e il basso della mappa è dove arriva il foglio. */
      /* Con il foglio tutto su resta una striscia di mappa alta 72px: i pulsanti non ci
         stanno e finirebbero sopra la testata. Chi li spegne è la pagina, attraverso un
         token — le proprietà personalizzate attraversano lo shadow DOM, le classi no. */
      .tools {
        display: var(--map-tools, grid);
        position: absolute;
        right: 12px;
        /* Sotto la ricerca, che occupa la fascia in alto. */
        top: 72px;
        z-index: 600;
        gap: var(--space-sm);
      }
      .tool {
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        background: var(--card);
        color: var(--text);
        flex: none;
        border: 0;
        border-radius: 50%;
        box-shadow: 0 3px 12px rgba(0, 0, 0, .2);
        cursor: pointer;
      }
      .tool svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8;
                  stroke-linecap: round; stroke-linejoin: round; }
      .tool--near svg circle { fill: none; }
    `;
    return style;
  }
}

/* Verifica: con una mappa vera le coordinate finte devono cadere dove dicono di cadere,
   o le fermate si vedrebbero in mezzo al nulla. Il riquadro è Milano e il suo intorno. */
(function checkMap() {
  if (typeof MOCK_STOPS === "undefined" || typeof MOCK_POSITIONS === "undefined") return;
  const milan = { lat: [45.35, 45.57], lon: [9.02, 9.33] };
  for (const stop of MOCK_STOPS) {
    const { lat, lon } = stop.coords;
    if (lat < milan.lat[0] || lat > milan.lat[1] || lon < milan.lon[0] || lon > milan.lon[1]) {
      console.error(`stop-map: la fermata "${stop.id}" non cade dentro Milano`);
    }
  }
  for (const position of MOCK_POSITIONS) {
    if (!MOCK_STOPS.includes(nearestStop(position, MOCK_STOPS))) {
      console.error(`stop-map: da "${position.id}" il palo più vicino non è una fermata nota`);
    }
  }
})();

customElements.define("stop-map", StopMap);
