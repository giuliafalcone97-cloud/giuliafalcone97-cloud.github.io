/* <line-detail> — il dettaglio di una linea, dell'app ATM (app-as-is/mac-2026-12-01/linea-m3 e
   linea-9): il verso con lo scambio, lo stato, gli avvisi e tutte le fermate su un binario.
   Deciso dall'owner il 01/12/2026.

   `show(line, end)` lo riempie: `end` è il capolinea verso cui si va, 0 o 1. Scambiando il verso
   lancia `direction`. Toccare una fermata lancia `stop-picked` con il suo posto nell'elenco, e la
   mappa ci porta il cursore; `mark(step)` fa il contrario. Dove il prototipo ha i passaggi di
   quella fermata c'è anche "Vedi i passaggi", che apre la fermata con questa linea davanti.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const LINE_DETAIL_LABELS = {
  kinds: { metro: "Linea metro", tram: "Linea tram", bus: "Linea bus" },
  towards: "per",
  swap: (place) => `per ${place}. Cambia verso`,
  regular: "Regolare",
  stops: "Fermate",
  minutes: (n) => `${n} min di viaggio`,
  start: "Si parte da qui",
  go: "Vedi i passaggi",
  arrivals: (name) => `Vedi i passaggi a ${name}`
};

class LineDetail extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
  }

  show(line, end) {
    this.line = line;
    this.end = end;
    this.render();
  }

  render() {
    const entry = LINE_NETWORK.get(this.line);
    const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? "" });

    const head = el("header", "head");
    const badge = this.badge(entry);
    const swap = el("button", "swap");
    swap.type = "button";
    swap.setAttribute("aria-label", LINE_DETAIL_LABELS.swap(entry.terminals[this.end]));
    swap.append(el("span", "swap__per", LINE_DETAIL_LABELS.towards), el("strong", "", entry.terminals[this.end].replaceAll("/", "/\u200b")));
    swap.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15l-4-4M20 15H5l4 4"/></svg>');
    swap.addEventListener("click", () => {
      this.show(this.line, 1 - this.end);
      this.shadowRoot.querySelector(".swap").focus();
      this.dispatchEvent(new CustomEvent("direction", { detail: { end: this.end }, bubbles: true }));
    });
    head.append(badge, swap, favouriteStar("line", this.line, `la linea ${this.line}`));

    const trouble = lineTrouble(this.line)[0];
    const state = el("p", "state");
    state.append(
      el("span", "kind", LINE_DETAIL_LABELS.kinds[entry.mode]),
      el("span", "pill" + (trouble ? " pill--trouble" : ""), trouble ? trouble.whatHappens : LINE_DETAIL_LABELS.regular)
    );

    const notices = document.createElement("line-notices");
    const list = el("ol", "rail" + (entry.mode === "metro" ? " rail--metro" : ""));
    if (entry.mode === "metro") list.style.setProperty("--rail", `var(--line-${this.line.toLowerCase()})`);
    list.append(...lineStopsTowards(this.line, this.end).map((stop, i) => this.stop(stop, i, el)));

    this.shadowRoot.replaceChildren(this.styleTag(), head, state, notices, el("h2", "title", LINE_DETAIL_LABELS.stops), list);
    notices.show(this.line);
    this.mark(0);
  }

  badge(entry, small) {
    const badge = document.createElement("line-badge");
    badge.setAttribute("line", entry.line);
    badge.setAttribute("mode", entry.mode);
    if (small) badge.setAttribute("small", "");
    return badge;
  }

  stop(stop, i, el) {
    const item = el("li", "stop");
    const pick = el("button", "stop__pick");
    pick.type = "button";
    pick.append(el("span", "stop__name", stop.name), el("span", "stop__when", i === 0 ? LINE_DETAIL_LABELS.start : LINE_DETAIL_LABELS.minutes(stop.minutes)));
    const others = linesAt(stop.name).filter((entry) => entry.line !== this.line);
    if (others.length) {
      const badges = el("span", "stop__lines");
      badges.append(...others.map((entry) => this.badge(entry, true)));
      pick.append(badges);
    }
    pick.addEventListener("click", () => {
      this.mark(i);
      this.dispatchEvent(new CustomEvent("stop-picked", { detail: { step: i }, bubbles: true }));
    });
    item.append(pick);
    const known = MOCK_STOPS.find((s) => s.name === stop.name);
    if (known) {
      const entryEnd = LINE_NETWORK.get(this.line).terminals[this.end];
      const go = el("a", "stop__go");
      // Quello che serve per tornare qui, sulla stessa linea e nello stesso verso.
      const way = new URLSearchParams(location.search);
      for (const [key, value] of Object.entries({ stop: known.id, line: this.line, dest: entryEnd, from: "line" })) way.set(key, value);
      go.href = `../index.html?${way}`;
      go.setAttribute("aria-label", LINE_DETAIL_LABELS.arrivals(stop.name));
      go.textContent = LINE_DETAIL_LABELS.go;
      go.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>');
      item.append(go);
    }
    return item;
  }

  /* Quale fermata sta guardando il cursore della mappa. */
  mark(step, scroll) {
    this.shadowRoot.querySelectorAll(".stop").forEach((item, i) => {
      item.classList.toggle("stop--on", i === step);
      item.querySelector(".stop__pick").toggleAttribute("aria-current", i === step);
      if (scroll && i === step) item.scrollIntoView({ block: "nearest" });
    });
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-md); }
      p, ol { margin: 0; padding: 0; list-style: none; }
      button { font: inherit; color: inherit; text-align: left; cursor: pointer; background: none; border: 0; padding: 0; }
      button:focus-visible, a:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      svg { width: 22px; height: 22px; fill: none; stroke: var(--accent); stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }

      .head { display: flex; align-items: center; gap: var(--space-md); }
      .swap { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-xs); min-height: 46px; padding: var(--space-xs) var(--space-lg); border: 1px solid var(--line); border-radius: var(--radius-md); }
      .swap strong { flex: 1; min-width: 0; line-height: 1.25; }
      .swap svg { flex: none; }
      .state { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-sm) var(--space-md); }
      .kind { color: var(--muted); font-size: var(--text-size-small); }
      .pill { color: var(--ok); font-size: var(--text-size-small); font-weight: 600; }
      .pill--trouble { padding: 5px 12px; border-radius: var(--radius-sm); background: var(--warn-bg); color: var(--warn); font-weight: 700; }
      .title { margin: var(--space-sm) 0 0; font-size: 18px; }

      /* Il binario: il colore della linea, un cerchio per fermata. */
      .rail { --rail: var(--line-surface); }
      .stop { position: relative; display: flex; align-items: center; padding-left: 32px; border-radius: var(--radius-md); }
      .stop::before { content: ""; position: absolute; left: 7px; top: 0; bottom: 0; width: 8px; background: var(--rail); }
      .stop:first-child::before { top: 50%; }
      .stop:last-child::before { bottom: 50%; }
      .stop::after { content: ""; position: absolute; left: 4px; top: calc(50% - 7px); width: 14px; height: 14px; border-radius: 50%; background: var(--card); border: 2px solid var(--rail); }
      .stop--on::after { border: 4px solid var(--route-end); left: 2px; top: calc(50% - 9px); width: 18px; height: 18px; }
      .stop__pick { flex: 1; min-width: 0; min-height: 56px; display: flex; flex-direction: column; justify-content: center; gap: 2px; padding: var(--space-sm) 0; }
      .stop__name { font-weight: 600; }
      .stop--on .stop__name { font-weight: 800; }
      .stop__when { color: var(--muted); font-size: var(--text-size-small); }
      .stop__lines { display: flex; flex-wrap: wrap; gap: var(--space-xs); margin-top: 2px; }
      .stop__go { flex: none; display: flex; align-items: center; min-height: 44px; color: var(--accent); font-size: var(--text-size-small); font-weight: 700; text-decoration: none; }
      .stop__go svg { width: 18px; height: 18px; }
    `;
    return style;
  }
}

customElements.define("line-detail", LineDetail);
