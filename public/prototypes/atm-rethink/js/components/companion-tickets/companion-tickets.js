/* <companion-tickets> — U14 of knowledge-base/specs/companion-ticket-transfer.md.

   One person pays for the people travelling with them, and each of those people ends up
   holding their own valid ticket. The app never asks who they are: you say how many tickets,
   and where each one is to go (owner, 18/12/2026 — "come fa a sapere che vuoi pagare per
   qualcuno che si chiama Paolo Conti?"). Reads MOCK_FARE_RULES (data/fare-rules.js) and
   MOCK_DELIVERY_FAILS_AT (data/companion-tickets.js).

   The payment itself is out of scope (README §9 · foundation.md §1): pressing the button
   renders the state after a payment that has gone through, and no payment means is
   designed here.

   Self-sufficient per spec 00 R03: JavaScript, CSS and markup in this one file. Shadow DOM,
   the choice spec 00 leaves to the first component; custom properties cross the boundary,
   so the global tokens still apply (R04) and no raw value is written here.
   Vanilla, no library, no build step (foundation.md §2). */

const COMPANION_LABELS = {
  intro: (type) => `Paghi tu, e ognuno riceve il suo ${type.toLowerCase()}.`,
  others: "Quanti biglietti",
  othersNote: "Uno per ogni persona con te. Senza nome.",
  more: "Un biglietto in più",
  fewer: "Un biglietto in meno",
  contactOf: (n) => `Dove arriva il biglietto ${n}`,
  contact: "Dove arriva il biglietto",
  contactHint: "Telefono o email",
  contactWrong: "Scrivi un numero di telefono o un'email.",
  limit: (max) => `Le regole tariffarie permettono di pagare per ${max} persone alla volta. Togline una per continuare.`,
  price: (cents) => `€ ${(cents / 100).toFixed(2).replace(".", ",")}`,
  pay: (n, price) => `Paga ${n === 1 ? "1 biglietto" : `${n} biglietti`} · ${price}`,
  payNone: "Scegli quanti biglietti",
  issuedTitle: "Biglietti emessi",
  issuedIntro: "Ognuno usa il suo biglietto dal proprio telefono: nessuno paga di nuovo al tornello.",
  issuedOther: (n) => `Biglietto ${n}`,
  delivered: (where) => `Consegnato su ${where}`,
  notDelivered: (where) => `Non consegnato su ${where}`,
  notDeliveredNote: "Il biglietto è emesso ma non è arrivato. Riprova, o cambia il recapito.",
  retry: "Riprova la consegna",
  again: "Paga per altre persone",
  validFor: "Valido"
};

/* Un recapito a cui un biglietto può arrivare: un'email o un numero di telefono. */
function isContact(text) {
  const value = text.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || (/^\+?[\d\s.-]+$/.test(value) && value.replace(/\D/g, "").length >= 8);
}

// Un numero non si spezza su due righe.
const unbroken = (text) => text.replaceAll(" ", " ");

class CompanionTickets extends HTMLElement {
  connectedCallback() {
    this.ticket = MOCK_FARE_RULES.companionTicket;
    this.max = MOCK_FARE_RULES.maxCompanionsPerPayment;
    this.start();
    /* Nella presentazione lo schermo non deve partire vuoto: tickets=N parte con N
       biglietti già chiesti, da riempire. Vale solo all'apertura: "Paga per altre
       persone" riporta a zero. */
    const asked = Number(new URLSearchParams(location.search).get("tickets"));
    if (Number.isInteger(asked) && asked >= 1 && asked <= 9) this.others = Array(asked).fill(MOCK_PROFILE.phone);
    this.attachShadow({ mode: "open" });
    this.render();
  }

  /* Nessuno è scelto in partenza: un pagamento pronto che nessuno ha chiesto è un costo a sorpresa. */
  start() {
    this.paid = null;
    // Un biglietto per ogni persona con te: senza nome, ognuno con il suo recapito (U14).
    this.others = [];
  }

  get count() {
    return this.others.length;
  }

  get overLimit() {
    return this.max !== null && this.count > this.max;
  }

  step(by) {
    // Precompilato con il recapito dell'account: il biglietto arriva di default sullo stesso
    // telefono di chi paga, da far vedere di persona a chi non ha un recapito suo (owner,
    // 18/12/2026). Resta un campo, non un vincolo: si cambia per mandarlo altrove.
    if (by > 0) this.others.push(MOCK_PROFILE.phone);
    else this.others.pop();
    this.render();
    // Aggiunto un biglietto si scrive dove va; toltone uno si resta sul pulsante, se c'è ancora.
    if (by > 0) this.focusOn(`[data-other="${this.others.length - 1}"]`);
    else this.focusOn(this.others.length ? "[data-step='-1']" : "[data-step='1']");
  }

  focusOn(selector) {
    this.shadowRoot.querySelector(selector)?.focus();
  }

  pay() {
    if (this.count === 0 || this.overLimit) return;
    // No ticket without a recipient: the fields still to be filled are asked for before paying.
    const missing = this.others.findIndex((contact) => !isContact(contact));
    if (missing !== -1) {
      this.shadowRoot.querySelectorAll("[data-other]").forEach((input) => this.checkField(input));
      this.focusOn(`[data-other="${missing}"]`);
      return;
    }
    this.paid = this.others.map((contact, i) => ({
      name: COMPANION_LABELS.issuedOther(i + 1),
      recipient: contact.trim(),
      deliveryFails: i + 1 === MOCK_DELIVERY_FAILS_AT
    }));
    this.render();
    this.toTop();
  }

  retry(index, contact) {
    this.paid[index] = { ...this.paid[index], recipient: contact.trim(), deliveryFails: false };
    this.render();
    const card = this.shadowRoot.querySelectorAll(".ticket")[index].querySelector(".name");
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
  }

  reset() {
    this.start();
    this.render();
    this.toTop();
  }

  /* La schermata è un'altra: si ricomincia dall'alto, anche con la tastiera. */
  toTop() {
    const first = this.shadowRoot.querySelector("h2, .muted");
    first.tabIndex = -1;
    first.focus({ preventScroll: true });
    this.scrollIntoView({ block: "start" });
  }

  el(tag, className, text = "") {
    return Object.assign(document.createElement(tag), { className, textContent: text });
  }

  button(className, text, onClick) {
    const button = this.el("button", className, text);
    button.type = "button";
    button.addEventListener("click", onClick);
    return button;
  }

  /* Un campo per il recapito, con il suo errore sotto quando serve. */
  field(label, value) {
    const box = this.el("label", "field");
    const input = this.el("input", "");
    input.type = "text";
    input.value = value;
    input.placeholder = COMPANION_LABELS.contactHint;
    input.autocomplete = "off";
    const wrong = this.el("span", "sub sub--warn", "");
    wrong.setAttribute("role", "alert");
    // L'errore se ne va mentre si corregge.
    input.addEventListener("input", () => { if (isContact(input.value)) this.checkField(input); });
    box.append(this.el("span", "sub", label), input, wrong);
    return { box, input };
  }

  checkField(input) {
    const ok = isContact(input.value);
    input.setAttribute("aria-invalid", String(!ok));
    input.nextElementSibling.textContent = ok ? "" : COMPANION_LABELS.contactWrong;
    return ok;
  }

  render() {
    this.shadowRoot.replaceChildren(this.styleTag(), this.paid ? this.issuedView() : this.selectView());
  }

  othersBox() {
    const L = COMPANION_LABELS;
    const box = this.el("div", "others");
    const head = this.el("div", "others__head");
    const words = this.el("div", "");
    words.append(this.el("p", "name", L.others), this.el("p", "sub", L.othersNote));
    const stepper = this.el("div", "stepper");
    const less = this.button("", "−", () => this.step(-1));
    less.setAttribute("aria-label", L.fewer);
    less.disabled = this.others.length === 0;
    less.dataset.step = "-1";
    const count = this.el("output", "", this.others.length);
    const plus = this.button("", "+", () => this.step(1));
    plus.setAttribute("aria-label", L.more);
    plus.dataset.step = "1";
    stepper.append(less, count, plus);
    head.append(words, stepper);
    box.append(head);
    this.others.forEach((contact, i) => {
      const { box: field, input } = this.field(L.contactOf(i + 1), contact);
      input.dataset.other = i;
      input.addEventListener("input", () => { this.others[i] = input.value; });
      box.append(field);
    });
    return box;
  }

  selectView() {
    const L = COMPANION_LABELS;
    const box = document.createElement("div");
    box.append(this.el("p", "muted", L.intro(this.ticket.type)), this.othersBox());

    if (this.overLimit) box.append(this.el("p", "told told--warn", L.limit(this.max)));

    const pay = this.button("action", this.count === 0 ? L.payNone : L.pay(this.count, L.price(this.count * this.ticket.priceCents)), () => this.pay());
    pay.disabled = this.count === 0 || this.overLimit;
    const foot = this.el("div", "foot");
    foot.append(pay);
    box.append(foot);
    return box;
  }

  /* Il codice non si vede qui: ogni biglietto si usa dal telefono di chi lo riceve. */
  issuedView() {
    const L = COMPANION_LABELS;
    const box = document.createElement("div");
    const list = document.createElement("ul");
    this.paid.forEach((c, i) => {
      const li = this.el("li", "ticket" + (c.deliveryFails ? " ticket--undelivered" : ""));
      li.append(
        this.el("p", "name", c.name),
        this.el("p", c.deliveryFails ? "sub sub--warn" : "sub sub--ok", (c.deliveryFails ? L.notDelivered : L.delivered)(unbroken(c.recipient)))
      );
      if (c.deliveryFails) {
        const { box: field, input } = this.field(L.contact, c.recipient);
        const retry = () => (this.checkField(input) ? this.retry(i, input.value) : input.focus());
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") retry(); });
        li.append(this.el("p", "sub", L.notDeliveredNote), field, this.button("action action--quiet", L.retry, retry));
      }
      list.append(li);
    });
    box.append(this.el("h2", "", L.issuedTitle), this.el("p", "muted", `${this.ticket.type} · ${this.ticket.zones} · ${L.validFor} ${this.ticket.validFor}. ${L.issuedIntro}`), list, this.button("action action--quiet", L.again, () => this.reset()));
    return box;
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: block; scroll-margin-top: var(--space-xl); }
      [tabindex="-1"]:focus { outline: none; }
      h2 { font-size: 18px; margin: 0 0 var(--space-xs); }
      p { margin: 0; }
      .muted { color: var(--muted); font-size: var(--text-size-body); margin-bottom: var(--space-lg); }
      ul {
        list-style: none;
        margin: 0 0 var(--space-lg);
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
      }

      .name { font-weight: 600; }
      .sub { color: var(--muted); font-size: var(--text-size-small); overflow-wrap: anywhere; }
      .sub--warn { color: var(--warn); }
      .sub--ok { color: var(--ok); }

      .stepper button:focus-visible, .action:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }

      .others { display: grid; gap: var(--space-md); margin-bottom: var(--space-lg); padding: var(--space-md) var(--space-lg); background: var(--card); border: 1px solid var(--line); border-radius: var(--radius-lg); }
      .others__head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
      .stepper { flex: none; display: flex; align-items: center; }
      .stepper button { width: 44px; height: 44px; border: 1px solid var(--accent); border-radius: var(--radius-md); background: var(--card); color: var(--accent); font: inherit; font-size: var(--text-size-head); font-weight: 700; cursor: pointer; }
      .stepper button:disabled { border-color: var(--line); color: var(--muted); cursor: not-allowed; }
      .stepper output { min-width: 36px; text-align: center; font-weight: 700; }
      .field { display: grid; gap: var(--space-xs); }
      .field input { width: 100%; min-height: 48px; padding: 0 var(--space-lg); border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--card); color: var(--text); font: inherit; }
      .field input[aria-invalid="true"] { border-color: var(--warn); }
      .field input:focus-visible { outline: var(--focus-ring); outline-offset: 1px; }
      .field [role="alert"]:empty { display: none; }

      .told { color: var(--muted); font-size: var(--text-size-small); margin: 0 0 var(--space-lg); }
      .told--warn { color: var(--warn); }

      .ticket {
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: var(--radius-lg);
        padding: var(--space-lg);
        display: grid;
        gap: var(--space-sm);
      }
      .ticket--undelivered { border-color: var(--warn); }

      /* L'azione resta in vista e la lista le scorre sotto, come nell'app ATM. */
      .foot { position: sticky; bottom: -28px; margin-bottom: -28px; padding: var(--space-md) 0 28px; background: var(--bg); }
      .action {
        width: 100%;
        background: var(--accent);
        color: var(--card);
        font: inherit;
        font-weight: 700;
        padding: var(--space-lg);
        border: 1px solid var(--accent);
        border-radius: var(--radius-md);
        cursor: pointer;
      }
      .action:disabled {
        background: var(--card);
        color: var(--muted);
        border: 1px solid var(--line);
        cursor: not-allowed;
      }
      .action--quiet {
        background: var(--card);
        color: var(--accent);
        margin-top: var(--space-xs);
      }
    `;
    return style;
  }
}

// Self-check: la consegna che fallisce deve toccare un biglietto che esiste davvero,
// se no il ramo "non consegnato" non si vede mai nel prototipo.
if (!Number.isInteger(MOCK_DELIVERY_FAILS_AT) || MOCK_DELIVERY_FAILS_AT < 1) {
  console.error("data/companion-tickets.js: MOCK_DELIVERY_FAILS_AT non è il numero di un biglietto");
}
for (const [text, want] of [["+39 340 778 2210", true], ["a@b.it", true], ["", false], ["a@b", false], ["12 34", false], ["ciao", false]]) {
  if (isContact(text) !== want) console.error(`companion-tickets: "${text}" come recapito è giudicato male`);
}

customElements.define("companion-tickets", CompanionTickets);
