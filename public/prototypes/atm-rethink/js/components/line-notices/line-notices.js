/* <line-notices> — gli avvisi in corso su una linea, nel suo dettaglio e in quello di un arrivo:
   il riquadro "Avvisi" dell'app ATM (app-as-is/mac-2026-12-01/linea-m3). Aprendo un avviso si
   leggono il motivo e fin dove arriva, con le parole di <disruption-notices> (U08).

   `show(line)` lo riempie; senza avvisi non compare.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const LINE_NOTICES_LABELS = { title: "Avvisi" };

class LineNotices extends HTMLElement {
  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
  }

  show(line) {
    const found = lineTrouble(line);
    this.hidden = found.length === 0;
    const box = document.createElement("section");
    const title = document.createElement("h2");
    title.textContent = LINE_NOTICES_LABELS.title;
    box.append(title, ...found.map((d) => this.notice(d)));
    this.shadowRoot.replaceChildren(this.styleTag(), box);
  }

  notice(disruption) {
    const item = document.createElement("details");
    const head = document.createElement("summary");
    head.innerHTML = '<span class="cone"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 4h5l4 14h-13zM8 10h8M6.8 14.5h10.4M4 20h16"/></svg></span>';
    head.append(Object.assign(document.createElement("span"), { className: "what", textContent: disruption.whatHappens }));
    const L = DISRUPTION_LABELS;
    const stops = disruption.stopIds.map((id) => MOCK_STOPS.find((s) => s.id === id)?.name || id);
    const lines = [
      disruption.cause ? L.cause(disruption.cause) : L.causeUnknown,
      ...(disruption.more ? [disruption.more] : []),
      L.extent(disruption.lines, stops),
      ...(disruption.extentComplete ? [] : [L.extentPartial])
    ];
    item.append(head, ...lines.map((text) => Object.assign(document.createElement("p"), { textContent: text })));
    return item;
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      :host { display: block; }
      :host([hidden]) { display: none; }
      section { border: 1px solid var(--line); border-radius: var(--radius-md); padding: var(--space-md) var(--space-lg); }
      h2 { margin: 0 0 var(--space-xs); font-size: var(--text-size-section); }
      details + details { border-top: 1px solid var(--line); }
      summary { display: flex; align-items: center; gap: var(--space-md); min-height: 44px; cursor: pointer; list-style: none; }
      summary::-webkit-details-marker { display: none; }
      summary:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      summary::after { content: ""; width: 8px; height: 8px; margin-right: 4px; border-right: 2px solid var(--accent); border-bottom: 2px solid var(--accent); transform: translateY(-2px) rotate(45deg); }
      details[open] summary::after { transform: translateY(2px) rotate(-135deg); }
      .what { flex: 1; font-size: var(--text-size-body); }
      .cone { display: grid; place-items: center; width: 26px; height: 26px; border-radius: var(--radius-sm); background: var(--notice); }
      .cone svg { width: 17px; height: 17px; fill: none; stroke: var(--text); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
      p { margin: 0 0 var(--space-sm) 38px; color: var(--muted); font-size: var(--text-size-small); }
    `;
    return style;
  }
}

customElements.define("line-notices", LineNotices);
