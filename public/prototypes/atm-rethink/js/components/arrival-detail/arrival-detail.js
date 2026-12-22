/* <arrival-detail> — una linea a una fermata, dell'app ATM
   (app-as-is/mac-2026-12-01/arrivo-dettaglio): il prossimo arrivo, l'accessibilità a parole, gli
   avvisi della linea e l'orario per tipo di giorno. Deciso dall'owner il 01/12/2026.
   In mezzo, le due domande a chi è lì (<service-ask>): se il mezzo è passato e quanto è pieno.

   Il prossimo arrivo è in uno dei tre stati di U04–U07, con le stesse parole di <stop-arrivals>:
   nessun numero dove non è affidabile, e l'orario sotto si dichiara previsto, perché non si
   legga al suo posto.

   `show(stop, arrival, lineHref)` lo riempie.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const ARRIVAL_DETAIL_LABELS = {
  line: "Vedi la linea",
  next: "Prossimo arrivo",
  accessible: "Il mezzo in arrivo ha la pedana per salire in carrozzina.",
  notAccessible: "Il mezzo in arrivo non ha la pedana per salire in carrozzina.",
  timetable: "Orario previsto",
  timetableNote: "Dice quando il passaggio è previsto, non quando arriva il mezzo.",
  days: { weekday: "Lun/Ven", saturday: "Sabato", holiday: "Festivo" },
  hour: "Ore",
  passages: "Passaggi",
  every: (n) => `Ogni ${n} min`,
  valid: (date) => `In vigore dal ${date}`
};

// Il giorno di servizio comincia prima dell'alba: le ore dopo mezzanotte stanno in fondo.
const ARRIVAL_DETAIL_HOURS = [...Array(24).keys()].map((h) => (h + 5) % 24);

class ArrivalDetail extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    // Un numero invecchia mentre lo si guarda: oltre i due minuti se ne va (U07).
    this.clock = setInterval(() => this.renderNext(), 1000);
  }

  disconnectedCallback() {
    clearInterval(this.clock);
  }

  show(stop, arrival, lineHref) {
    this.arrival = arrival;
    const day = new Date().getDay();
    this.day = day === 0 ? "holiday" : day === 6 ? "saturday" : "weekday";

    const head = this.el("header", "head");
    const badge = document.createElement("line-badge");
    badge.setAttribute("line", arrival.line);
    badge.setAttribute("mode", arrival.mode);
    const link = this.el("a", "link", ARRIVAL_DETAIL_LABELS.line);
    link.href = lineHref;
    head.append(badge, this.el("strong", "dest", ARRIVAL_LABELS.towards(arrival.destination)), link);

    this.next = this.el("section", "box");
    // I passaggi dietro al primo si disegnano come in Cerca: lo stesso dato, lo stesso disegno.
    this.timeline = document.createElement("arrival-line");
    this.timeline.show({ lines: [arrival] }, arrival.line);
    const notices = document.createElement("line-notices");
    this.table = this.el("section", "box");
    // Le due domande a chi è lì: se il mezzo è passato e com'è a bordo. Sono <service-ask>,
    // lo stesso componente che la schermata degli arrivi usa dove l'app non sa il tempo.
    const asks = ["passed", "onboard"].map((kind) => {
      const ask = document.createElement("service-ask");
      ask.setAttribute("kind", kind);
      return ask;
    });
    this.shadowRoot.replaceChildren(this.styleTag(), head, this.next, ...asks, notices, this.table);
    for (const ask of asks) ask.show(arrival, stop);
    notices.show(arrival.line);
    this.renderNext();
    this.renderTable();
  }

  el(tag, cls, text) {
    return Object.assign(document.createElement(tag), { className: cls || "", textContent: text ?? "" });
  }

  renderNext() {
    if (!this.next) return;
    const state = waitingTimeState(this.arrival);
    const out = [this.el("h2", "", ARRIVAL_DETAIL_LABELS.next)];
    if (state.name === "time-available") {
      const value = this.el("p", "value");
      value.append(this.el("span", "value__number", state.minutes), this.el("span", "value__unit", ARRIVAL_LABELS.minutes));
      const word = this.el("p", "sub");
      word.append(
        this.el("span", "word" + (state.fresh ? " word--fresh" : ""), state.fresh ? ARRIVAL_LABELS.word.fresh : ARRIVAL_LABELS.word.old),
        this.el("span", "", ` · ${ARRIVAL_LABELS.updated(ARRIVAL_LABELS.ago(state.ageSeconds))}`)
      );
      out.push(value, this.timeline, word);
    } else if (state.name === "update-in-progress") {
      out.push(this.el("p", "", [
        ARRIVAL_LABELS.updateArrived, state.known + ".",
        state.lastMinutes === null ? ARRIVAL_LABELS.neverANumber : ARRIVAL_LABELS.lastNumber(state.lastMinutes, ARRIVAL_LABELS.ago(state.lastMinutesAgeSeconds)),
        ARRIVAL_LABELS.notSettled
      ].join(" ")));
    } else {
      out.push(this.el("p", "", ARRIVAL_LABELS.noReliableTime));
    }
    // Dove il campo non c'è il servizio non lo sa, e si tace: non è un "no".
    const { accessible } = this.arrival;
    if (typeof accessible === "boolean") {
      const line = this.el("p", "access" + (accessible ? " access--yes" : ""));
      line.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.2" r="1.8"/><path d="M9.4 7.2v5h4.4l2.6 6M9.4 9.6A4.8 4.8 0 1 0 15 16.8"/></svg>';
      line.append(this.el("span", "", accessible ? ARRIVAL_DETAIL_LABELS.accessible : ARRIVAL_DETAIL_LABELS.notAccessible));
      out.push(line);
    }
    this.next.replaceChildren(...out);
  }

  renderTable() {
    const days = this.el("div", "days");
    days.setAttribute("role", "group");
    for (const [id, label] of Object.entries(ARRIVAL_DETAIL_LABELS.days)) {
      const button = this.el("button", "day" + (id === this.day ? " day--on" : ""), label);
      button.type = "button";
      button.setAttribute("aria-pressed", String(id === this.day));
      button.addEventListener("click", () => {
        this.day = id;
        this.renderTable();
        this.table.querySelector(".day--on").focus();
      });
      days.append(button);
    }

    const bands = MOCK_TIMETABLES[this.arrival.mode][this.day];
    const now = new Date().getHours();
    const table = this.el("table");
    table.innerHTML = `<thead><tr><th scope="col">${ARRIVAL_DETAIL_LABELS.hour}</th><th scope="col">${ARRIVAL_DETAIL_LABELS.passages}</th></tr></thead>`;
    const body = this.el("tbody");
    for (const hour of ARRIVAL_DETAIL_HOURS) {
      const band = bands.find((b) => hour >= b.from && hour <= b.to);
      const row = this.el("tr", hour === now ? "now" : "");
      row.append(
        Object.assign(this.el("th", "", hour), { scope: "row" }),
        this.el("td", "", !band ? "–" : band.at ? band.at.join("  ") : ARRIVAL_DETAIL_LABELS.every(band.every))
      );
      body.append(row);
    }
    table.append(body);
    this.table.replaceChildren(
      this.el("h2", "", ARRIVAL_DETAIL_LABELS.timetable), this.el("p", "sub", ARRIVAL_DETAIL_LABELS.timetableNote),
      days, table, this.el("p", "sub", ARRIVAL_DETAIL_LABELS.valid(MOCK_TIMETABLES.validFrom))
    );
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: grid; gap: var(--space-lg); }
      p, h2 { margin: 0; }
      h2 { font-size: var(--text-size-section); }
      .head { display: flex; align-items: center; gap: var(--space-md); }
      .dest { flex: 1; min-width: 0; }
      .link { flex: none; color: var(--accent); font-size: var(--text-size-body); font-weight: 700; text-underline-offset: 3px; padding: var(--space-md) 0; }
      .box { display: grid; gap: var(--space-sm); border: 1px solid var(--line); border-radius: var(--radius-md); padding: var(--space-lg); }
      .value { display: flex; align-items: baseline; gap: var(--space-sm); }
      .value__number { font-family: var(--font-display); font-weight: var(--weight-display); letter-spacing: var(--tracking-display); font-size: var(--text-size-lead); line-height: .95; }
      .value__unit { color: var(--muted); font-weight: 600; }
      .sub { color: var(--muted); font-size: var(--text-size-small); }
      .word { font-weight: 700; text-transform: uppercase; letter-spacing: .04em; font-size: 11px; }
      .word--fresh { color: var(--ok); }
      .access { display: flex; align-items: center; gap: var(--space-sm); margin-top: var(--space-xs); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-sm); background: var(--line); font-size: var(--text-size-small); font-weight: 600; }
      .access--yes { background: var(--ok-bg); }
      .access svg { flex: none; width: 18px; height: 18px; fill: none; stroke: var(--text); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
      .days { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--text); border-radius: var(--radius-sm); overflow: hidden; margin-top: var(--space-xs); }
      .day { min-height: 44px; border: 0; background: var(--card); color: var(--text); font: inherit; font-weight: 700; cursor: pointer; }
      .day + .day { border-left: 1px solid var(--text); }
      .day--on { background: var(--text); color: var(--card); }
      .day:focus-visible, .link:focus-visible { outline: var(--focus-ring); outline-offset: -3px; }
      table { width: 100%; border-collapse: collapse; font-size: var(--text-size-body); }
      th, td { text-align: left; padding: 9px var(--space-sm); border-bottom: 1px solid var(--line); }
      th { font-weight: 600; }
      th:first-child { width: 64px; }
      td { white-space: pre-wrap; }
      /* L'ora in corso. */
      .now { background: var(--tint); }
      .now th, .now td { font-weight: 800; }
    `;
    return style;
  }
}

// Verifica: ogni mezzo che una fermata dichiara ha il suo orario, per i tre tipi di giorno.
(function checkTimetables() {
  for (const { mode } of MOCK_STOPS.flatMap((s) => s.lines)) {
    for (const day of Object.keys(ARRIVAL_DETAIL_LABELS.days)) {
      if (!MOCK_TIMETABLES[mode]?.[day]?.length) console.error(`data/timetables.js: manca ${day} per ${mode}`);
    }
  }
})();

customElements.define("arrival-detail", ArrivalDetail);
