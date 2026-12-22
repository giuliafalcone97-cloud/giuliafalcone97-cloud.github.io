/* <stop-chooser> — il campo di ricerca che galleggia sulla mappa, come in
   app-as-is/cerca-mappa/. È uno dei modi di U01 (knowledge-base/specs/stop-arrivals-view.md)
   per arrivare a una fermata: per nome, per vicinanza, per il numero scritto sulla pensilina. Come
   nell'app ATM trova anche per linea e per indirizzo, e i risultati sono divisi per tipo
   (app-as-is/mac-2026-12-01/ricerca-risultati): una linea apre il suo dettaglio, un indirizzo
   porta alla fermata più vicina. Un percorso non lo chiede mai: quello è
   Calcola percorso, nel quadrato accanto.

   Aprendolo si vedono le fermate dalla più vicina; scrivendo si restringono. Scegliere lancia
   `stop-chosen` con l'id. `show(stops, position)` lo riempie.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const CHOOSER_LABELS = {
  search: "Cerca fermata, linea o indirizzo",
  results: "Risultati",
  groups: { stops: "Fermate", lines: "Linee", addresses: "Indirizzi", routes: "Percorsi" },
  sources: { near: "Vicine", saved: "Preferite" },
  source: "Cosa mostrare",
  here: "Posizione attuale",
  noneSaved: "Non hai ancora preferiti. Salva fermate, linee o percorsi con la stella.",
  towards: (names) => `verso ${names.slice(0, 2).join(", ")}${names.length > 2 ? ` e altre ${names.length - 2}` : ""}`,
  nearest: (name, metres) => `Fermata più vicina: ${name}, a ${metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`}`,
  sign: (code) => `Pensilina ${code}`,
  line: (line) => `Linea ${line}`,
  metres: (m) => (m < 20 ? "Sei qui" : m < 1000 ? `${Math.round(m)} m da te` : `${(m / 1000).toFixed(1)} km da te`),
  nothing: "Nessuna fermata, linea o indirizzo trovato."
};

// Senza accenti né maiuscole: chi scrive "citta" cerca "Città".
function plainText(text) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/* Perché una fermata corrisponde a quello che è scritto: null se non corrisponde, altrimenti
   la linea che l'ha fatta trovare, o "" se è il nome, l'indirizzo o la pensilina. */
function stopMatches(stop, text) {
  const query = plainText(text);
  if (query === "") return "";
  const wanted = query.replace(/^linea\s+/, "");
  const line = stop.lines.find((l) => plainText(l.line) === wanted);
  if (line) return line.line;
  const code = query.replace(/^(pensilina|palina|palo)\s+/, "");
  const found = plainText(stop.name).includes(query) || plainText(stop.place).includes(query) || stop.code.startsWith(code);
  return found ? "" : null;
}

/* Una linea si trova dal suo nome, scritto dall'inizio, o da un suo capolinea. */
function lineMatches(entry, wanted) {
  const name = wanted.replace(/^linea\s+/, "");
  return plainText(entry.line).startsWith(name) || (name.length > 2 && entry.terminals.some((t) => plainText(t).includes(name)));
}

class StopChooser extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    const box = document.createElement("div");
    box.className = "box";
    box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
    this.field = document.createElement("input");
    this.field.type = "search";
    this.field.placeholder = CHOOSER_LABELS.search;
    this.field.setAttribute("aria-label", CHOOSER_LABELS.search);
    this.field.autocomplete = "off";
    this.list = document.createElement("div");
    this.list.className = "list";
    this.list.hidden = true;
    this.list.setAttribute("role", "group");
    this.list.setAttribute("aria-label", CHOOSER_LABELS.results);
    box.append(this.field);
    this.shadowRoot.append(this.styleTag(), box, this.list);

    this.field.addEventListener("focus", () => this.fill());
    this.field.addEventListener("input", () => this.fill());
    this.shadowRoot.addEventListener("keydown", (event) => this.onKey(event));
    // Uscendo dal campo e dai risultati l'elenco si richiude.
    this.addEventListener("focusout", (event) => {
      if (!this.shadowRoot.contains(event.relatedTarget) && event.relatedTarget !== this) this.close();
    });
    // In Safari un pulsante toccato non prende il fuoco: senza questo l'elenco si chiuderebbe
    // prima che il tocco arrivi.
    this.list.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse") event.preventDefault();
    });
  }

  show(stops, position) {
    this.stops = stops;
    this.position = position;
    if (this.list && !this.list.hidden) this.fill();
  }

  fill() {
    const query = this.field.value;
    const found = this.stops
      .map((stop) => ({ stop, line: stopMatches(stop, query), metres: metresBetween(this.position.coords, stop.coords) }))
      .filter((f) => f.line !== null)
      .sort((a, b) => a.metres - b.metres);
    const wanted = plainText(query);
    const lines = [...LINE_NETWORK.values()].filter((entry) => lineMatches(entry, wanted));
    const addresses = MOCK_ADDRESSES.filter((a) => plainText(a.name).includes(wanted));

    this.setOpen(true);
    // Senza niente di scritto si sceglie fra quello che è vicino e quello che si è salvato
    // (moodboard/3, style.md regola 4).
    if (!wanted) {
      this.list.replaceChildren(this.sources(), ...(this.source === "saved" ? this.savedRows() : this.group("stops", found.map((f) => this.stopRow(f, query)))));
      return;
    }
    if (!found.length && !lines.length && !addresses.length) {
      const nothing = this.text("p", "nothing", CHOOSER_LABELS.nothing);
      nothing.setAttribute("role", "status");
      this.list.replaceChildren(nothing);
      return;
    }
    this.list.replaceChildren(
      ...this.group("stops", found.map((f) => this.stopRow(f, query))),
      ...this.group("lines", lines.map((entry) => this.lineRow(entry, query))),
      ...this.group("addresses", addresses.map((a) => this.addressRow(a, query)))
    );
  }

  sources() {
    const box = this.text("div", "sources", "");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", CHOOSER_LABELS.source);
    for (const [id, label] of Object.entries(CHOOSER_LABELS.sources)) {
      const on = id === (this.source || "near");
      const pill = this.text("button", "source" + (on ? " source--on" : ""), label);
      pill.type = "button";
      pill.setAttribute("aria-pressed", String(on));
      pill.addEventListener("click", () => {
        this.source = id;
        // Il fuoco torna al campo prima che la pillola sparisca, o l'elenco si chiuderebbe.
        const keyboard = this.shadowRoot.activeElement === pill;
        this.field.focus();
        this.fill();
        if (keyboard) this.list.querySelector(".source--on").focus();
      });
      box.append(pill);
    }
    return box;
  }

  savedRows() {
    const saved = favourites();
    if (!saved.length) return [this.text("p", "nothing", CHOOSER_LABELS.noneSaved)];
    const of = (kind) => saved.filter((f) => f.kind === kind).map((f) => f.id);
    const stops = of("stop").map((id) => this.stops.find((s) => s.id === id))
      .map((stop) => ({ stop, line: "", metres: metresBetween(this.position.coords, stop.coords) }));
    return [
      ...this.group("stops", stops.map((f) => this.stopRow(f, ""))),
      ...this.group("lines", of("line").map((id) => this.lineRow(LINE_NETWORK.get(id), ""))),
      ...this.group("routes", of("route").map((id) => this.routeRow(id)))
    ];
  }

  routeRow(id) {
    const row = this.text("a", "row", "");
    row.href = this.routeTo ? this.routeTo(id) : "#";
    row.append(this.text("span", "name", id.split("|").map((p) => (p === "here" ? CHOOSER_LABELS.here : p)).join(" – ")));
    return row;
  }

  group(id, rows) {
    return rows.length ? [this.text("h3", "group", CHOOSER_LABELS.groups[id]), ...rows] : [];
  }

  text(tag, cls, value) {
    return Object.assign(document.createElement(tag), { className: cls, textContent: value });
  }

  /* Il nome, con in grassetto la parte che corrisponde a quello che è scritto. */
  name(value, query) {
    const box = this.text("span", "name", "");
    const at = query.trim() ? plainText(value).indexOf(plainText(query)) : -1;
    if (at < 0) { box.textContent = value; return box; }
    const end = at + plainText(query).length;
    box.append(value.slice(0, at), this.text("b", "", value.slice(at, end)), value.slice(end));
    return box;
  }

  badge(line, mode) {
    const badge = document.createElement("line-badge");
    badge.setAttribute("line", line);
    badge.setAttribute("mode", mode);
    badge.setAttribute("small", "");
    return badge;
  }

  /* Due pali con lo stesso nome si distinguono da dove portano e dal numero. */
  stopRow({ stop, line, metres }, query) {
    const row = this.text("button", "row", "");
    row.type = "button";
    const badges = this.text("span", "badges", "");
    const shown = stop.lines.filter((l) => !line || l.line === line);
    for (const l of new Map(shown.map((x) => [x.line, x])).values()) badges.append(this.badge(l.line, l.mode));
    row.append(
      this.name(stop.name, query),
      this.text("span", "sub", CHOOSER_LABELS.towards([...new Set(shown.map((l) => l.destination))])),
      this.text("span", "sub", `${stop.place.split(",")[0]} · ${CHOOSER_LABELS.sign(stop.code)} · ${CHOOSER_LABELS.metres(metres)}`),
      badges
    );
    row.addEventListener("click", () => this.choose(stop.id));
    return row;
  }

  lineRow(entry, query) {
    const row = this.text("a", "row row--line", "");
    // Il capolinea che si è scritto è il verso: "centrale" vuol dire il 9 per Centrale FS.
    const wanted = plainText(query).replace(/^linea\s+/, "");
    const toward = wanted.length > 2 ? entry.terminals.find((t) => plainText(t).includes(wanted)) : undefined;
    row.href = this.linkTo ? this.linkTo(entry.line, toward) : "#";
    row.append(this.badge(entry.line, entry.mode), this.name(entry.terminals.join(" – "), query));
    return row;
  }

  addressRow(address, query) {
    const stop = nearestStop(address, this.stops);
    const row = this.text("button", "row", "");
    row.type = "button";
    row.append(this.name(address.name, query), this.text("span", "sub", CHOOSER_LABELS.nearest(stop.name, metresBetween(address.coords, stop.coords))));
    row.addEventListener("click", () => this.choose(stop.id));
    return row;
  }

  onKey(event) {
    const buttons = [...this.list.querySelectorAll(".row")];
    const at = buttons.indexOf(this.shadowRoot.activeElement);
    if (event.key === "Escape") {
      this.field.value = "";
      this.close();
      this.field.blur();
    } else if (event.key === "Enter" && at === -1 && this.field.value && buttons[0]) {
      event.preventDefault();
      buttons[0].click();
    } else if (event.key === "ArrowDown" && buttons.length) {
      event.preventDefault();
      buttons[Math.min(at + 1, buttons.length - 1)].focus();
    } else if (event.key === "ArrowUp" && at >= 0) {
      event.preventDefault();
      (buttons[at - 1] || this.field).focus();
    }
  }

  choose(stopId) {
    this.field.value = "";
    this.close();
    this.shadowRoot.activeElement?.blur();
    this.dispatchEvent(new CustomEvent("stop-chosen", { detail: { stopId }, bubbles: true }));
  }

  close() {
    this.setOpen(false);
  }

  /* Chi sta intorno deve sapere quando l'elenco è aperto: mentre si cerca una fermata, quella
     che si vede sotto non è la risposta a niente (owner, 18/12/2026). */
  setOpen(open) {
    if (this.list.hidden === !open) return;
    this.list.hidden = !open;
    this.dispatchEvent(new CustomEvent("searching", { detail: { open }, bubbles: true }));
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: block; }
      :host([hidden]), [hidden] { display: none !important; }
      .box {
        display: flex;
        align-items: center;
        gap: var(--space-md);
        height: 48px;
        padding: 0 var(--space-lg);
        background: var(--card);
        border-radius: var(--radius-md);
        box-shadow: 0 2px 12px rgba(0, 0, 0, .16);
      }
      .box:focus-within { outline: var(--focus-ring); }
      svg { flex: none; width: 20px; height: 20px; fill: none; stroke: var(--text); stroke-width: 2.2; stroke-linecap: round; }
      input {
        flex: 1;
        min-width: 0;
        border: 0;
        outline: 0;
        background: none;
        color: var(--text);
        font: inherit;
        appearance: none;
      }
      input::placeholder { color: var(--muted); opacity: 1; font-size: var(--text-size-body); }
      .list {
        position: absolute;
        left: 0;
        /* Largo quanto la ricerca e il quadrato di Calcola percorso insieme. */
        right: -56px;
        top: calc(100% + var(--space-xs));
        max-height: 420px;
        overflow-y: auto;
        background: var(--card);
        border-radius: var(--radius-md);
        box-shadow: 0 8px 28px rgba(0, 0, 0, .24);
      }
      .row {
        display: grid;
        gap: 2px;
        width: 100%;
        padding: var(--space-md) var(--space-lg);
        border: 0;
        border-bottom: 1px solid var(--line);
        background: none;
        color: var(--text);
        font: inherit;
        text-align: left;
        text-decoration: none;
        cursor: pointer;
      }
      .row--line { grid-template-columns: auto minmax(0, 1fr); gap: var(--space-md); align-items: center; }
      .row:hover { background: var(--tint); }
      .row:focus-visible { outline: var(--focus-ring); outline-offset: -2px; }
      .sources { display: flex; gap: var(--space-sm); padding: var(--space-md) var(--space-lg) 0; }
      .source { min-height: 40px; padding: 0 var(--space-lg); border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--card); color: var(--text); font: inherit; cursor: pointer; }
      .source--on { background: var(--text); border-color: var(--text); color: var(--card); font-weight: 700; }
      .source:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      .group { margin: 0; padding: var(--space-md) var(--space-lg) 0; font-size: var(--text-size-section); }
      .name { font-weight: 500; }
      .name b { font-weight: 800; }
      .badges { display: flex; flex-wrap: wrap; gap: var(--space-xs); margin-top: 4px; }
      .sub, .nothing { color: var(--muted); font-size: var(--text-size-small); }
      .nothing { margin: 0; padding: var(--space-lg); }
    `;
    return style;
  }
}

// Verifica: i modi di U01 più linea e indirizzo, e che un numero di linea non peschi i pali.
(function checkSearch() {
  const stop = { name: "Città", place: "Via Roma", code: "15372", lines: [{ line: "9" }, { line: "M3" }] };
  const is = (text, want) => {
    const got = stopMatches(stop, text);
    if (got !== want) console.error(`stop-chooser: "${text}" dà ${got} invece di ${want}`);
  };
  is("citta", ""); is("via ro", ""); is("1537", ""); is("palo 15372", ""); is("pensilina 15372", ""); is("m3", "M3"); is("linea 9", "9"); is("37", null); is("", "");
  const entry = { line: "90", terminals: ["Isonzo", "Lotto"] };
  for (const [text, want] of [["9", true], ["linea 90", true], ["lotto", true], ["0", false], ["lo", false]]) {
    if (lineMatches(entry, text) !== want) console.error(`stop-chooser: la linea 90 con "${text}" non dà ${want}`);
  }
})();

customElements.define("stop-chooser", StopChooser);
