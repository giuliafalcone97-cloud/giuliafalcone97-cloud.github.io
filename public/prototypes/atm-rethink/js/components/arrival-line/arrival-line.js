/* <arrival-line> — i prossimi passaggi di una linea, uno per riga: il mezzo, fra quanto e a
   che ora, e una barra lunga quanto l'attesa. Si legge senza leggere — le barre crescono
   con l'attesa — e chi legge trova i minuti e l'orario, che il disegno di prima non dava.
   Deciso dall'owner il 09/12/2026 al posto della linea "ora · 4 · 10 · 17", che non si
   capiva.

   Da dove viene: moodboard/8 e moodboard/10, cioè la regola 3 di instructions/style.md —
   quello che accade in sequenza si disegna. Non aggiunge passaggi: disegna i tre tempi che
   U01 già dà (knowledge-base/specs/stop-arrivals-view.md). L'orario è quei minuti contati da
   adesso, non un orario di servizio. Dove il tempo non è affidabile le righe spariscono
   invece di inventare una posizione: un disegno è un'affermazione come un numero (U05).

   `show(stop, firstLine)` la riempie, con gli stessi argomenti di <stop-arrivals>, e il
   proprio orologio la tiene aggiornata: i minuti invecchiano anche qui.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. Vanilla, nessuna libreria (foundation.md §2). */

const LINE_LABELS = {
  title: "Prossimi passaggi",
  when: (minutes) => (minutes === 0 ? "in arrivo" : `fra ${minutes} min`),
  at: (date) => date.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })
};

class ArrivalLine extends HTMLElement {
  connectedCallback() {
    // Chi la ospita può staccarla e rimetterla (<arrival-detail> lo fa ogni secondo).
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.render();
    clearInterval(this.clock);
    this.clock = setInterval(() => this.render(), 1000);
  }

  disconnectedCallback() {
    clearInterval(this.clock);
  }

  show(stop, firstLine) {
    this.stop = stop || null;
    this.firstLine = firstLine || null;
    if (this.shadowRoot) this.render();
  }

  /* La linea che va disegnata: quella che prendi di solito, o la prima della fermata —
     lo stesso ordine che <stop-arrivals> usa per l'elenco, o le due cose direbbero
     due linee diverse. */
  arrival() {
    if (!this.stop) return null;
    const ordered = [...this.stop.lines].sort(
      (a, b) => (b.line === this.firstLine) - (a.line === this.firstLine)
    );
    return ordered[0] || null;
  }

  render() {
    const arrival = this.arrival();
    const state = arrival ? waitingTimeState(arrival) : null;
    const times = state && state.name === "time-available" ? [state.minutes, ...state.then] : [];
    // Un solo tempo non è una successione: la riga direbbe soltanto il numero che le sta sopra.
    this.hidden = times.length < 2;
    if (this.hidden) {
      this.key = "";
      this.shadowRoot.replaceChildren();
      return;
    }
    const now = new Date();
    const key = `${arrival.line}|${arrival.destination}|${times}|${now.getHours()}:${now.getMinutes()}`;
    if (key === this.key) return;
    this.key = key;

    const span = times[times.length - 1] || 1;
    const list = document.createElement("ol");
    list.className = "rows";
    list.setAttribute("aria-label", LINE_LABELS.title);
    times.forEach((minutes, index) => {
      const row = document.createElement("li");
      row.className = "row" + (index === 0 ? " row--next" : "");
      const badge = document.createElement("line-badge");
      badge.setAttribute("line", arrival.line);
      badge.setAttribute("mode", arrival.mode);
      badge.setAttribute("small", "");
      const text = document.createElement("span");
      text.className = "when";
      const at = new Date(now.getTime() + minutes * 60000);
      text.append(Object.assign(document.createElement("strong"), { textContent: LINE_LABELS.when(minutes) }), ` · ${LINE_LABELS.at(at)}`);
      // La barra è lunga quanto l'attesa: l'ultima riempie la riga, quello in arrivo quasi niente.
      const bar = document.createElement("span");
      bar.className = "bar";
      bar.setAttribute("aria-hidden", "true");
      const fill = document.createElement("span");
      fill.className = "bar__fill";
      fill.style.width = `${Math.max(4, (minutes / span) * 100)}%`;
      bar.append(fill);
      row.append(badge, text, bar);
      list.append(row);
    });
    this.shadowRoot.replaceChildren(this.styleTag(), list);
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: block; margin: var(--space-md) 0 var(--space-lg); }
      :host([hidden]) { display: none; }
      .rows { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-sm); }
      .row {
        display: grid; grid-template-columns: auto minmax(0, 9.5em) minmax(0, 1fr);
        align-items: center; gap: var(--space-md); min-height: 28px;
        color: var(--muted); font-size: var(--text-size-body);
      }
      .row strong { font-weight: 600; }
      .row--next { color: var(--text); }
      .row--next strong { font-weight: 800; }
      .when { white-space: nowrap; }
      .bar { height: 8px; border-radius: 4px; background: var(--line); overflow: hidden; }
      .bar__fill { display: block; height: 100%; border-radius: 4px; background: var(--muted); }
      /* Il primo passaggio è quello che stai aspettando: è l'unico che porta il colore. */
      .row--next .bar__fill { background: var(--accent); }
    `;
    return style;
  }
}

/* Verifica: ogni barra deve stare dentro la riga. Con i tempi del prototipo
   l'ultima sta sempre al 100% e la prima mai prima dello 0, ma un dato nuovo con un `then`
   più piccolo del prossimo passaggio romperebbe il disegno senza che nessuno se ne accorga. */
(function checkArrivalLine() {
  if (typeof MOCK_STOPS === "undefined" || typeof waitingTimeState !== "function") return;
  for (const stop of MOCK_STOPS) {
    for (const line of stop.lines) {
      const state = waitingTimeState(line);
      if (state.name !== "time-available" || state.then.length === 0) continue;
      const times = [state.minutes, ...state.then];
      const span = times[times.length - 1];
      for (const minutes of times) {
        const at = (minutes / span) * 100;
        if (at < 0 || at > 100) {
          console.error(`arrival-line: ${stop.id} / ${line.line} disegna un passaggio fuori dalla linea (${at}%)`);
        }
      }
    }
  }
})();

customElements.define("arrival-line", ArrivalLine);
