/* <route-planner> — Calcola percorso, dell'app ATM: la struttura viene dall'audit in
   app-as-is/2026-11-24-observation-atm-app-information-architecture.md (campi Da e A, scambio,
   percorsi recenti, percorsi disponibili). Deciso dall'owner il 01/12/2026.

   Da moodboard/16: partenza e arrivo stanno in un riquadro solo, uniti da un segno; il "+"
   accanto aggiunge una tappa dentro il percorso; il campo è già attivo e l'elenco sotto cambia
   mentre si scrive.

   Attributi: `from` (nome della fermata di partenza; senza, la posizione attuale) e `position`
   (id di data/positions.js). Le proposte arrivano da js/trip-planner.js.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const PLANNER_LABELS = {
  here: "Posizione attuale",
  field: (i, n) => (i === 0 ? "Da" : i === n - 1 ? "A" : `Tappa ${i}`),
  empty: (i, n) => (i === 0 ? "Scegli la partenza" : i === n - 1 ? "Scegli la destinazione" : "Scegli una tappa"),
  clear: (name) => `Svuota ${name}`,
  drop: (name) => `Togli ${name}`,
  add: "Aggiungi una tappa",
  swap: "Inverti il percorso",
  recents: "Percorsi recenti",
  recent: (from, to) => `${from} – ${to}`,
  forget: (route) => `Togli ${route} dai recenti`,
  stops: "Fermate",
  cancel: "Annulla",
  nothing: "Nessuna fermata con questo nome.",
  results: "Percorsi disponibili",
  order: "Ordina",
  orders: { fast: "Più veloce", few: "Pochi cambi" },
  noRoute: "Nessun percorso fra questi posti.",
  same: "Due punti di fila sono lo stesso posto: cambiane uno.",
  minutes: (n) => `${n} min`,
  noWaits: "I tempi non includono l'attesa alla fermata.",
  changes: (n) => (n === 1 ? "1 cambio" : `${n} cambi`),
  walkOnly: "A piedi",
  walk: (to) => `A piedi fino a ${to}`,
  towards: (place) => `per ${place}`,
  ride: (from, to, n) => `Da ${from} a ${to} · ${n === 1 ? "1 fermata" : `${n} fermate`}`
};

// Partenza, arrivo e al massimo tre tappe in mezzo: oltre, il riquadro mangia lo schermo.
const PLANNER_MAX_POINTS = 5;

const PLANNER_ICONS = {
  x: '<path d="M7 7l10 10M17 7 7 17"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  swap: '<path d="M8 4v15M4.5 7.5 8 4l3.5 3.5M16 20V5M12.5 16.5 16 20l3.5-3.5"/>',
  here: '<path d="M20 4 4 11l7 2 2 7z"/>',
  stop: '<path d="M12 21c0-.1 6.5-6.1 6.5-10.6a6.5 6.5 0 1 0-13 0c0 4.5 6.5 10.6 6.5 10.6z"/><circle cx="12" cy="10.2" r="2.3"/>',
  route: '<circle cx="7" cy="5.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="M9.5 5.5h6.2a2 2 0 0 1 1.4 3.4l-9.9 6.2a2 2 0 0 0 1.4 3.4H15"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M13 8.5 10.5 14l3 2.5 1 4.5M10.5 14 8 21M8 11.5 13 8.5l2 3 3 1"/>',
  down: '<path d="m7 10 5 5 5-5"/>'
};

// Senza accenti né maiuscole, come nella ricerca delle fermate.
function plannerPlain(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

class RoutePlanner extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    this.position = MOCK_POSITIONS.find((p) => p.id === this.getAttribute("position")) || MOCK_POSITIONS[0];
    this.recents = [...MOCK_RECENT_ROUTES];
    // Un percorso salvato arriva già intero; se no si parte da una fermata o da dove si è.
    const saved = (this.getAttribute("points") || "").split("|").filter((p) => p === TRIP_HERE || TRIP_NETWORK.places.has(p));
    this.points = saved.length > 1 ? saved.slice(0, PLANNER_MAX_POINTS) : [this.getAttribute("from") || TRIP_HERE, null];
    this.order = "fast";
    this.box = document.createElement("div");
    this.box.className = "top";
    this.below = document.createElement("div");
    this.shadowRoot.append(this.styleTag(), this.box, this.below);
    this.next();
  }

  /* La stella di un percorso: i suoi punti, uniti. */
  star(points) {
    return favouriteStar("route", points.join("|"), `il percorso ${PLANNER_LABELS.recent(this.nameOf(points[0]), this.nameOf(points[points.length - 1]))}`);
  }

  nameOf(point) {
    return point === TRIP_HERE ? PLANNER_LABELS.here : point;
  }

  /* Il campo `i` è quello che si sta riempiendo; null quando il percorso è completo. */
  edit(i) {
    this.editing = i;
    this.renderBox();
    this.renderBelow("");
    if (i !== null) this.box.querySelectorAll("input")[i].focus();
  }

  next() {
    const empty = this.points.indexOf(null);
    this.edit(empty === -1 ? null : empty);
  }

  button(cls, label, icon, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = cls;
    button.setAttribute("aria-label", label);
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${PLANNER_ICONS[icon]}</svg>`;
    button.addEventListener("click", onClick);
    return button;
  }

  text(tag, cls, value) {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = value;
    return el;
  }

  renderBox() {
    const n = this.points.length;
    const fields = document.createElement("div");
    fields.className = "fields";
    this.points.forEach((point, i) => {
      const label = PLANNER_LABELS.field(i, n);
      const row = document.createElement("div");
      row.className = "field" + (i === 0 ? " field--start" : i === n - 1 ? " field--end" : "");
      const input = document.createElement("input");
      input.type = "text";
      input.autocomplete = "off";
      input.value = point ? this.nameOf(point) : "";
      input.placeholder = PLANNER_LABELS.empty(i, n);
      input.setAttribute("aria-label", label);
      input.addEventListener("focus", () => {
        input.select();
        if (this.editing === i) return;
        this.editing = i;
        this.renderBelow("");
      });
      input.addEventListener("input", () => this.renderBelow(input.value));
      input.addEventListener("keydown", (event) => this.onKey(event));
      row.append(this.text("span", "field__mark", ""), input);
      // Una tappa si toglie; partenza e arrivo si svuotano, perché non possono mancare.
      const middle = i > 0 && i < n - 1;
      if (middle || point) {
        row.append(this.button("icon", middle ? PLANNER_LABELS.drop(label) : PLANNER_LABELS.clear(label), "x", () => {
          if (middle) { this.points.splice(i, 1); this.next(); }
          else { this.points[i] = null; this.edit(i); }
        }));
      }
      fields.append(row);
    });

    const side = document.createElement("div");
    side.className = "side";
    side.append(this.button("round", PLANNER_LABELS.swap, "swap", () => { this.points.reverse(); this.next(); }));
    if (n < PLANNER_MAX_POINTS) {
      side.append(this.button("round", PLANNER_LABELS.add, "plus", () => {
        this.points.splice(n - 1, 0, null);
        this.edit(n - 1);
      }));
    }
    this.box.replaceChildren(fields, side);
  }

  onKey(event) {
    const options = [...this.below.querySelectorAll(".option")];
    if (event.key === "Escape" && !this.points.includes(null)) this.edit(null);
    else if (event.key === "Enter" && options[0]) options[0].click();
    else if (event.key === "ArrowDown" && options[0]) options[0].focus();
    else return;
    event.preventDefault();
  }

  /* Sotto il riquadro: le fermate fra cui scegliere, o i percorsi. È lo stesso posto. */
  renderBelow(query) {
    this.below.replaceChildren(...(this.editing === null ? this.results() : this.choices(query)));
  }

  choices(query) {
    const wanted = plannerPlain(query);
    const used = this.points.filter((p, i) => p && i !== this.editing);
    const names = [...TRIP_NETWORK.places.keys()].sort((a, b) => a.localeCompare(b, "it"));
    const places = [TRIP_HERE, ...names].filter((p) => !used.includes(p) && plannerPlain(this.nameOf(p)).includes(wanted));
    const out = [];

    const pristine = wanted === "" && this.points.length === 2 && !this.points[1];
    if (pristine && this.recents.length) {
      out.push(this.text("h2", "title", PLANNER_LABELS.recents));
      const list = document.createElement("div");
      list.className = "list";
      for (const recent of this.recents) {
        const name = PLANNER_LABELS.recent(this.nameOf(recent.from), this.nameOf(recent.to));
        const row = document.createElement("div");
        row.className = "row";
        const open = this.option("route", name, () => { this.points = [recent.from, recent.to]; this.edit(null); });
        open.classList.remove("option"); // Invio e freccia giù scelgono una fermata, non un percorso intero.
        row.append(open, this.star([recent.from, recent.to]), this.button("icon", PLANNER_LABELS.forget(name), "x", () => {
          this.recents = this.recents.filter((r) => r !== recent);
          this.renderBelow("");
        }));
        list.append(row);
      }
      out.push(list);
    }

    const head = document.createElement("div");
    head.className = "head";
    head.append(this.text("h2", "title", PLANNER_LABELS.stops));
    if (!this.points.includes(null)) {
      const cancel = this.text("button", "cancel", PLANNER_LABELS.cancel);
      cancel.type = "button";
      cancel.addEventListener("click", () => this.edit(null));
      head.append(cancel);
    }
    out.push(head);
    if (!places.length) {
      const nothing = this.text("p", "note", PLANNER_LABELS.nothing);
      nothing.setAttribute("role", "status");
      return [...out, nothing];
    }
    const list = document.createElement("div");
    list.className = "list";
    list.append(...places.map((p) => this.option(p === TRIP_HERE ? "here" : "stop", this.nameOf(p), () => {
      this.points[this.editing] = p;
      this.next();
    })));
    list.addEventListener("keydown", (event) => {
      const step = { ArrowDown: "nextElementSibling", ArrowUp: "previousElementSibling" }[event.key];
      const to = step && this.shadowRoot.activeElement?.[step];
      if (!step) return;
      event.preventDefault();
      if (to) to.focus();
      else if (event.key === "ArrowUp") this.box.querySelectorAll("input")[this.editing].focus();
    });
    return [...out, list];
  }

  option(icon, name, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option choice";
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${PLANNER_ICONS[icon]}</svg>`;
    button.append(this.text("span", "choice__name", name));
    button.addEventListener("click", onClick);
    return button;
  }

  results() {
    const twice = this.points.some((p, i) => i && p === this.points[i - 1]);
    const trips = twice ? [] : planTrips(this.points, this.position.coords);
    const title = this.text("h2", "title", PLANNER_LABELS.results);
    if (!trips.length) {
      const note = this.text("p", "note", twice ? PLANNER_LABELS.same : PLANNER_LABELS.noRoute);
      note.setAttribute("role", "status");
      return [title, note];
    }
    const list = document.createElement("div");
    list.className = "trips";
    if (this.order === "few") trips.sort((a, b) => a.changes - b.changes || a.minutes - b.minutes);
    list.append(...trips.map((trip, i) => this.trip(trip, i === 0)));
    // Con un percorso solo non c'è niente da mettere in ordine.
    const head = document.createElement("div");
    head.className = "head head--results";
    head.append(title, this.star(this.points));
    return [head, ...(trips.length > 1 ? [this.orders()] : []), list, this.text("p", "note", PLANNER_LABELS.noWaits)];
  }

  orders() {
    const group = document.createElement("div");
    group.className = "orders";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", PLANNER_LABELS.order);
    for (const [id, label] of Object.entries(PLANNER_LABELS.orders)) {
      const chip = this.text("button", "order" + (id === this.order ? " order--on" : ""), label);
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(id === this.order));
      chip.addEventListener("click", () => {
        this.order = id;
        this.renderBelow("");
        this.below.querySelector(".order--on").focus();
      });
      group.append(chip);
    }
    return group;
  }

  trip(trip, open) {
    const card = document.createElement("article");
    card.className = "trip";
    const head = document.createElement("button");
    head.type = "button";
    head.className = "trip__head";
    const lines = document.createElement("span");
    lines.className = "trip__lines";
    const rides = trip.legs.filter((l) => l.line);
    if (rides.length) lines.append(...rides.map((l) => this.badge(l)));
    else lines.append(this.text("span", "", PLANNER_LABELS.walkOnly));
    head.append(
      this.text("span", "trip__minutes", PLANNER_LABELS.minutes(trip.minutes)),
      lines,
      this.text("span", "trip__changes", rides.length ? PLANNER_LABELS.changes(trip.changes) : "")
    );
    head.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 24 24" aria-hidden="true">${PLANNER_ICONS.down}</svg>`);

    const legs = document.createElement("ol");
    legs.className = "legs";
    legs.append(...trip.legs.map((leg) => {
      const item = document.createElement("li");
      item.className = "leg" + (leg.line ? "" : " leg--walk");
      const what = document.createElement("div");
      if (leg.line) {
        const top = document.createElement("p");
        top.className = "leg__top";
        top.append(this.badge(leg), this.text("span", "", PLANNER_LABELS.towards(leg.towards)));
        what.append(top, this.text("p", "leg__sub", PLANNER_LABELS.ride(leg.from, leg.to, leg.stops)));
      } else {
        what.append(this.text("p", "leg__top", PLANNER_LABELS.walk(this.nameOf(leg.to))));
      }
      item.append(what, this.text("span", "leg__minutes", PLANNER_LABELS.minutes(leg.minutes)));
      return item;
    }));

    const set = (on) => {
      head.setAttribute("aria-expanded", String(on));
      legs.hidden = !on;
    };
    head.addEventListener("click", () => set(legs.hidden));
    set(open);
    card.append(head, legs);
    return card;
  }

  badge(leg) {
    const badge = document.createElement("line-badge");
    badge.setAttribute("line", leg.line);
    badge.setAttribute("mode", leg.mode);
    badge.setAttribute("small", "");
    return badge;
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-xl); }
      [hidden] { display: none !important; }
      p, h2, ol { margin: 0; padding: 0; }
      button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-align: left; }
      button:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      svg { flex: none; width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }

      .top { display: flex; align-items: center; gap: var(--space-sm); }
      .fields { flex: 1; min-width: 0; background: var(--card); border: 2px solid var(--text); border-radius: var(--radius-lg); }
      .fields:focus-within { border-color: var(--accent); }
      .field { position: relative; display: flex; align-items: center; height: 48px; padding-left: var(--space-lg); gap: var(--space-md); }
      .field + .field::before { content: ""; position: absolute; left: 42px; right: 0; top: 0; border-top: 1px solid var(--line); }
      /* Il segno che lega i punti: moodboard/16, nei colori del percorso sulla mappa. */
      .field__mark { position: relative; flex: none; width: 14px; height: 14px; border-radius: 50%; border: 4px solid var(--muted); background: var(--card); }
      .field--start .field__mark { border-color: var(--route-start); }
      .field--end .field__mark { border-color: var(--route-end); border-radius: 3px; }
      .field:not(.field--end) .field__mark::after { content: ""; position: absolute; left: 2px; top: 12px; width: 2px; height: 30px; background: var(--muted); }
      input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: none; color: var(--text); font: inherit; text-overflow: ellipsis; }
      input::placeholder { color: var(--muted); opacity: 1; }
      .icon { display: grid; place-items: center; flex: none; width: 44px; height: 44px; color: var(--muted); }
      .side { display: grid; gap: var(--space-sm); }
      .round { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--card); border: 1px solid var(--line); }

      .title { font-size: 18px; font-weight: var(--weight-title); margin: var(--space-lg) 0 var(--space-sm); }
      .title:first-child { margin-top: 0; }
      .head { display: flex; justify-content: space-between; align-items: baseline; }
      .head:not(:first-child) .title { margin-top: var(--space-xl); }
      .head--results { align-items: center; margin-bottom: var(--space-sm); }
      .head--results .title { margin: 0; }
      .cancel { color: var(--accent); font-weight: 600; padding: var(--space-sm) 0; }
      .list { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius-lg); overflow: hidden; }
      .row { display: flex; align-items: center; }
      .row + .row, .option + .option { border-top: 1px solid var(--line); }
      .choice { flex: 1; min-width: 0; width: 100%; min-height: 48px; display: flex; align-items: center; gap: var(--space-md); padding: var(--space-sm) var(--space-lg); }
      .choice:focus-visible { outline-offset: -2px; }
      .choice:hover { background: var(--tint); }
      .choice__name { min-width: 0; font-weight: 600; }
      .note { color: var(--muted); font-size: var(--text-size-small); margin-top: var(--space-md); }

      .orders { display: flex; gap: var(--space-sm); margin-bottom: var(--space-md); }
      .order { min-height: 40px; padding: 0 var(--space-lg); border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--card); }
      .order--on { background: var(--text); border-color: var(--text); color: var(--card); font-weight: 700; }
      .trips { display: grid; gap: var(--space-sm); }
      .trip { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius-lg); overflow: hidden; }
      .trip__head { width: 100%; display: flex; align-items: center; gap: var(--space-md); padding: var(--space-md) var(--space-lg); }
      .trip__head:focus-visible { outline-offset: -2px; }
      .trip__minutes { flex: none; font-size: var(--text-size-head); font-weight: 800; letter-spacing: -.02em; }
      .trip__lines { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: var(--space-xs); }
      .trip__changes { flex: none; color: var(--muted); font-size: var(--text-size-small); }
      .trip__head[aria-expanded="true"] svg { rotate: 180deg; }

      .legs { list-style: none; border-top: 1px solid var(--line); padding: var(--space-md) var(--space-lg); }
      .leg { position: relative; display: flex; justify-content: space-between; gap: var(--space-md); padding: 0 0 var(--space-lg) 26px; }
      .leg:last-child { padding-bottom: 0; }
      .leg::before { content: ""; position: absolute; left: 0; top: 4px; width: 12px; height: 12px; border-radius: 50%; border: 3px solid var(--route-end); background: var(--card); }
      .leg--walk::before { border-color: var(--route-start); }
      .leg::after { content: ""; position: absolute; left: 5px; top: 18px; bottom: -2px; border-left: 2px solid var(--route-end); }
      .leg--walk::after { border-left: 2px dotted var(--route-start); }
      .leg:last-child::after { display: none; }
      .leg__top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-sm); font-weight: 600; }
      .leg__sub { color: var(--muted); font-size: var(--text-size-small); margin-top: 2px; }
      .leg__minutes { flex: none; font-weight: 600; }
    `;
    return style;
  }
}

// Verifica: un percorso recente fra fermate che non ci sono aprirebbe una schermata vuota.
(function checkRecents() {
  for (const { from, to } of MOCK_RECENT_ROUTES) {
    for (const name of [from, to]) {
      if (name !== TRIP_HERE && !TRIP_NETWORK.places.has(name)) console.error(`data/recent-routes.js: "${name}" non è una fermata`);
    }
  }
})();

customElements.define("route-planner", RoutePlanner);
