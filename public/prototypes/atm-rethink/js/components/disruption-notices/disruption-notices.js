/* <disruption-notices> — U08 and U09 of knowledge-base/specs/disruption-notice.md.

   Each notice is a row that opens in place: closed it says the line, what happens and why —
   never a status word alone — and opening it says how far it reaches (Giulia, 01/12/2026).

   At a stop, gives the notices of the disruptions that cover that stop and the lines that
   serve it, and nothing else: one notice per covered line, each naming its line. Every
   notice carries the cause and the extent in words — never a status word on its own — and
   where the cause or the extent is not known, it says so. A disruption that has ended
   carries no notice.

   Reads MOCK_DISRUPTIONS (data/service-disruptions.js) and MOCK_STOPS
   (data/stops-and-arrivals.js), for the names of the stops an extent covers.
   `show(stop)` gives the notices of that stop; `show(null)` clears them.

   Self-sufficient per spec 00 R03: JavaScript, CSS and markup in this one file, shadow DOM,
   global tokens only. Vanilla, no library, no build step (foundation.md §2). */

const DISRUPTION_LABELS = {
  title: "Avvisi",
  // La forma breve, per la riga che galleggia sulla mappa.
  compact: (what, lines) => `${what} · ${lines.join(", ")}`,
  compactMore: (n) => `+${n}`,
  compactSpoken: (what, lines, more) =>
    `${what}, ${lines.length === 1 ? "linea" : "linee"} ${lines.join(", ")}` +
    (more ? `, e ${more === 1 ? "un altro avviso" : `altri ${more} avvisi`}` : "") + ". Leggi gli avvisi",
  dismiss: "Chiudi l'avviso",
  line: (line) => `Linea ${line}`,
  cause: (text) => `Motivo: ${text[0].toLowerCase()}${text.slice(1)}`,
  causeUnknown: "Non si sa ancora perché",
  extent: (lines, stops) => {
    const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} e ${list.at(-1)}` : list[0]);
    return `Dove: ${lines.length === 1 ? "linea" : "linee"} ${and(lines)}, ${stops.length === 1 ? "fermata" : "fermate"} ${and(stops)}.`;
  },
  // No notice says how long it will last: ATM publishes no expected duration (concept 10,
  // cut), and no notice suggests another line: that is outside this spec.
  extentPartial: "Non si sa se riguarda altre linee o altre fermate."
};

class DisruptionNotices extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    this.render();
  }

  /* U09 — which notices this stop shows: the ones in force whose extent covers this stop
     and one of the lines that serve it, one notice per covered line. */
  noticesFor(stop) {
    if (!stop) return [];
    const linesHere = [...new Set(stop.lines.map((l) => l.line))];
    const notices = [];
    for (const disruption of MOCK_DISRUPTIONS) {
      if (!disruption.inForce) continue;
      // U08: una linea è toccata quando l'estensione la copre, "wherever on the line the
      // disruption itself is". Quindi quello che decide è la linea, non l'elenco delle
      // fermate: chi aspetta il 9 qui è toccato da un cantiere sul 9 due fermate più in là.
      // L'elenco delle fermate resta nell'estensione, che dice dov'è il disservizio.
      for (const line of linesHere) {
        if (disruption.lines.includes(line)) notices.push({ disruption, line });
      }
    }
    return notices;
  }

  show(stop, line = null) {
    // Cambiando fermata l'avviso torna: era stato messo via per quella di prima, non per
    // sempre (moodboard/12, la scheda che si chiude con la X e non torna da sola).
    if (stop !== this.stop) this.dismissed = false;
    this.stop = stop;
    // Gli avvisi della linea che stai guardando vengono prima: con il 9 scelto, il primo
    // non può essere quello della M3 (agent test 14/12/2026, task 2). L'ordinamento è stabile.
    const all = this.noticesFor(stop).sort((a, b) => (b.line === line) - (a.line === line));
    /* `other-lines` toglie non solo gli avvisi della linea davanti, ma anche gli stessi
       disservizi visti da un'altra linea: uno sciopero che ferma M3 e 9 è un avviso solo, e
       sopra è già scritto, con l'elenco delle linee che tocca. Ripeterlo sotto come "Linea M3"
       sarebbe la stessa frase due volte nella stessa schermata. */
    this.notices = this.onlyLine ? all.filter((n) => n.line === line)
      : this.withoutLine ? all.filter((n) => !line || !n.disruption.lines.includes(line))
      : all;
    this.hidden = this.notices.length === 0 || (this.compact && this.dismissed);
    if (this.shadowRoot) this.render();
  }

  get compact() {
    return this.hasAttribute("compact");
  }

  /* Lo stesso elenco si divide in due posti: `for-line` sta sotto il nome della linea che stai
     guardando e tiene solo i suoi avvisi, senza titolo e senza ripetere "Linea 9" — l'ha già
     detto la riga grande sopra. `other-lines` tiene tutti gli altri, con il suo titolo, perché
     riguardano la fermata e non la linea davanti. Deciso il 17/12/2026: tutto quello che si
     dice della linea scelta sta in un posto solo. */
  get onlyLine() {
    return this.hasAttribute("for-line");
  }

  get withoutLine() {
    return this.hasAttribute("other-lines");
  }

  /* La forma breve: una riga sola sulla mappa, con il primo disservizio, le linee di questa
     fermata che tocca e quanti altri ce ne sono. Toccandola si va agli avvisi per esteso
     (U08), nel foglio; la X la mette via. */
  compactCard() {
    const first = this.notices[0].disruption;
    const lines = this.notices.filter((n) => n.disruption === first).map((n) => n.line);
    const more = new Set(this.notices.map((n) => n.disruption)).size - 1;

    const card = document.createElement("article");
    card.className = "flag";
    const open = document.createElement("button");
    open.type = "button";
    open.className = "flag__open";
    open.setAttribute("aria-label", DISRUPTION_LABELS.compactSpoken(first.whatHappens, lines, more));
    open.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5 21 19.5H3z"/><path d="M12 10v4M12 16.6v.2"/></svg>';
    const text = document.createElement("span");
    text.className = "flag__text";
    text.textContent = DISRUPTION_LABELS.compact(first.whatHappens, lines);
    open.append(text);
    if (more > 0) {
      const count = document.createElement("span");
      count.className = "flag__more";
      count.textContent = DISRUPTION_LABELS.compactMore(more);
      open.append(count);
    }
    open.addEventListener("click", () => this.dispatchEvent(new CustomEvent("open-notices", { bubbles: true })));

    const close = document.createElement("button");
    close.type = "button";
    close.className = "flag__close";
    close.setAttribute("aria-label", DISRUPTION_LABELS.dismiss);
    close.textContent = "✕";
    close.addEventListener("click", () => {
      this.dismissed = true;
      this.hidden = true;
    });

    card.append(open, close);
    return card;
  }

  stopNames(stopIds) {
    return stopIds.map((id) => MOCK_STOPS.find((s) => s.id === id)?.name || id);
  }

  noticeCard({ disruption, line }) {
    const text = (tag, className, value) => Object.assign(document.createElement(tag), { className, textContent: value });
    const card = document.createElement("details");
    card.className = "notice" + (disruption.kind === "sciopero" ? " notice--sciopero" : "");
    // Rifacendo la schermata resta aperto quello che si stava leggendo.
    const key = `${disruption.id}|${line}`;
    this.opened ??= new Set();
    card.open = this.opened.has(key);
    card.addEventListener("toggle", () => this.opened[card.open ? "add" : "delete"](key));

    const head = document.createElement("summary");
    const words = document.createElement("span");
    words.className = "words";
    // U08: the cause in its own words, or the statement that it is not known — never nothing.
    const cause = disruption.cause
      ? text("span", "sub", this.onlyLine ? disruption.cause : DISRUPTION_LABELS.cause(disruption.cause))
      : text("span", "sub sub--warn", DISRUPTION_LABELS.causeUnknown);
    words.append(
      // Sotto il nome della linea il suo numero è già scritto una riga sopra: ripeterlo
      // farebbe leggere "Linea 9" due volte di fila.
      ...(this.onlyLine ? [] : [text("span", "line", DISRUPTION_LABELS.line(line))]),
      text("span", "what", disruption.whatHappens),
      /* Stretti: cosa succede e perché sulla stessa riga, separati da un punto. La parola
         "Motivo:" se ne va — il motivo si riconosce dal fatto che è lì — ma il motivo resta,
         che è tutto quello che U08 chiede. */
      ...(this.onlyLine ? [text("span", "sep", " · ")] : []),
      cause
    );
    head.append(words);
    card.append(head);
    if (disruption.more) card.append(text("p", "more", disruption.more));
    card.append(
      text("p", "sub", DISRUPTION_LABELS.extent(disruption.lines, this.stopNames(disruption.stopIds)))
    );
    if (!disruption.extentComplete) card.append(text("p", "sub sub--warn", DISRUPTION_LABELS.extentPartial));
    return card;
  }

  render() {
    const box = document.createElement("div");
    if (this.compact) {
      if (this.notices && this.notices.length > 0) box.append(this.compactCard());
      this.shadowRoot.replaceChildren(this.styleTag(), box);
      return;
    }
    if (this.notices && this.notices.length > 0) {
      const cards = this.notices.map((n) => this.noticeCard(n));
      if (this.onlyLine) box.append(...cards);
      else {
        const title = document.createElement("h2");
        title.textContent = DISRUPTION_LABELS.title;
        box.append(title, ...cards);
      }
    }
    this.shadowRoot.replaceChildren(this.styleTag(), box);
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      :host { display: block; }
      /* display:block on the host beats the browser's own [hidden] rule, so say it again. */
      :host([hidden]) { display: none; }
      p { margin: 0; }
      h2 {
        font-size: var(--text-size-section);
        margin: 0 0 var(--space-sm);
      }
      .notice {
        /* style.md rule 10: the card is greyscale and only the edge carries the warning. */
        background: var(--card);
        border: 1px solid var(--line);
        border-left: 4px solid var(--warn);
        border-radius: var(--radius-md);
        padding: 0 var(--space-lg);
      }
      summary { display: flex; align-items: center; gap: var(--space-md); padding: var(--space-sm) 0; cursor: pointer; list-style: none; }
      summary::-webkit-details-marker { display: none; }
      summary:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      summary::after { content: ""; flex: none; width: 8px; height: 8px; margin-right: 4px; border-right: 2px solid var(--accent); border-bottom: 2px solid var(--accent); transform: translateY(-2px) rotate(45deg); }
      [open] summary::after { transform: translateY(2px) rotate(-135deg); }
      .words { flex: 1; min-width: 0; display: grid; }
      .notice p { padding-bottom: var(--space-sm); }
      .notice + .notice { margin-top: var(--space-sm); }
      .line {
        font-size: var(--text-size-small);
        font-weight: 700;
        letter-spacing: .04em;
        color: var(--warn);
      }
      .what { font-weight: 600; }
      .sub { color: var(--muted); font-size: var(--text-size-small); }
      /* Uno sciopero riguarda chiunque prenda quella linea, non solo chi è alla fermata
         adesso: più pieno degli altri avvisi, come .notice--now in <notices-list>. */
      .notice--sciopero { background: var(--warn-bg); border-color: var(--warn); }
      .notice--sciopero .sub { color: var(--text); }
      /* Dentro il blocco di una linea la scheda prende lo spazio che toglie ai passaggi: si
         stringe il più possibile, e cosa succede e perché stanno su una riga sola. Resta
         tutto quello che la spec chiede, in meno centimetri (17/12/2026). */
      :host([for-line]) .notice { padding: 0 var(--space-sm); font-size: var(--text-size-body); }
      :host([for-line]) summary { padding: 6px 0; gap: var(--space-sm); }
      :host([for-line]) .words { display: block; }
      :host([for-line]) .what, :host([for-line]) .sub { display: inline; }
      .sep { color: var(--muted); }
      .sub--warn { color: var(--warn); }
      /* L'informazione che aiuta a decidere si legge prima del resto. */
      .more { margin: 0; color: var(--text); font-size: var(--text-size-small); font-weight: 600; }

      /* La scheda che galleggia sulla mappa: sta sopra il terreno, quindi porta la sua
         ombra, e il colore è quello dell'avviso — l'unica cosa colorata qui sopra. */
      .flag {
        display: flex;
        align-items: center;
        height: 40px;
        background: var(--card);
        border-left: 4px solid var(--warn);
        border-radius: var(--radius-md);
        box-shadow: 0 2px 12px rgba(0, 0, 0, .18);
      }
      .flag button { height: 100%; border: 0; background: none; color: var(--text); font: inherit; cursor: pointer; }
      .flag button:focus-visible { outline: var(--focus-ring); outline-offset: -2px; }
      .flag__open {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        padding: 0 0 0 var(--space-md);
        text-align: left;
      }
      .flag__open svg { flex: none; width: 17px; height: 17px; fill: none; stroke: var(--warn); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .flag__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--text-size-small); font-weight: 600; }
      .flag__more { flex: none; padding: 0 7px; border-radius: 999px; background: var(--warn); color: var(--card); font-size: 12px; font-weight: 700; line-height: 20px; }
      .flag .flag__close { flex: none; width: 40px; color: var(--muted); font-size: 15px; }
    `;
    return style;
  }
}

// Self-check: a notice that names a stop or a line the prototype does not have would be a
// notice nobody can ever see, and an extent that cannot be written.
(function checkDisruptions() {
  for (const d of MOCK_DISRUPTIONS) {
    for (const stopId of d.stopIds) {
      if (!MOCK_STOPS.some((s) => s.id === stopId)) {
        console.error(`data/service-disruptions.js: "${d.id}" riguarda la fermata "${stopId}", che non esiste`);
      }
    }
    const reachable = d.stopIds.some((stopId) => {
      const stop = MOCK_STOPS.find((s) => s.id === stopId);
      return stop && stop.lines.some((l) => d.lines.includes(l.line));
    });
    if (!reachable) {
      console.error(`data/service-disruptions.js: "${d.id}" non tocca nessuna linea delle fermate che copre: non comparirà mai`);
    }
    if (typeof d.inForce !== "boolean" || typeof d.extentComplete !== "boolean") {
      console.error(`data/service-disruptions.js: "${d.id}" non dice se è ancora in corso o se l'estensione è completa`);
    }
  }
})();

customElements.define("disruption-notices", DisruptionNotices);
