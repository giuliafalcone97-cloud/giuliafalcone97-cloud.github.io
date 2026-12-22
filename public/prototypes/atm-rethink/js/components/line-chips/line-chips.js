/* <line-chips> — le linee che passano da questa fermata, come pillole affiancate.

   Da dove viene: moodboard/15 (Waymo). Lì, sotto il numero grande, una fila di pillole
   tiene le alternative della stessa decisione — "Pick-up ASAP, 09:55, 10:05" — e quella
   scelta comanda tutto quello che sta sopra. A una fermata le alternative della stessa
   decisione sono le linee che ci passano: toccarne una porta quella linea in cima, sul
   numero grande e sulla linea del tempo.

   Non cambia cosa il servizio sa: l'elenco completo resta sotto, con tutte le linee e i
   loro stati (U01, knowledge-base/specs/stop-arrivals-view.md). Cambia solo quale linea
   occupa il posto grande, che il primo sguardo (js/first-view.js) sceglie da sé quando la
   persona non ha scelto.

   `show(stop, arrival)` la riempie: `arrival` è il passaggio davanti. Toccare una
   pillola lancia `line-chosen` con la linea e il verso; toccare di nuovo quella scelta, se
   la linea qui passa in due versi, li scambia.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. Vanilla, nessuna libreria (foundation.md §2). */

const LINE_CHIPS_LABELS = {
  group: "Quale linea",
  pick: (line) => `Mostra la linea ${line}`,
  swap: (line, way) => `Linea ${line} per ${way}. Cambia verso`
};

class LineChips extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    this.render();
  }

  show(stop, arrival) {
    this.stop = stop || null;
    this.arrival = arrival || null;
    this.selected = arrival ? arrival.line : null;
    if (this.shadowRoot) this.render();
  }

  /* Una pillola per linea, non per destinazione: a Porta Romana la M3 passa in due sensi,
     e due pillole "M3" chiederebbero di scegliere fra due cose uguali. */
  lines() {
    if (!this.stop) return [];
    return [...new Set(this.stop.lines.map((line) => line.line))];
  }

  render() {
    const lines = this.lines();
    // Con una linea sola non c'è niente da scegliere, e una fila di una pillola sola
    // sembrerebbe un comando che non fa nulla.
    this.hidden = lines.length < 2;
    if (this.hidden) {
      this.shadowRoot.replaceChildren();
      return;
    }

    const box = document.createElement("div");
    box.className = "row";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", LINE_CHIPS_LABELS.group);

    for (const line of lines) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip" + (line === this.selected ? " chip--on" : "");
      chip.setAttribute("aria-pressed", String(line === this.selected));
      chip.dataset.line = line;
      const ways = this.stop.lines.filter((l) => l.line === line).map((l) => l.destination);
      const swaps = line === this.selected && ways.length > 1;
      chip.setAttribute("aria-label", swaps ? LINE_CHIPS_LABELS.swap(line, this.arrival.destination) : LINE_CHIPS_LABELS.pick(line));
      chip.textContent = line;
      if (swaps) chip.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15l-4-4M20 15H5l4 4"/></svg>');
      chip.addEventListener("click", () => {
        const way = swaps ? ways[(ways.indexOf(this.arrival.destination) + 1) % ways.length] : ways[0];
        this.dispatchEvent(new CustomEvent("line-chosen", { detail: { line, way }, bubbles: true }));
      });
      box.append(chip);
    }

    // Rifacendo la fila si perde la pillola che aveva il fuoco: la si ridà.
    const focused = this.shadowRoot.activeElement?.dataset.line;
    this.shadowRoot.replaceChildren(this.styleTag(), box);
    if (focused) this.shadowRoot.querySelector(`[data-line="${focused}"]`)?.focus({ preventScroll: true });
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: block; }
      :host([hidden]) { display: none; }

      /* Scorrono in orizzontale invece di andare a capo: la fila resta una riga sola
         qualunque sia il numero di linee, come la fila degli orari in moodboard/15. */
      .row {
        display: flex;
        gap: var(--space-sm);
        overflow-x: auto;
        scrollbar-width: none;
        padding-bottom: 2px;
      }
      .row::-webkit-scrollbar { display: none; }

      .chip {
        flex: none;
        display: flex;
        align-items: center;
        min-height: 44px;
        gap: var(--space-xs);
        background: var(--card);
        color: var(--text);
        border: 1px solid var(--line);
        border-radius: 999px;
        padding: var(--space-sm) var(--space-lg);
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .chip svg { align-self: center; width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .chip:focus-visible { outline: var(--focus-ring); outline-offset: -3px; }
      /* La scelta è una sola e si vede senza leggere: fondo pieno, non un bordo più scuro. */
      .chip--on { background: var(--text); color: var(--card); border-color: var(--text); }
    `;
    return style;
  }
}

customElements.define("line-chips", LineChips);
