/* <ticket-card> — un titolo di viaggio: in Viaggia e quando viene avanti da solo (U10).

   Col carnet la corsa non è attiva finché non la si chiede: al posto del codice c'è quante ne
   restano e il pulsante che la attiva, e da lì il codice (U11). Guardarlo non consuma nulla.
   Per pochi secondi si annulla. Un abbonamento è sempre pronto.

   In cima, l'etichetta del tipo con la sua icona, e il numero grande risponde alla domanda di
   quel tipo: quante corse restano a un carnet, quanti giorni a un abbonamento (owner,
   09/12/2026: le due carte si confondevano). E le due carte hanno due forme (owner,
   09/12/2026, "non devono essere così simili"): il carnet è un biglietto di carta, con le
   tacche ai lati, la riga da strappare e le sue corse disegnate una per una; l'abbonamento
   è una tessera, con la fascia del mese in cima e i giorni che restano come una barra.

   Il codice è un disegno d'esempio ricavato dal numero del titolo: ha la forma di un QR e non
   contiene niente.

   `show(pass)` lo riempie. Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in
   questo file solo, shadow DOM, solo token globali. */

const TICKET_CARD_LABELS = {
  code: (pass) => `Codice da mostrare al lettore, ${pass.type}`,
  activate: "Attiva la corsa",
  noRideSpent: "Guardarlo non consuma corse.",
  undo: "Annulla",
  undoSpoken: "Annulla l'attivazione della corsa",
  passActive: "Abbonamento attivo",
  kinds: { carnet: "Carnet", subscription: "Abbonamento" },
  daysLeft: (n) => (n === 0 ? "ultimo giorno" : n === 1 ? "giorno rimasto" : "giorni rimasti"),
  ridesLeft: (rides) => (rides === 1 ? "corsa rimasta" : "corse rimaste"),
  ridesOf: (total) => `su ${total}`,
  ridesNone: "Nessuna corsa rimasta",
  zones: (zones) => `Zone ${zones}`,
  month: (date) => new Date(`${date}T12:00`).toLocaleDateString("it-IT", { month: "long", year: "numeric" }),
  /* shortcut: la pagina web non può alzare la luminosità dello schermo, quindi la seconda
     riga promette una cosa che solo l'app vera fa; toglierla o implementarla quando l'app
     è nativa. */
  howTo: "Tieni il codice a una decina di centimetri dal lettore.\nLo schermo si illumina da solo.",
  validUntil: (date) => `Valido fino al ${date.split("-").reverse().join("/")}`,
  holder: (name) => `Intestato a ${name}`
};

/* Il disegno del codice: tre angoli come in un QR vero, e dentro punti che dipendono dal numero
   del titolo, così ogni titolo ha sempre lo stesso. */
function codeCells(code, size = 29) {
  let seed = [...code].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0 || 1;
  const random = () => ((seed ^= seed << 13, seed ^= seed >>> 17, seed ^= seed << 5, seed >>>= 0) / 2 ** 32);
  const cells = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const on = random() < 0.48;
      const corner = [[0, 0], [size - 7, 0], [0, size - 7]].find(([cx, cy]) => x >= cx - 1 && x <= cx + 7 && y >= cy - 1 && y <= cy + 7);
      if (!corner) { if (on) cells.push([x, y]); continue; }
      const ring = Math.max(Math.abs(x - corner[0] - 3), Math.abs(y - corner[1] - 3));
      if (ring === 3 || ring <= 1) cells.push([x, y]);
    }
  }
  return cells;
}

const TICKET_KIND_ICONS = {
  carnet: '<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5v2a2.5 2.5 0 0 0 0 5v2a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5v-2a2.5 2.5 0 0 0 0-5z"/><path d="M14 6v12" stroke-dasharray="1.5 2"/>',
  subscription: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3.5v3M16 3.5v3"/>'
};

/* I giorni da oggi all'ultimo giorno valido, a giorni interi: l'ultimo giorno vale 0. */
function daysUntil(date, now = new Date()) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

class TicketCard extends HTMLElement {
  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.onWallet = () => this.render();
    addEventListener("wallet", this.onWallet);
    this.render();
  }

  disconnectedCallback() {
    removeEventListener("wallet", this.onWallet);
    clearTimeout(this.undoTimer);
    if (this.cutWatch) this.cutWatch.disconnect();
  }

  show(pass) {
    this.pass = pass;
    this.render();
  }

  render() {
    if (!this.shadowRoot || !this.pass) return;
    clearTimeout(this.undoTimer);
    const { pass } = this;
    const carnet = pass.kind === "carnet";
    const ready = readyToShow(pass);
    const L = TICKET_CARD_LABELS;
    const text = (tag, className, value) => Object.assign(document.createElement(tag), { className, textContent: value });

    const card = document.createElement("article");
    card.className = `card card--${pass.kind}`;
    const kind = text("p", "kind", L.kinds[pass.kind] || "");
    kind.insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 24 24" aria-hidden="true">${TICKET_KIND_ICONS[pass.kind] || ""}</svg>`);
    const head = document.createElement("header");
    head.className = "head";
    head.append(kind, text("h2", "name", pass.type), text("p", "sub", carnet ? L.zones(pass.zones) : `${L.zones(pass.zones)} · ${L.month(pass.validUntil)}`));
    card.append(head);

    if (ready) {
      const code = document.createElement("div");
      code.className = "code";
      code.tabIndex = -1;
      code.setAttribute("role", "img");
      code.setAttribute("aria-label", L.code(pass));
      const path = codeCells(pass.code).map(([x, y]) => `M${x} ${y}h1v1h-1z`).join("");
      code.innerHTML = `<svg viewBox="0 0 29 29" aria-hidden="true" shape-rendering="crispEdges"><path d="${path}"/></svg>`;
      card.append(code, text("p", "number", pass.code), text("p", "state", carnet ? rideWords() : L.passActive));
    }
    if (carnet) {
      const rides = document.createElement("p");
      rides.className = ready ? "rides" : "rides rides--large";
      if (ridesLeft() === 0) rides.append(text("span", "rides__none", L.ridesNone));
      else rides.append(text("span", "rides__count", ridesLeft()), text("span", "rides__label", `${L.ridesLeft(ridesLeft())} ${L.ridesOf(pass.carnetSize)}`));
      // Le corse disegnate: piene quelle che restano, vuote quelle già fatte. Il testo le dice già.
      if (!ready) {
        const stubs = document.createElement("span");
        stubs.className = "stubs";
        stubs.setAttribute("aria-hidden", "true");
        for (let i = 0; i < pass.carnetSize; i++) stubs.append(text("span", i < ridesLeft() ? "stub" : "stub stub--used", ""));
        rides.append(stubs);
      }
      // Pochi secondi per ripensarci, accanto al numero che torna indietro: il codice non si sposta.
      const left = rideUndoLeft();
      if (left > 0) {
        const undo = text("button", "undo", L.undo);
        undo.type = "button";
        undo.setAttribute("aria-label", L.undoSpoken);
        undo.addEventListener("click", () => {
          undoRide();
          this.shadowRoot.querySelector(".activate")?.focus();
        });
        rides.append(undo);
        this.undoTimer = setTimeout(() => {
          if (this.shadowRoot.activeElement === undo) this.shadowRoot.querySelector(".code")?.focus();
          undo.remove();
        }, left);
      }
      card.append(rides);
    } else {
      const days = Math.max(0, daysUntil(pass.validUntil));
      const left = text("p", "rides");
      left.append(text("span", "rides__count", days), text("span", "rides__label", L.daysLeft(days)));
      // Il mese come una barra: quanto ne resta. Il testo lo dice già.
      const month = text("span", "month", "");
      month.setAttribute("aria-hidden", "true");
      month.style.setProperty("--left", Math.min(1, (days + 1) / Number(pass.validUntil.slice(8))));
      card.append(left, month);
    }
    if (!ready && ridesLeft() > 0) {
      const activate = text("button", "activate", L.activate);
      activate.type = "button";
      activate.addEventListener("click", () => {
        activateRide();
        this.shadowRoot.querySelector(".code")?.focus();
      });
      card.append(activate, text("p", "sub", L.noRideSpent));
    }
    // Nello spazio lasciato libero dall'intestazione: come si mostra il codice (owner,
    // 18/12/2026). Niente banner, che fermerebbe la mano a metà strada verso il lettore.
    if (ready) card.append(text("p", "sub how", L.howTo));

    this.shadowRoot.replaceChildren(this.styleTag(), card, text("p", "sub meta", [
      L.holder(pass.holder),
      L.validUntil(pass.validUntil)
    ].join("\n")));
    // Le tacche del biglietto stanno all'altezza della riga da strappare, che dipende dalla testata.
    if (this.cutWatch) this.cutWatch.disconnect();
    this.cutWatch = new ResizeObserver(() => card.style.setProperty("--cut", `${head.offsetTop + head.offsetHeight}px`));
    this.cutWatch.observe(head);
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: flex; flex-direction: column; }
      p, h2 { margin: 0; }
      .card {
        /* La superficie scura della funzione: gli stessi nomi dei token, i valori della
           sotto-palette in css/style.css. */
        --bg: var(--ink);
        --card: var(--ink-card);
        --line: var(--ink-line);
        --text: var(--ink-text);
        --muted: var(--ink-muted);
        --warn: var(--ink-warn);
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--space-sm);
        padding: var(--space-xl);
        background: var(--bg);
        color: var(--text);
        border-radius: var(--radius-lg);
        text-align: center;
      }
      .head { display: flex; flex-direction: column; align-items: center; gap: var(--space-sm); width: 100%; }

      /* Il carnet è un biglietto: due tacche ai lati e la riga tratteggiata da strappare. */
      .card--carnet {
        position: relative;
        --notch: radial-gradient(circle 11px at 0 var(--cut, 112px), #0000 97%, #000) left / 51% 100% no-repeat,
                 radial-gradient(circle 11px at 100% var(--cut, 112px), #0000 97%, #000) right / 51% 100% no-repeat;
        -webkit-mask: var(--notch);
        mask: var(--notch);
      }
      .card--carnet .head { padding-bottom: var(--space-lg); margin-bottom: var(--space-sm); border-bottom: 2px dashed var(--line); }
      .stubs { display: flex; gap: 5px; margin-top: var(--space-md); }
      .stub { width: 14px; height: 22px; border-radius: 3px; background: var(--text); }
      .stub--used { background: none; box-shadow: inset 0 0 0 1.5px var(--line); }

      /* L'abbonamento è una tessera arancione ATM (owner, 09/12/2026): non il blu del carnet.
         Sull'arancione il testo è tutto bianco, anche il secondario: il bianco attenuato non
         arriva a 4.5:1. */
      .card--subscription {
        --bg: var(--accent);
        --card: rgba(0, 0, 0, .18);
        --line: rgba(255, 255, 255, .4);
        --muted: #ffffff;
      }
      .card--subscription .head {
        margin: calc(-1 * var(--space-xl)) calc(-1 * var(--space-xl)) var(--space-sm);
        width: calc(100% + 2 * var(--space-xl));
        padding: var(--space-xl) var(--space-xl) var(--space-lg);
        background: var(--card);
        border-radius: var(--radius-lg) var(--radius-lg) 0 0;
      }
      .month { display: block; width: 100%; max-width: 224px; height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
      .month::before { content: ""; display: block; height: 100%; width: calc(var(--left) * 100%); background: var(--text); border-radius: 3px; }

      .kind {
        display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px 4px 8px;
        border: 1px solid var(--line); border-radius: 999px;
        font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase;
      }
      .kind svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
      .name { font-size: var(--text-size-head); font-weight: var(--weight-title); line-height: 1.2; letter-spacing: var(--tracking-title); }
      .sub { color: var(--muted); font-size: var(--text-size-small); }
      .how { white-space: pre-line; margin-top: auto; padding-top: var(--space-md); }
      /* Intestazione e scadenza stanno fuori dalla carta: non servono al lettore. */
      .meta { white-space: pre-line; padding: var(--space-sm) var(--space-lg) 0; text-align: center; }
      /* Il lettore vuole scuro su bianco: il fondo del codice non segue la superficie. */
      .code { width: 100%; max-width: 224px; margin-top: var(--space-xs); padding: var(--space-md); background: var(--ink-text); border-radius: var(--radius-md); }
      .code:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
      .code svg { display: block; width: 100%; fill: var(--ink); }
      .card--subscription .code { box-shadow: 0 2px 10px rgba(0, 0, 0, .18); }
      .number { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: var(--text-size-small); letter-spacing: .04em; color: var(--muted); }
      .state { color: var(--text); font-weight: 700; font-size: var(--text-size-body); }
      .rides { display: flex; align-items: center; justify-content: center; gap: var(--space-sm); min-height: 44px; }
      .rides--large { flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-xs); min-height: 140px; }
      .rides__count { font-family: var(--font-display); font-size: var(--text-size-title); font-weight: var(--weight-display); letter-spacing: var(--tracking-display); line-height: 1; }
      .rides--large .rides__count { font-size: var(--text-size-lead); }
      .rides__label { color: var(--muted); font-size: var(--text-size-body); }
      .undo { align-self: stretch; padding: 0 var(--space-sm); border: 0; background: none; color: var(--text); font: inherit; font-size: var(--text-size-body); font-weight: 700; text-decoration: underline; cursor: pointer; }
      .undo:focus-visible { outline: 2px solid var(--text); outline-offset: -2px; }
      .rides__none { color: var(--warn); font-weight: 600; }
      .activate {
        width: 100%;
        padding: var(--space-lg);
        border: 0;
        border-radius: var(--radius-md);
        background: var(--accent);
        color: var(--text);
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .activate:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
    `;
    return style;
  }
}

// Verifica: i giorni si contano a giorni interi, e l'ultimo giorno vale 0.
if (daysUntil("2026-12-31", new Date(2026, 11, 9, 23, 30)) !== 22 || daysUntil("2026-12-31", new Date(2026, 11, 31, 8)) !== 0) {
  console.error("ticket-card: daysUntil non conta i giorni interi");
}

// Verifica: lo stesso titolo ha sempre lo stesso codice, e due titoli ne hanno due diversi.
(function checkCodes() {
  const drawn = MOCK_PASSES.map((p) => codeCells(p.code).join());
  if (codeCells(MOCK_PASSES[0].code).join() !== drawn[0] || new Set(drawn).size !== drawn.length) {
    console.error("ticket-card: il disegno del codice non distingue i titoli");
  }
})();

customElements.define("ticket-card", TicketCard);
