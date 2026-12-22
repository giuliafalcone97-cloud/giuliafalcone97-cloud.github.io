/* <phone-screen> — il telefono bloccato, fuori dall'app: come ATM si fa vedere prima di aprirla.
   In alto la barra con quello che sta succedendo adesso (la corsa attivata, o il prossimo
   passaggio), poi l'ora, la notifica dell'avviso sulle proprie linee e il widget della
   fermata più vicina. Toccandoli si apre l'app nel punto giusto. Deciso dall'owner il 09/12/2026.

   `show(position)` lo riempie. Legge le stesse fonti della Home: MOCK_STOPS, MOCK_DISRUPTIONS
   (con mineFirst), js/wallet.js, js/waiting-time.js.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const PHONE_LABELS = {
  app: "ATM Milano",
  now: "ora",
  soon: (minutes) => `fra ${minutes} min`,
  towards: (destination) => `per ${destination}`,
  minutes: "min",
  noTime: "Nessun tempo affidabile",
  what: (lines, what) => `${lines}: ${what[0].toLowerCase()}${what.slice(1)}`,
  causeUnknown: "Non si sa ancora perché",
  widget: "Fermata più vicina",
  date: (d) => d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }),
  time: (d) => d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })
};

class PhoneScreen extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    this.clock = setInterval(() => this.position && this.show(this.position), 15000);
  }

  disconnectedCallback() {
    clearInterval(this.clock);
  }

  el(tag, cls, text) {
    return Object.assign(document.createElement(tag), { className: cls || "", textContent: text ?? "" });
  }

  badge(line, mode) {
    const badge = document.createElement("line-badge");
    badge.setAttribute("line", line);
    badge.setAttribute("mode", mode);
    badge.setAttribute("small", "");
    return badge;
  }

  show(position) {
    this.position = position;
    const L = PHONE_LABELS;
    const now = new Date();
    const stop = nearestStop(position, MOCK_STOPS);
    const next = stop.lines
      .map((l) => ({ ...l, state: waitingTimeState(l) }))
      .filter((l) => l.state.name === "time-available")
      .sort((a, b) => a.state.minutes - b.state.minutes)
      .slice(0, 2);
    const here = new URLSearchParams({ position: position.id });

    // La barra in alto: la corsa che vale adesso, se no il prossimo passaggio.
    const bar = this.el("div", "bar");
    const island = this.el("p", "island");
    if (rideActive()) island.append(this.el("span", "", rideWords()));
    else if (next[0]) island.append(this.badge(next[0].line, next[0].mode), this.el("span", "", L.soon(next[0].state.minutes)));
    bar.append(this.el("span", "bar__time", L.time(now)), island, this.signs());

    const clock = this.el("div", "clock");
    clock.append(this.el("p", "clock__date", L.date(now)), this.el("p", "clock__time", L.time(now)));

    const out = [this.styleTag(), bar, clock];

    // La notifica: il primo avviso, se è sulle proprie linee.
    const first = mineFirst(MOCK_DISRUPTIONS.filter((d) => d.inForce))[0];
    if (first && first.lines.some((line) => myLines().includes(line))) {
      const note = this.el("a", "note");
      note.href = `home.html?${here}`;
      const top = this.el("p", "note__top");
      top.append(this.el("span", "app-icon", "ATM"), this.el("span", "note__app", L.app), this.el("span", "note__when", L.now));
      note.append(top, this.el("p", "note__title", L.what(linesInWords(first.lines), first.whatHappens)), this.el("p", "note__text", first.cause || L.causeUnknown));
      out.push(note);
    }

    // Il widget: la fermata più vicina e i suoi due prossimi passaggi.
    const widget = this.el("a", "widget");
    widget.href = `../index.html?${here}&${new URLSearchParams({ stop: stop.id })}`;
    widget.append(this.el("p", "widget__kicker", L.widget), this.el("p", "widget__name", stop.name));
    const rows = next.length ? next.map((l) => {
      const row = this.el("p", "widget__row");
      const minutes = this.el("strong", "widget__min", `${l.state.minutes} ${L.minutes}`);
      row.append(this.badge(l.line, l.mode), this.el("span", "widget__to", L.towards(l.destination)), minutes);
      return row;
    }) : [this.el("p", "widget__to", L.noTime)];
    widget.append(...rows);
    out.push(widget);

    this.shadowRoot.replaceChildren(...out);
  }

  signs() {
    const signs = this.el("span", "signs");
    signs.setAttribute("aria-hidden", "true");
    signs.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 18h2v2H3zM8 14h2v6H8zM13 10h2v10h-2zM18 6h2v14h-2z" fill="currentColor"/></svg>'
      + '<svg viewBox="0 0 28 24"><rect x="1" y="6" width="22" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3.5" y="8.5" width="14" height="7" rx="1.5" fill="currentColor"/><path d="M25 10v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    return signs;
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host {
        display: flex; flex-direction: column; gap: var(--space-md); height: 100%;
        padding: var(--space-sm) var(--space-md) var(--space-xl);
        background: radial-gradient(120% 80% at 20% 0%, #3d5a80 0%, var(--ink) 60%);
        color: var(--ink-text);
      }
      p { margin: 0; }
      a { color: inherit; text-decoration: none; }
      a:focus-visible { outline: 2px solid var(--ink-text); outline-offset: 2px; }
      .bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 40px; font-size: 15px; font-weight: 600; }
      .bar__time { padding-left: var(--space-sm); }
      .island {
        display: flex; align-items: center; gap: var(--space-xs); min-height: 32px; padding: 0 var(--space-md);
        border-radius: 999px; background: #000; font-size: 13px; white-space: nowrap;
      }
      .island:empty { min-width: 110px; }
      .signs { justify-self: end; display: flex; gap: 6px; padding-right: var(--space-sm); }
      .signs svg { height: 13px; width: auto; }
      .clock { text-align: center; margin: var(--space-xl) 0 var(--space-xl); }
      .clock__date { font-size: 17px; font-weight: 600; }
      .clock__date::first-letter { text-transform: uppercase; }
      .clock__time { font-family: var(--font-display); font-size: 84px; font-weight: var(--weight-display); line-height: 1; letter-spacing: -.02em; }
      .note, .widget {
        display: grid; gap: 4px; padding: var(--space-md) var(--space-lg); border-radius: 22px;
        background: rgba(255, 255, 255, .88); color: var(--ink); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px);
      }
      .note__top { display: flex; align-items: center; gap: var(--space-sm); font-size: 13px; color: #475467; }
      .app-icon { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 6px; background: var(--accent); color: #fff; font-size: 7px; font-weight: 800; }
      .note__app { flex: 1; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
      .note__title { font-weight: 700; font-size: 15px; line-height: 1.3; }
      .note__text { font-size: 14px; color: #344054; }
      .widget { gap: var(--space-xs); }
      .widget__kicker { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #475467; }
      .widget__name { font-size: 17px; font-weight: 700; margin-bottom: 2px; }
      .widget__row { display: flex; align-items: center; gap: var(--space-sm); }
      .widget__to { flex: 1; min-width: 0; font-size: 14px; }
      .widget__min { font-size: 15px; }
    `;
    return style;
  }
}

customElements.define("phone-screen", PhoneScreen);
