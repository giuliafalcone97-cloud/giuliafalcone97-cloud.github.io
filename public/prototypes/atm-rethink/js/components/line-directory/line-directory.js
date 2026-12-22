/* <line-directory> — la scheda Linee dell'app ATM.

   Non è una funzione del progetto: è una sezione dell'app ospite, rimasta spenta finché il
   prototipo non ha avuto di che riempirla. La struttura viene dall'audit in
   app-as-is/2026-11-24-observation-atm-app-information-architecture.md, che la descrive
   riga per riga: campo di ricerca "Cerca una linea", pillole di categoria con Metro
   selezionata, elenco delle linee della categoria, e per ogni riga il distintivo, il nome
   con i capolinea e lo stato.

   Linee, capolinea e fermate vengono da js/line-network.js, lo stato dai disservizi in corso.

   In cima le linee di chi usa l'app, di qualsiasi categoria (js/notices.js); sotto le altre
   della categoria scelta. La ricerca guarda in tutte. Prima quelle con un problema, poi per
   numero, e il colore pieno lo prende solo il problema (Giulia, 01/12/2026).

   Ogni riga porta al dettaglio della linea (html/line.html). Dell'app vera manca il pulsante
   della mappa: porterebbe a una schermata che qui non c'è (style.md regola 14).

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const DIRECTORY_LABELS = {
  search: "Cerca una linea",
  groups: { metro: "Metro", urbane: "Urbane" },
  mine: "Le tue linee",
  rest: { metro: "Altre metro", urbane: "Altre urbane" },
  regular: "Regolare",
  // Dopo la barra si può andare a capo: i capolinea doppi sono più larghi della colonna.
  terminals: (places) => places.join(" · ").replaceAll("/", "/\u200b"),
  serves: (stops) => `Passa da ${stops.join(", ")}`,
  nothing: "Nessuna linea con questo nome.",
  count: (n) => (n === 1 ? "1 linea" : `${n} linee`)
};

/* Le linee dell'elenco: quelle della rete (js/line-network.js), con le fermate del prototipo
   da cui passano. */
function allLines(stops) {
  return [...LINE_NETWORK.values()]
    .map((entry) => ({ ...entry, stops: stops.filter((s) => s.lines.some((l) => l.line === entry.line)).map((s) => s.name) }))
    .sort((a, b) => a.line.localeCompare(b.line, "it", { numeric: true }));
}

/* Lo stato di una linea: il disservizio in corso che la riguarda, o "Regolare". È lo stesso
   dato che la fermata mostra come avviso (U08): qui è riassunto, lì è per esteso con il
   motivo e fin dove arriva. */
function lineStatus(line) {
  return lineTrouble(line)[0]?.whatHappens || null;
}

/* Le linee trovate: senza ricerca le proprie e poi quelle della categoria, cercando un elenco
   solo. Il numero cercato esatto viene prima di quelli che lo contengono. */
function directorySections(lines, mine, group, query) {
  const wanted = query.trim().toLowerCase();
  const byTrouble = (list) => [...list].sort((a, b) => Boolean(lineStatus(b.line)) - Boolean(lineStatus(a.line)));
  const groupOf = (entry) => (entry.mode === "metro" ? "metro" : "urbane");
  if (wanted) {
    const found = lines.filter((e) => e.line.toLowerCase().includes(wanted) || e.terminals.some((t) => t.toLowerCase().includes(wanted)));
    const exact = (e) => e.line.toLowerCase() === wanted;
    return [{ lines: byTrouble(found).sort((a, b) => exact(b) - exact(a)) }];
  }
  return [
    { title: DIRECTORY_LABELS.mine, mine: true, lines: byTrouble(lines.filter((e) => mine.includes(e.line))) },
    { title: DIRECTORY_LABELS.rest[group], lines: byTrouble(lines.filter((e) => !mine.includes(e.line) && groupOf(e) === group)) }
  ].filter((section) => section.lines.length > 0);
}

class LineDirectory extends HTMLElement {
  connectedCallback() {
    this.query = "";
    this.group = "metro";
    this.attachShadow({ mode: "open" });
    this.render();
  }

  row(entry, mine) {
    const row = document.createElement("a");
    row.className = "line";
    row.href = `line.html?line=${entry.line}`;

    const badge = document.createElement("line-badge");
    badge.setAttribute("line", entry.line);
    badge.setAttribute("mode", entry.mode);

    const middle = document.createElement("span");
    const name = document.createElement("p");
    name.className = "name";
    name.textContent = DIRECTORY_LABELS.terminals(entry.terminals);
    middle.append(name);
    // "Passa da" solo per le proprie, e solo dove il prototipo ha davvero delle fermate di
    // quella linea: dirlo a vuoto sarebbe peggio che tacere.
    if (mine && entry.stops.length > 0) {
      const serves = document.createElement("p");
      serves.className = "serves";
      serves.textContent = DIRECTORY_LABELS.serves(entry.stops);
      middle.append(serves);
    }

    const trouble = lineStatus(entry.line);
    if (trouble) {
      const cone = document.createElement("span");
      cone.className = "cone";
      cone.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 4h5l4 14h-13zM8 10h8M6.8 14.5h10.4M4 20h16"/></svg>';
      row.append(cone);
    }
    const status = document.createElement("span");
    status.className = "status" + (trouble ? " status--trouble" : "");
    status.textContent = trouble || DIRECTORY_LABELS.regular;

    row.prepend(badge, middle);
    // Uno stato lungo va sotto i capolinea: accanto stringerebbe il nome in una colonna.
    (trouble ? middle : row).append(status);
    row.insertAdjacentHTML("beforeend", '<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>');
    return row;
  }

  render() {
    const box = document.createElement("div");
    const top = document.createElement("div");
    top.className = "top";

    const search = document.createElement("input");
    search.type = "search";
    search.className = "search";
    search.placeholder = DIRECTORY_LABELS.search;
    search.setAttribute("aria-label", DIRECTORY_LABELS.search);
    search.value = this.query;
    search.addEventListener("input", () => {
      this.query = search.value;
      this.render();
      const field = this.shadowRoot.querySelector(".search");
      if (field) {
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
      }
    });
    top.append(search);
    top.insertAdjacentHTML("beforeend", '<svg class="lens" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>');

    const groups = document.createElement("div");
    groups.className = "groups";
    groups.setAttribute("role", "group");
    for (const [id, label] of Object.entries(DIRECTORY_LABELS.groups)) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip" + (id === this.group ? " chip--on" : "");
      chip.setAttribute("aria-pressed", String(id === this.group));
      chip.textContent = label;
      chip.addEventListener("click", () => {
        this.group = id;
        this.render();
        this.shadowRoot.querySelector(".chip--on").focus();
      });
      groups.append(chip);
    }
    // Cercando si guarda in tutte: la categoria non conta.
    if (!this.query.trim()) top.append(groups);
    box.append(top);

    const sections = directorySections(allLines(MOCK_STOPS), myLines(), this.group, this.query);
    const found = sections.flatMap((section) => section.lines);
    if (this.query.trim()) {
      const count = document.createElement("p");
      count.className = "count";
      count.setAttribute("role", "status");
      count.textContent = found.length === 0 ? DIRECTORY_LABELS.nothing : DIRECTORY_LABELS.count(found.length);
      box.append(count);
    }
    for (const section of sections) {
      if (section.title) {
        const title = document.createElement("h2");
        title.textContent = section.title;
        box.append(title);
      }
      const list = document.createElement("div");
      list.className = "list";
      list.append(...section.lines.map((entry) => this.row(entry, section.mine)));
      box.append(list);
    }

    this.shadowRoot.replaceChildren(this.styleTag(), box);
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: block; }
      p { margin: 0; }

      /* La ricerca e le categorie stanno in un riquadro con l'ombra, le righe sono piatte e
         divise da una linea: app-as-is/mac-2026-12-01/linee-elenco-metro. */
      .top {
        position: sticky; top: calc(-1 * var(--space-xl)); z-index: 2;
        margin: calc(-1 * var(--space-xl)) -16px 0; padding: var(--space-xl) 16px var(--space-lg);
        background: var(--card);
        box-shadow: 0 6px 10px -6px rgba(29, 41, 57, .14);
      }
      .search {
        width: 100%;
        height: 48px;
        background: var(--card);
        color: var(--text);
        border: 1px solid var(--line);
        border-radius: var(--radius-sm);
        padding: 0 var(--space-lg) 0 42px;
        font: inherit;
      }
      .lens { position: absolute; left: 28px; top: calc(var(--space-xl) + 14px); width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; pointer-events: none; }
      .groups { display: flex; gap: var(--space-sm); margin-top: var(--space-lg); }
      .chip {
        position: relative;
        min-height: 44px;
        background: var(--card);
        color: var(--text);
        border: 1px solid var(--line);
        border-radius: var(--radius-sm);
        padding: var(--space-sm) var(--space-lg);
        font: inherit;
        cursor: pointer;
      }
      .chip--on { background: var(--chosen-bg); border-color: var(--chosen-bg); font-weight: 700; }
      .chip--on::after { content: ""; position: absolute; left: 10px; right: 10px; bottom: 0; height: 3px; border-radius: 3px 3px 0 0; background: var(--accent); }

      h2 { margin: var(--space-xl) 0 0; font-size: 18px; }
      .count { margin-top: var(--space-lg); color: var(--muted); font-size: var(--text-size-small); }

      .list { display: flex; flex-direction: column; }
      /* style.md regola 13: una riga dice più cose, in ordine di peso — il distintivo, i
         capolinea, le fermate, e lo stato, che è l'unico che può essere colorato. */
      .line {
        border-bottom: 1px solid var(--line);
        color: inherit;
        text-decoration: none;
        padding: var(--space-lg) 0;
        display: flex;
        gap: var(--space-md);
        align-items: center;
      }
      .line > :nth-child(2) { flex: 1; min-width: 0; }
      .line:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      .go { flex: none; width: 18px; height: 18px; fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .name { line-height: 1.3; }
      .serves { color: var(--muted); font-size: var(--text-size-small); margin-top: 2px; }
      .cone { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border-radius: var(--radius-sm); background: var(--notice); }
      .cone svg { width: 17px; height: 17px; fill: none; stroke: var(--text); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
      .status { flex: none; color: var(--ok); font-size: var(--text-size-small); font-weight: 600; line-height: 1.25; }
      .status--trouble { display: inline-block; margin-top: var(--space-sm); padding: 5px 10px; border-radius: var(--radius-sm); background: var(--warn-bg); color: var(--warn); font-weight: 700; }
    `;
    return style;
  }
}

// Verifica: una linea senza capolinea sarebbe una riga che non dice dove va, e una
// categoria vuota una pillola che non mostra niente.
(function checkDirectory() {
  if (typeof MOCK_STOPS === "undefined") return;
  const lines = allLines(MOCK_STOPS);
  for (const entry of lines) {
    if (entry.terminals.length === 0) {
      console.error(`line-directory: la linea "${entry.line}" non dichiara nessun capolinea`);
    }
  }
  const at = (query) => directorySections(lines, ["9"], "metro", query);
  if (at("9")[0].lines[0].line !== "9") console.error("line-directory: il numero cercato esatto non viene per primo");
  if (at("").flatMap((section) => section.lines).filter((e) => e.line === "9").length !== 1) console.error("line-directory: una linea tua manca o è doppia");
  for (const group of ["metro", "urbane"]) {
    const has = lines.some((entry) => (entry.mode === "metro" ? "metro" : "urbane") === group);
    if (!has) console.error(`line-directory: la categoria "${group}" non ha nessuna linea`);
  }
})();

customElements.define("line-directory", LineDirectory);
