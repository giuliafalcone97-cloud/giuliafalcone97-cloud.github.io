/* <ticket-access> — U11 and U12 of knowledge-base/specs/unobstructed-ticket-access.md, inside
   the host's Viaggia tab.

   U11: when the person asks for the ticket, the ticket is what they get. Asking is "Mostra il
   titolo di viaggio" from the Home or from Cerca, or "Attiva la corsa" here: opening the tab is
   not asking, and spends nothing (Giulia, 01/12/2026). Either way it is one step.
   U12: nothing the person has to dismiss, close or answer stands before the ticket. The
   messages in data/service-messages.js are rendered after it, never before.

   Where the ticket cannot be produced, the component promises nothing and says so, with the
   reason: signed out, where the sign-in request is the only way to the ticket and says why
   it is asking; or without connection, which this spec does not design a way out of. With no
   ticket at all it is the host's own empty state (app-as-is/mac-2026-12-01/viaggia).

   Buying belongs to another service: the prototype shows where one would leave from and goes
   no further (Giulia, 01/12/2026; README §9).

   Reads MOCK_PASSES, MOCK_USED_TICKETS, MOCK_SERVICE_MESSAGES and js/wallet.js. `current` is
   the ticket in view; every change fires `ticket-change`.

   Self-sufficient per spec 00 R03: JavaScript, CSS and markup in this one file, shadow DOM,
   global tokens only. Vanilla, no library, no build step (foundation.md §2). */

const TICKET_ACCESS_LABELS = {
  group: "I tuoi titoli: scorri per cambiare",

  signedOutTitle: "Per mostrarti il titolo devi accedere",
  signedOutWhy: "Il titolo è legato al tuo account: accedi per vederlo.",
  signIn: "Accedi",
  noConnectionTitle: "Senza connessione non possiamo mostrare il codice",
  noConnectionWhy: "Il codice si aggiorna e per farlo serve la connessione.",
  noRideSpent: "Nessuna corsa è stata consumata.",

  noneTitle: "Non ci sono biglietti",
  noneWhy: "Per viaggiare con il telefono compra un biglietto.",
  featured: "Biglietti in evidenza",
  featuredKind: "Biglietti e carnet",
  featuredName: "90 minuti",
  featuredZones: (zones) => `Zone ${zones}`,
  featuredPrice: (cents) => `€ ${(cents / 100).toFixed(2).replace(".", ",")}`,
  buyOne: "Acquista",

  companions: "Paga per chi viaggia con te",
  used: "Biglietti scaduti",
  usedRide: (type) => `Corsa del ${type[0].toLowerCase()}${type.slice(1)}`,
  buy: "Vai all'acquisto",
  external: "si apre in un altro servizio"
};

const TICKET_ACCESS_ICONS = {
  go: '<path d="m9 5 7 7-7 7"/>',
  out: '<path d="M8 16 17 7M9.5 7H17v7.5"/>',
  cart: '<path d="M2.5 4h2.6l2.6 11.5h10.6L20.5 7H6"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>'
};

class TicketAccess extends HTMLElement {
  connectedCallback() {
    this.availability = "available";
    this.index = 0;
    this.attachShadow({ mode: "open" });
    // Le schede si ridisegnano da sole: qui cambia solo quello che viene dopo.
    addEventListener("wallet", () => this.renderAfter());
    this.render();
  }

  /* The prototype's stand-in for the states of the wallet. In a real service this is not a
     choice the person makes. */
  setAvailability(availability) {
    this.availability = availability;
    this.render();
  }

  get current() {
    return this.availability === "available" ? MOCK_PASSES[this.index] : null;
  }

  el(tag, className, text = "") {
    return Object.assign(document.createElement(tag), { className, textContent: text });
  }

  icon(name, className = "icon") {
    const box = document.createElement("template");
    box.innerHTML = `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${TICKET_ACCESS_ICONS[name]}</svg>`;
    return box.content.firstChild;
  }

  /* Si vede dove si uscirebbe e non si esce. */
  outward(className, text) {
    const link = this.el("span", className, text);
    link.setAttribute("role", "link");
    link.setAttribute("aria-disabled", "true");
    link.setAttribute("aria-label", `${text}, ${TICKET_ACCESS_LABELS.external}`);
    link.append(this.icon("out"));
    return link;
  }

  /* I titoli uno accanto all'altro, come le fermate: al centro quello che si mostra. */
  ticketView() {
    const track = this.el("div", "track");
    track.tabIndex = 0;
    track.setAttribute("role", "group");
    track.setAttribute("aria-label", TICKET_ACCESS_LABELS.group);
    for (const pass of MOCK_PASSES) {
      const card = document.createElement("ticket-card");
      card.show(pass);
      track.append(card);
    }
    this.index = 0;

    const centre = (i) => track.children[i].offsetLeft + track.children[i].offsetWidth / 2 - track.clientWidth / 2;
    const pick = (i) => {
      if (!track.children[i]) return;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: centre(i), behavior: still ? "instant" : "smooth" });
    };
    const nearest = () => {
      const gaps = [...track.children].map((_, i) => Math.abs(centre(i) - track.scrollLeft));
      return gaps.indexOf(Math.min(...gaps));
    };
    track.addEventListener("scroll", () => {
      const now = nearest();
      if (now === this.index) return;
      this.index = now;
      this.renderAfter();
    });
    dragTrack(track, { index: () => this.index, pick });
    // Toccare la scheda accanto la porta al centro, e non preme quello che c'è sopra.
    track.addEventListener("click", (event) => {
      const touched = [...track.children].findIndex((card) => card.contains(event.target));
      if (touched === -1 || touched === this.index || event.detail === 0) return;
      event.stopPropagation();
      pick(touched);
    }, true);
    return track;
  }

  unavailableView() {
    const signedOut = this.availability === "signed-out";
    const L = TICKET_ACCESS_LABELS;
    const box = document.createElement("div");
    box.append(
      this.el("h1", "", signedOut ? L.signedOutTitle : L.noConnectionTitle),
      this.el("p", "sub", signedOut ? L.signedOutWhy : L.noConnectionWhy),
      this.el("p", "sub", L.noRideSpent)
    );
    if (signedOut) {
      // Not content in the way of the ticket: it is the only way to it, and it says why.
      const action = this.el("button", "action", L.signIn);
      action.disabled = true;
      box.append(action);
    }
    return box;
  }

  emptyView() {
    const L = TICKET_ACCESS_LABELS;
    const box = document.createElement("div");
    const none = this.el("div", "none");
    none.append(this.icon("cart", "cart"), this.el("h1", "none__title", L.noneTitle), this.el("p", "sub", L.noneWhy));

    const product = this.el("article", "product");
    const what = document.createElement("div");
    what.append(
      this.el("p", "product__kind", L.featuredKind),
      this.el("p", "strong", L.featuredName),
      this.el("p", "", L.featuredZones(MOCK_FARE_RULES.companionTicket.zones)),
      this.el("p", "", L.featuredPrice(MOCK_FARE_RULES.companionTicket.priceCents))
    );
    product.append(what, this.outward("action action--small", L.buyOne));
    box.append(none, this.el("h2", "", L.featured), product);
    return box;
  }

  /* U12: the messages come after the ticket, and only after it. */
  messages() {
    if (this.current?.kind !== "carnet") return [];
    return MOCK_SERVICE_MESSAGES.filter((m) => ridesLeft() >= m.ridesFrom && ridesLeft() <= m.ridesTo).map((message) => {
      const card = this.el("article", "message");
      card.append(
        this.el("p", "strong", message.title),
        this.el("p", "sub", message.text),
        this.outward("action action--quiet", message.action)
      );
      return card;
    });
  }

  usedRow() {
    const L = TICKET_ACCESS_LABELS;
    const fold = this.el("details", "row-box");
    const head = this.el("summary", "row", L.used);
    head.append(this.icon("go", "icon fold"));
    const list = this.el("ul", "used");
    const add = (name, day, at) => {
      const item = document.createElement("li");
      const when = day.toLocaleDateString("it", { day: "2-digit", month: "2-digit", year: "numeric" });
      item.append(this.el("p", "", name), this.el("p", "sub", `${when}, ${at}`));
      list.append(item);
    };
    // Quelle finite adesso, poi quelle di prima. Di quelle di adesso il telefono non sa dove.
    for (const read of usedRides()) {
      const day = new Date(read);
      add(L.usedRide(CARNET.type), day, day.toLocaleTimeString("it", { hour: "2-digit", minute: "2-digit" }));
    }
    for (const ticket of MOCK_USED_TICKETS) {
      const day = new Date();
      day.setDate(day.getDate() - ticket.daysAgo);
      add(`${ticket.type} · ${ticket.where}`, day, ticket.at);
    }
    fold.append(head, list);
    return fold;
  }

  rows() {
    const L = TICKET_ACCESS_LABELS;
    const rows = [];
    if (this.availability === "available") {
      const companions = this.el("a", "row-box row", L.companions);
      companions.href = "companions.html";
      companions.append(this.icon("go"));
      rows.push(companions);
    }
    if (this.availability === "available" || this.availability === "none") rows.push(this.usedRow());
    // Comprare senza rete non si può; senza biglietti è l'azione della schermata, come in ATM.
    if (this.availability === "none") {
      const foot = this.el("div", "foot");
      foot.append(this.outward("action", L.buy));
      rows.push(foot);
    } else if (this.availability !== "no-connection") rows.push(this.outward("row-box row", L.buy));
    return rows;
  }

  renderAfter() {
    const open = this.after.querySelector("details")?.open;
    this.after.replaceChildren(...this.messages(), ...this.rows());
    if (open) this.after.querySelector("details")?.setAttribute("open", "");
    this.dispatchEvent(new CustomEvent("ticket-change", { bubbles: true }));
  }

  render() {
    this.after = this.el("div", "after");
    const front =
      this.availability === "available" ? this.ticketView() : this.availability === "none" ? this.emptyView() : this.unavailableView();
    this.shadowRoot.replaceChildren(this.styleTag(), front, this.after);
    this.renderAfter();
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: flex; flex-direction: column; flex: 1; gap: var(--space-xl); }
      :focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      p { margin: 0; }
      h1 {
        margin: 0 0 var(--space-xs);
        font-size: var(--text-size-title);
        font-weight: var(--weight-title);
        letter-spacing: var(--tracking-title);
        line-height: 1.12;
      }
      h2 { margin: var(--space-xl) 0 var(--space-md); font-size: var(--text-size-head); }
      .sub { color: var(--muted); font-size: var(--text-size-small); margin-top: var(--space-xs); }
      .strong { font-weight: 700; }
      svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

      .track {
        position: relative;
        display: flex;
        flex: none;
        gap: var(--space-sm);
        margin: 0 -16px;
        padding: 0 16px;
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        scrollbar-width: none;
        cursor: grab;
      }
      .track::-webkit-scrollbar { display: none; }
      .track--drag { scroll-snap-type: none; cursor: grabbing; user-select: none; }
      .track:focus-visible { outline-offset: -2px; }
      .track > * { flex: none; width: 88%; scroll-snap-align: center; scroll-snap-stop: always; }
      .track > :only-child { width: 100%; }

      .after { display: flex; flex-direction: column; flex: 1; gap: var(--space-md); }
      .message, .row-box { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius-md); }
      .message { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-lg); }

      .row { display: flex; align-items: center; justify-content: space-between; padding: var(--space-lg); color: var(--text); font-weight: 700; text-decoration: none; }
      .row .icon { color: var(--accent); }
      .icon { flex: none; width: 18px; height: 18px; }
      summary { cursor: pointer; list-style: none; border-radius: var(--radius-md); }
      summary::-webkit-details-marker { display: none; }
      .fold { transform: rotate(90deg); }
      details[open] .fold { transform: rotate(-90deg); }
      .used { margin: 0; padding: 0 var(--space-lg); list-style: none; font-size: var(--text-size-body); }
      .used li { padding: var(--space-md) 0; border-top: 1px solid var(--line); }

      .none { padding: var(--space-xl) 0 0; text-align: center; }
      .cart { width: 44px; height: 44px; color: var(--accent); stroke-width: 1.5; }
      .none__title { font-size: 18px; }
      .product { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-md); padding: var(--space-lg); border: 1px solid var(--line); border-radius: var(--radius-md); }
      .product__kind { margin-bottom: var(--space-xl); color: var(--muted); font-size: var(--text-size-small); text-transform: uppercase; }
      /* Appoggiato in fondo, come "Vai all'acquisto" nell'app ATM. */
      .foot { margin-top: auto; }

      .action {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-sm);
        width: 100%;
        padding: var(--space-lg);
        margin-top: var(--space-md);
        border: 1px solid var(--accent);
        border-radius: var(--radius-md);
        background: var(--accent);
        color: var(--card);
        font: inherit;
        font-weight: 700;
      }
      .action:disabled { background: var(--card); color: var(--muted); border-color: var(--line); cursor: not-allowed; }
      .action--quiet { background: var(--card); color: var(--accent); }
      .action--small { width: auto; margin: 0; padding: var(--space-md) var(--space-lg); }
    `;
    return style;
  }
}

// Self-check: U12 is a rule about order, so check the order the component actually renders —
// the ticket, or the reason it cannot be produced, always before any message.
(function checkNothingInFront() {
  customElements.whenDefined("ticket-access").then(() => {
    const root = document.querySelector("ticket-access")?.shadowRoot;
    const first = root && [...root.children].find((c) => c.tagName !== "STYLE");
    if (first && (first.matches(".after") || first.querySelector(".message"))) {
      console.error("ticket-access: un messaggio è finito davanti al titolo di viaggio (U12)");
    }
  });
})();

customElements.define("ticket-access", TicketAccess);
