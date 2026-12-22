/* <stop-arrivals> — U01 of knowledge-base/specs/stop-arrivals-view.md, showing the states
   of knowledge-base/specs/waiting-time-reliability-states.md (U04–U07).

   The arrivals of one stop: every line that serves it, and for each line the state its
   waiting time is in. The state is not this component's decision: js/waiting-time.js
   decides it from the data, and this file only shows it —
     time available     → the number, its age (U07) and one of two words (U06)
     update in progress → what is known, the last number with its age, and that the time is
                          not settled (U04)
     no reliable time   → a plain statement, and no number (U05)
   The place of the time is never left blank (U01), and a number the rule calls unreliable
   is never shown, however fresh it is.

   `show(stop, firstLine)` renders a stop; `firstLine` is the line that goes first, decided
   by the Context-aware first view spec, and may be null. With the `lead-only` attribute only
   the headline of `firstLine` is drawn, with the `context` slot under it.

   Self-sufficient per spec 00 R03: JavaScript, CSS and markup in this one file, shadow DOM,
   global tokens only. Vanilla, no library, no build step (foundation.md §2). */

const ARRIVAL_LABELS = {
  title: "Prossimi passaggi",
  // In cima: la cosa per cui si apre questa schermata. La riga sotto dice di quale linea
  // stiamo parlando, perché un numero senza la sua linea non serve a nessuno.
  leadLine: (line, destination) => `Linea ${line} per ${destination}`,
  minutes: "min",
  // The two arrivals behind the next one; nothing is said when the service has none.
  then: (minutes) => `poi ${minutes.join(" e ")} min`,
  usual: "la tua linea",
  // L'app ATM scrive la destinazione come "per <capolinea>": è la sua parola, e la riga
  // di arrivo è la sua riga (app-as-is/…-information-architecture.md).
  towards: (destination) => `per ${destination}`,
  // Le due cose che l'app vera mette sulla riga e che qui mancavano: se il mezzo è
  // accessibile, e se su quella linea c'è un disservizio in corso.
  accessible: "Mezzo accessibile",
  trouble: "Disservizio in corso su questa linea",
  // U07 — how old the value is, and U06 — the only two words there are.
  ago: (seconds) => {
    if (seconds < 10) return "ora";
    if (seconds < 120) return `${seconds} s fa`;
    return `${Math.round(seconds / 60)} min fa`;
  },
  updated: (ago) => `aggiornato ${ago}`,
  word: { fresh: "confermato", old: "approssimativo" },
  // U04 — in place of a bare "recalculating".
  updateArrived: "Sono arrivate nuove informazioni.",
  lastNumber: (minutes, ago) => `${ago === "ora" ? "Un attimo fa" : ago[0].toUpperCase() + ago.slice(1)} il tempo era ${minutes} min.`,
  neverANumber: "Per questa linea non c'era ancora nessun tempo.",
  notSettled: "Il tempo non è ancora definito.",
  // U05 — the plain statement, with no number and no reason.
  noReliableTime: "Per ora non sappiamo quando passa."
};

class StopArrivals extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    this.render();
    // The ages grow and the two bounds of the spec go off while the person is looking:
    // a number older than 2 minutes leaves, an update in progress runs out at 60 seconds.
    // Con il dito giù si aspetta: rifare la riga adesso si mangerebbe il tocco.
    this.clock = setInterval(() => { if (!this.pressed) this.render(); }, 1000);
    this.addEventListener("pointerdown", () => { this.pressed = true; });
    this.lift = () => { this.pressed = false; };
    for (const type of ["pointerup", "pointercancel"]) addEventListener(type, this.lift);
  }

  disconnectedCallback() {
    clearInterval(this.clock);
    for (const type of ["pointerup", "pointercancel"]) removeEventListener(type, this.lift);
  }

  /* Se su una linea c'è un disservizio in corso. Legge gli stessi dati di
     <disruption-notices>: la fonte è una sola, qui se ne prende solo il sì o il no. */
  hasTrouble(line) {
    if (typeof MOCK_DISRUPTIONS === "undefined" || !this.stop) return false;
    return MOCK_DISRUPTIONS.some(
      (d) => d.inForce && d.lines.includes(line)
    );
  }

  show(stop, firstLine, usualLine, hrefOf) {
    this.stop = stop;
    this.hrefOf = hrefOf || null;
    this.firstLine = firstLine || null;
    // La linea in cima e la linea che prendi di solito possono essere due cose diverse,
    // da quando si può scegliere quale sta in cima (<line-chips>): "la tua linea" segna
    // l'abitudine, non la posizione.
    this.usualLine = usualLine === undefined ? firstLine || null : usualLine || null;
    this.hidden = !stop;
    if (this.shadowRoot) this.render();
  }

  /* The number, with its age and its word. */
  timeAvailable(state) {
    const right = document.createElement("span");
    right.className = "time";

    const minutes = document.createElement("span");
    minutes.className = "minutes";
    minutes.textContent = state.minutes;
    const unit = document.createElement("span");
    unit.className = "unit";
    unit.textContent = ARRIVAL_LABELS.minutes;
    const head = document.createElement("span");
    head.className = "time__head";
    head.append(minutes, unit);
    right.append(head);

    // The two behind it, only where the service has them.
    if (state.then.length > 0) {
      const then = document.createElement("span");
      then.className = "then";
      then.textContent = ARRIVAL_LABELS.then(state.then);
      right.append(then);
    }

    const word = document.createElement("span");
    word.className = "word" + (state.fresh ? " word--fresh" : "");
    word.textContent = state.fresh ? ARRIVAL_LABELS.word.fresh : ARRIVAL_LABELS.word.old;
    const age = document.createElement("span");
    age.className = "age";
    age.textContent = ARRIVAL_LABELS.updated(ARRIVAL_LABELS.ago(state.ageSeconds));
    right.append(word, age);
    return right;
  }

  /* U04: what arrived, what was last known, and that the time is not settled. The stop and
     the line are in the header and in the badge of this row, so they are not said again. */
  updateInProgress(state) {
    const block = document.createElement("p");
    block.className = "update";
    block.textContent = [
      ARRIVAL_LABELS.updateArrived,
      state.known + ".",
      state.lastMinutes === null
        ? ARRIVAL_LABELS.neverANumber
        : ARRIVAL_LABELS.lastNumber(state.lastMinutes, ARRIVAL_LABELS.ago(state.lastMinutesAgeSeconds)),
      ARRIVAL_LABELS.notSettled
    ].join(" ");
    return block;
  }

  /* U05: the statement alone, no number. */
  noReliableTime() {
    const right = document.createElement("span");
    right.className = "state";
    right.textContent = ARRIVAL_LABELS.noReliableTime;
    return right;
  }

  arrivalItem(arrival) {
    const isFirst = arrival.line === this.usualLine;
    const state = waitingTimeState(arrival);
    const li = document.createElement("li");
    // La riga porta al dettaglio dell'arrivo, dove la pagina dice quale.
    const row = document.createElement(this.hrefOf ? "a" : "div");
    if (this.hrefOf) row.href = this.hrefOf(arrival);
    row.className = "arrival" + (isFirst ? " arrival--usual" : "");
    li.append(row);

    // Come si disegna una linea lo sa <line-badge>, qui e nelle altre due schermate.
    const badge = document.createElement("line-badge");
    badge.setAttribute("line", arrival.line);
    badge.setAttribute("mode", arrival.mode);

    const middle = document.createElement("span");
    const dest = document.createElement("span");
    dest.className = "dest";
    dest.textContent = ARRIVAL_LABELS.towards(arrival.destination);
    middle.append(dest);

    const marks = document.createElement("span");
    marks.className = "marks";
    /* Il segno del disservizio: lo stesso dato che il blocco qui sopra racconta per
       esteso (U08), qui ridotto al minimo — quale linea. Niente di nuovo, solo detto
       dove serve mentre si scorre l'elenco. */
    if (this.hasTrouble(arrival.line)) {
      const warn = document.createElement("span");
      warn.className = "mark mark--warn";
      warn.title = ARRIVAL_LABELS.trouble;
      warn.innerHTML = `<svg viewBox="0 0 24 24" role="img" aria-label="${ARRIVAL_LABELS.trouble}"><path d="M9.5 4h5l4 14h-13zM8 10h8M6.8 14.5h10.4M4 20h16"/></svg>`;
      marks.append(warn);
    }
    // Dove il campo non c'è il servizio non lo sa, e la riga tace: non è un "no".
    if (arrival.accessible === true) {
      const access = document.createElement("span");
      access.className = "mark mark--ok";
      access.title = ARRIVAL_LABELS.accessible;
      access.innerHTML = `<svg viewBox="0 0 24 24" role="img" aria-label="${ARRIVAL_LABELS.accessible}"><circle cx="12" cy="4.2" r="1.8"/><path d="M9.4 7.2v5h4.4l2.6 6M9.4 9.6A4.8 4.8 0 1 0 15 16.8"/></svg><svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m7.5 12.3 3 3 6-6.3"/></svg>`;
      marks.append(access);
    }
    if (marks.children.length) middle.append(marks);
    if (isFirst) {
      const note = document.createElement("span");
      note.className = "note";
      note.textContent = ARRIVAL_LABELS.usual;
      middle.append(note);
    }

    row.append(badge, middle);
    // Exactly one of the three, so the place of the time is never blank.
    if (state.name === "time-available") row.append(this.timeAvailable(state));
    else if (state.name === "no-reliable-time") row.append(this.noReliableTime());
    else row.append(document.createElement("span"), this.updateInProgress(state));
    if (this.hrefOf) row.insertAdjacentHTML("beforeend", '<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>');
    return li;
  }

  /* style.md regola 13 (moodboard/14) e l'impaginazione di moodboard/15: in cima sta una
     cosa sola, grande — quanto manca al prossimo passaggio della linea che prendi — e
     tutto il resto le sta sotto, più piccolo. Non è un'informazione in più: è la prima
     riga della lista, detta con il peso che ha. Dove non c'è un numero affidabile (U05)
     in cima va la frase, mai un numero. */
  lead(arrival) {
    const state = waitingTimeState(arrival);
    const box = document.createElement("div");
    box.className = "lead";

    const value = document.createElement("p");
    if (state.name === "time-available") {
      value.className = "lead__value";
      const number = document.createElement("span");
      number.textContent = state.minutes;
      const unit = document.createElement("span");
      unit.className = "lead__unit";
      unit.textContent = ARRIVAL_LABELS.minutes;
      value.append(number, unit);
    } else {
      value.className = "lead__value lead__value--none";
      value.textContent =
        state.name === "update-in-progress" ? ARRIVAL_LABELS.notSettled : ARRIVAL_LABELS.noReliableTime;
    }

    const line = document.createElement("p");
    line.className = "lead__line";
    line.textContent = ARRIVAL_LABELS.leadLine(arrival.line, arrival.destination);

    box.append(value, line);
    return box;
  }

  render() {
    const focused = [...this.shadowRoot.querySelectorAll("a")].indexOf(this.shadowRoot.activeElement);
    const box = document.createElement("div");
    if (this.stop) {
      const title = document.createElement("h2");
      title.textContent = ARRIVAL_LABELS.title;
      const list = document.createElement("ul");
      // The line that goes first, then the rest in the order the stop gives them.
      const ordered = [...this.stop.lines].sort(
        (a, b) => (b.line === this.firstLine) - (a.line === this.firstLine)
      );
      list.append(...ordered.map((a) => this.arrivalItem(a)));
      // Fra la riga grande e l'elenco passa quello che sta succedendo qui: gli avvisi
      // arrivano dalla pagina (<disruption-notices slot="notices">) e restano roba loro.
      // L'ordine è quello di moodboard/15: prima la cosa per cui sei qui, poi quello che
      // la disturba, poi tutto il resto.
      const notices = document.createElement("slot");
      notices.name = "notices";
      notices.className = "notices";
      // Sotto il numero, le due cose che lo contestualizzano (che fermata è, quanto dista):
      // è il posto che in moodboard/15 hanno le pillole degli orari, sotto "19 min".
      const context = document.createElement("slot");
      context.name = "context";
      context.className = "context";
      /* Tutto quello che si dice della linea davanti sta in una cornice sola attaccata al suo
         nome: il suo avviso, quello che dicono gli altri alla fermata, la domanda. Prima erano
         tre riquadri con tre intestazioni e si leggevano come tre argomenti diversi, mentre
         parlano tutti della stessa linea (deciso il 17/12/2026). Dentro ci vanno gli elementi
         con slot="about", nell'ordine in cui la pagina li dichiara. */
      const about = document.createElement("slot");
      about.name = "about";
      const block = document.createElement("div");
      block.className = "about";
      block.append(about);
      // Con `lead-only` resta solo la riga grande, con la sua fermata sotto: è quello che la
      // pagina di una linea mette in cima (style.md regola 17).
      /* L'ordine: la linea che sei venuta a guardare con tutto quello che la riguarda, poi
         quello che succede alle altre linee della fermata, poi l'elenco dei passaggi. Prima
         il blocco della linea stava dopo gli avvisi di tutte le linee, e per arrivare alla
         propria si leggevano prima quelle degli altri (17/12/2026). */
      if (this.hasAttribute("lead-only")) box.append(this.lead(ordered[0]), context);
      else box.append(this.lead(ordered[0]), context, block, notices, title, list);
    }
    this.shadowRoot.replaceChildren(this.styleTag(), box);
    // Rifacendo le righe si perde quella che aveva il fuoco: la si ridà.
    if (focused >= 0) this.shadowRoot.querySelectorAll("a")[focused]?.focus({ preventScroll: true });
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      :host { display: block; }
      /* display:block on the host beats the browser's own [hidden] rule, so say it again. */
      :host([hidden]) { display: none; }
      /* Il margine che il browser dà ai paragrafi è 1em: su un carattere da 46px sono 46px
         sopra e sotto, e la riga grande galleggiava lontana da tutto. */
      p { margin: 0; }

      /* Il titolo della schermata, nel senso di moodboard/15: una cosa sola, grande, e
         sotto la riga che la spiega. */
      .lead { margin: 0 0 var(--space-lg); }
      .lead__value {
        font-family: var(--font-display);
        font-weight: var(--weight-display);
        letter-spacing: var(--tracking-display);
        font-size: var(--text-size-lead);
        line-height: .88;
      }
      .lead__value--none {
        font-size: var(--text-size-section);
        font-family: var(--font-ui);
        font-weight: var(--weight-title);
        letter-spacing: var(--tracking-title);
        line-height: 1.2;
      }
      .lead__unit {
        font-family: var(--font-ui);
        font-weight: 600;
        font-size: var(--text-size-section);
        letter-spacing: 0;
        color: var(--muted);
        margin-left: var(--space-sm);
      }
      .lead__line { color: var(--muted); font-size: var(--text-size-body); margin-top: var(--space-xs); }
      .notices { display: block; margin-bottom: var(--space-lg); }
      /* Il blocco della linea: le sue cose una sotto l'altra, staccate dal resto. Niente
         cornice, perché una cornice vuota resterebbe disegnata quando la linea non ha né
         avvisi né domanda. Il distacco fra l'avviso e la domanda era troppo stretto, i due
         si confondevano in un'unica massa di testo (18/12/2026): ora quanto fra due blocchi
         diversi altrove in questo file (.lead, .notices). */
      .about { display: grid; gap: var(--space-lg); margin-bottom: var(--space-md); }
      .context { display: block; margin: calc(-1 * var(--space-sm)) 0 var(--space-lg); }
      :host([lead-only]) .context { margin-bottom: 0; }

      h2 {
        font-size: var(--text-size-section);
        margin: 0 0 var(--space-sm);
      }
      ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-sm); }

      .arrival {
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: var(--radius-lg);
        padding: var(--space-md) var(--space-lg);
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto 14px;
        color: inherit;
        text-decoration: none;
        gap: var(--space-sm);
        align-items: center;
      }
      a.arrival:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      .go { grid-column: 4; grid-row: 1; width: 18px; height: 18px; fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .arrival--usual { border-color: var(--accent); }

      .dest { font-weight: 600; display: block; line-height: 1.2; }
      /* I due segni della riga stanno sotto la destinazione, piccoli: style.md regola 13
         dice che in una riga una cosa sola può essere urgente, e qui è il triangolo. */
      .marks { display: inline-flex; gap: var(--space-xs); margin-top: 3px; }
      .mark svg { width: 15px; height: 15px; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
      .mark { display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 7px; border-radius: var(--radius-md); }
      /* Il cono giallo e la pillola verde dell'app ATM. */
      .mark--warn { background: var(--notice); border-radius: var(--radius-sm); padding: 0 4px; }
      .mark--warn svg { stroke: var(--text); }
      .mark--ok { background: var(--ok-bg); }
      .mark--ok svg { stroke: var(--text); }
      .mark--ok .tick { width: 14px; height: 14px; stroke: none; }
      .mark--ok .tick circle { fill: var(--ok); }
      .mark--ok .tick path { stroke: var(--card); stroke-width: 2.6; }
      .note { display: block; margin-top: 3px; color: var(--muted); font-size: var(--text-size-small); }

      .time { text-align: right; display: grid; gap: 2px; max-width: 128px; }
      .time__head { display: block; }
      .minutes {
        /* R04: i minuti all'arrivo sono uno dei numeri per cui il token esiste
           (css/style.css, --text-size-display), non una misura di questo file. */
        font-size: var(--text-size-display);
        line-height: 1;
        font-family: var(--font-display);
        font-weight: var(--weight-display);
        letter-spacing: var(--tracking-display);
      }
      .unit { color: var(--muted); font-size: var(--text-size-small); margin-left: var(--space-xs); }
      .then { color: var(--muted); font-size: var(--text-size-small); }
      /* style.md regola 13 (moodboard/14): in una riga una sola cosa può essere urgente.
         "Approssimativo" non lo è — è una precisazione, e in rosso su ogni riga toglieva
         il rosso a quello che conta davvero. Le due parole di U06 restano distinte:
         verde e grigio. */
      .word { font-size: 11px; color: var(--muted); font-weight: 600; letter-spacing: .04em; text-transform: uppercase; }
      .word--fresh { color: var(--ok); }
      .age { font-size: 11px; color: var(--muted); line-height: 1.3; }

      .state {
        color: var(--muted);
        font-size: var(--text-size-small);
        max-width: 132px;
        text-align: right;
        line-height: 1.3;
      }
      /* The sentence of an update in progress needs the width of the row, not the narrow
         column the numbers live in. */
      .update {
        grid-column: 1 / -1;
        margin: var(--space-xs) 0 0;
        color: var(--muted);
        font-size: var(--text-size-small);
        line-height: 1.4;
      }
    `;
    return style;
  }
}

/* Self-check for what U01 needs from the data: a stop is reached by the code on its sign,
   and every line in the list names where it goes. The states of the times are checked in
   js/waiting-time.js. */
(function checkArrivalsData() {
  for (const stop of MOCK_STOPS) {
    if (!stop.code) console.error(`data/stops-and-arrivals.js: la fermata "${stop.id}" non ha il numero della pensilina`);
    for (const line of stop.lines) {
      if (!line.destination) {
        console.error(`data/stops-and-arrivals.js: ${stop.id} / ${line.line} non dice dove va`);
      }
    }
  }
})();

customElements.define("stop-arrivals", StopArrivals);
