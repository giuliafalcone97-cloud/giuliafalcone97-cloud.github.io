/* <brought-forward-ticket> — U10 of knowledge-base/specs/context-aware-first-view.md.

   Near a station entrance the ticket comes to the front by itself and stays there until
   the person goes to the arrivals (or until the validation outcome is given, which belongs to the
   Validation outcome signal spec and is not built here). Coming forward never spends a
   carnet ride: <ticket-card> spends one only when the person activates it (U11).

   Reads MOCK_PASSES (data/travel-pass.js): the first is the one last used at a gate. `bringForward(stationName)` puts it in front;
   putting it away fires a `put-away` event, and what is one step behind the ticket is the
   page's business, not this component's.

   Self-sufficient per spec 00 R03: JavaScript, CSS and markup in this one file, shadow DOM,
   global tokens only. Vanilla, no library, no build step (foundation.md §2). */

const TICKET_LABELS = {
  eyebrow: (station) => `Stai arrivando a ${station}`,
  title: "Il tuo titolo di viaggio",
  subtitle: "È già qui: non devi cercarlo.",
  arrivals: "Vedi gli arrivi della tua fermata"
};

class BroughtForwardTicket extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    this.render();
  }

  bringForward(stationName) {
    this.station = stationName;
    if (this.shadowRoot) this.render();
  }

  putAway() {
    this.dispatchEvent(new CustomEvent("put-away", { bubbles: true }));
  }

  render() {
    const box = document.createElement("div");

    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = this.station ? TICKET_LABELS.eyebrow(this.station) : "";
    const title = document.createElement("h1");
    title.textContent = TICKET_LABELS.title;
    const subtitle = document.createElement("p");
    subtitle.className = "sub";
    subtitle.textContent = TICKET_LABELS.subtitle;
    box.append(eyebrow, title, subtitle);

    const card = document.createElement("ticket-card");
    card.show(MOCK_PASSES[0]);
    box.append(card);

    // Nessun "Metti via" (owner, 09/12/2026): il passo che resta è quello verso gli arrivi.
    const away = document.createElement("button");
    away.type = "button";
    away.className = "away";
    away.textContent = TICKET_LABELS.arrivals;
    away.addEventListener("click", () => this.putAway());
    box.append(away);

    this.shadowRoot.replaceChildren(this.styleTag(), box);
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      :host { display: block; }
      /* display:block on the host beats the browser's own [hidden] rule, so say it again. */
      :host([hidden]) { display: none; }
      p { margin: 0; }
      .eyebrow {
        color: var(--muted);
        font-size: var(--text-size-small);
        text-transform: uppercase;
        letter-spacing: .08em;
      }
      h1 {
        margin: var(--space-xs) 0 0;
        font-size: var(--text-size-title);
        font-weight: var(--weight-title);
        letter-spacing: var(--tracking-title);
        line-height: 1.12;
      }
      .sub { color: var(--muted); font-size: var(--text-size-small); }

      ticket-card { margin: var(--space-lg) 0; }

      .away {
        display: block; width: 100%; min-height: 44px; border: 0; background: none;
        color: var(--accent); font: inherit; font-weight: 700; cursor: pointer;
      }
      .away:focus-visible { outline: var(--focus-ring); outline-offset: 2px; border-radius: var(--radius-sm); }
    `;
    return style;
  }
}

customElements.define("brought-forward-ticket", BroughtForwardTicket);
