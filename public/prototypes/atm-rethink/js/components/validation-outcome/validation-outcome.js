/* <validation-outcome> — U13 of knowledge-base/specs/validation-outcome-signal.md.

   At the turnstile, as soon as the person presents the pass, the service says whether it was
   read or not, and while it does not know yet, that it does not know yet. The three are told
   apart without reading anything: each has its own shape, its own movement and its own
   colour. The words are there for whoever does read, and for a screen reader.

   "Not yet known" lasts at most 3 seconds (VALIDATION_CAP_MS): past it the outcome is "not
   read", because nothing was registered — and an outcome arriving later does not undo that.

   With a pass on a physical card the service learns nothing, so no outcome is given at all
   rather than a guessed one: the phone stays as it is.

   `present()` is the gesture at the turnstile: the page's commands call it, not the phone.

   The spec does not decide the form of the signal. It is chosen here, from instructions/style.md:
     · rule 2 — the outcome takes the foreground: it covers the screen instead of queueing
       under the service messages, so nothing stands between the person and it at the gate.
     · rule 3 — the 3-second bound is drawn as a line that runs out, so the wait is seen
       rather than counted.
     · rule 7 — movement carries the attention and colour stays restrained: one coloured
       mark on the neutral card, not a coloured panel.
   Where movement is refused (prefers-reduced-motion), shape and colour still tell the three
   apart: the line is shown full and still, and nothing is lost but the animation.

   Nothing is registered unless the outcome is "read" (tripRegistered).

   Reads MOCK_VALIDATION_ATTEMPTS (data/validation-attempts.js). Spends no carnet ride and
   touches no other component: the ride belongs to U11 (Unobstructed ticket access).

   Self-sufficient per spec 00 R03: JavaScript, CSS and markup in this one file, shadow DOM,
   global tokens only. Vanilla, no library, no build step (foundation.md §2). */

// The story's bound is "pochi secondi"; README §7 uses 3 seconds for the other goal at the
// gate, so the two bounds at the gate are the same.
const VALIDATION_CAP_MS = 3000;

/* The whole rule, as one pure function: what the person is told, this long after presenting
   the pass. Kept out of the element so it can be checked without a turnstile. */
function validationState(attempt, elapsedMs) {
  if (!attempt || attempt.passHeldBy === "physical-card") return "no-signal";
  // An outcome counts only if it arrives within the bound: past it, nothing was registered.
  const arrivesInTime = attempt.outcome && attempt.afterMs <= VALIDATION_CAP_MS;
  if (!arrivesInTime) return elapsedMs >= VALIDATION_CAP_MS ? "not-read" : "unknown";
  return elapsedMs >= attempt.afterMs ? attempt.outcome : "unknown";
}

/* Nothing is registered unless the outcome is "read". */
function tripRegistered(state) {
  return state === "read";
}

const VALIDATION_LABELS = {
  close: "Chiudi",
  unknown: "Lettura in corso",
  unknownSub: "Tieni il titolo sul lettore.",
  read: "Letto",
  readSub: "Puoi passare.",
  notRead: "Non letto",
  notReadSub: "Riprova o cambia tornello.",
  registeredYes: "Viaggio registrato",
  registeredNo: "Nessun viaggio registrato",
  registeredNotYet: "Viaggio non ancora registrato"
};

class ValidationOutcome extends HTMLElement {
  connectedCallback() {
    this.attempt = MOCK_VALIDATION_ATTEMPTS[0];
    this.state = "idle";
    this.timer = null;
    this.attachShadow({ mode: "open" });
    this.render();
  }

  disconnectedCallback() {
    clearTimeout(this.timer);
  }

  /* The prototype's stand-in for the turnstile: which situation the next attempt is. */
  setAttempt(attempt) {
    clearTimeout(this.timer);
    this.attempt = attempt;
    this.state = "idle";
    this.render();
  }

  present() {
    clearTimeout(this.timer);
    this.state = validationState(this.attempt, 0);
    this.render();
    if (this.state !== "unknown") return;
    // Whichever comes first: the outcome, or the bound that turns silence into "not read".
    const arrivesInTime = this.attempt.outcome && this.attempt.afterMs <= VALIDATION_CAP_MS;
    const wait = arrivesInTime ? this.attempt.afterMs : VALIDATION_CAP_MS;
    this.timer = setTimeout(() => {
      this.state = validationState(this.attempt, wait);
      this.render();
      this.dispatchEvent(new CustomEvent("outcome", { detail: { state: this.state } }));
    }, wait);
  }

  close() {
    clearTimeout(this.timer);
    this.state = "idle";
    this.render();
  }

  markView() {
    const mark = document.createElement("div");
    mark.className = "mark";
    mark.setAttribute("aria-hidden", "true");

    if (this.state === "unknown") {
      // style.md rule 3: the bound is a line that runs out, not a spinner going nowhere.
      // Its duration is the rule's own bound, so the drawing cannot drift from the logic.
      const track = document.createElement("div");
      track.className = "track";
      const bar = document.createElement("div");
      bar.className = "track__bar";
      bar.style.setProperty("--wait", `${VALIDATION_CAP_MS}ms`);
      track.append(bar);
      mark.append(track);
    } else {
      mark.textContent = this.state === "read" ? "✓" : "✕";
    }
    return mark;
  }

  signalView() {
    // style.md rule 2: at the gate the outcome takes the foreground, over everything the
    // page holds — the ticket and the service messages included.
    const overlay = document.createElement("div");
    overlay.className = `overlay overlay--${this.state}`;

    const box = document.createElement("div");
    box.className = "signal";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "assertive");

    const title = document.createElement("p");
    title.className = "signal__title";
    const sub = document.createElement("p");
    sub.className = "signal__sub";
    if (this.state === "unknown") {
      title.textContent = VALIDATION_LABELS.unknown;
      sub.textContent = VALIDATION_LABELS.unknownSub;
    } else if (this.state === "read") {
      title.textContent = VALIDATION_LABELS.read;
      sub.textContent = VALIDATION_LABELS.readSub;
    } else {
      title.textContent = VALIDATION_LABELS.notRead;
      sub.textContent = VALIDATION_LABELS.notReadSub;
    }

    // The one place the registration is stated, and it is the rule that states it.
    const registered = document.createElement("p");
    registered.className = "signal__sub";
    registered.textContent = tripRegistered(this.state)
      ? VALIDATION_LABELS.registeredYes
      : this.state === "unknown"
        ? VALIDATION_LABELS.registeredNotYet
        : VALIDATION_LABELS.registeredNo;

    box.append(this.markView(), title, sub, registered);

    // While the outcome is not known the turnstile has the pass: nothing to press.
    if (this.state !== "unknown") {
      const actions = document.createElement("div");
      actions.className = "actions";
      // Riprovare è riappoggiare il titolo: non c'è un pulsante che lo faccia.
      actions.append(this.button(VALIDATION_LABELS.close, () => this.close()));
      box.append(actions);
    }

    overlay.append(box);
    return overlay;
  }

  button(label, onClick) {
    const button = document.createElement("button");
    button.className = "action";
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
  }

  render() {
    const parts = [this.styleTag()];

    if (this.state !== "idle" && this.state !== "no-signal") parts.push(this.signalView());

    this.shadowRoot.replaceChildren(...parts);

    // The overlay covers the screen, so the keyboard has to follow it: once there is an
    // outcome, the way out of it is where the focus is.
    if (this.state === "read" || this.state === "not-read") {
      this.shadowRoot.querySelector(".actions .action")?.focus();
    }
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      /* The global reset in css/style.css does not cross the shadow boundary, so the box
         model is set again here: without it width:100% plus padding overflows the screen. */
      *, *::before, *::after { box-sizing: border-box; }
      :focus-visible { outline: 2px solid var(--ink-text); outline-offset: 2px; }
      :host { display: block; }
      /* display:block sull'ospite batte la regola [hidden] del browser: va ridetta. */
      :host([hidden]) { display: none; }
      p { margin: 0; }

      /* L'esito copre tutto lo schermo del telefono, comunque sia scorsa la pagina: si
         ancora a .screen (css/style.css), che lo ritaglia agli angoli della cornice. */
      .overlay {
        /* La superficie scura della funzione: gli stessi nomi dei token, i valori della
           sotto-palette dichiarata in css/style.css. */
        --bg: var(--ink);
        --card: var(--ink-card);
        --line: var(--ink-line);
        --text: var(--ink-text);
        --muted: var(--ink-muted);
        --ok: var(--ink-ok);
        --warn: var(--ink-warn);
        color: var(--ink-text);
        position: absolute;
        inset: 0;
        background: var(--bg);
        display: grid;
        place-items: center;
        padding: var(--space-xl);
        z-index: 2;
      }

      /* style.md rule 7: the card stays neutral and the colour sits on the mark alone. */
      .signal {
        width: 100%;
        display: grid;
        justify-items: center;
        gap: var(--space-xs);
        text-align: center;
      }
      .signal__title {
        font-size: var(--text-size-display);
        margin-top: var(--space-lg);
        font-family: var(--font-display);
        font-weight: var(--weight-display);
        letter-spacing: var(--tracking-display);
        line-height: 1.05;
      }
      .signal__sub { color: var(--muted); font-size: var(--text-size-small); }

      .mark { font-size: 56px; line-height: 1; font-weight: 700; width: 100%; display: grid; place-items: center; }
      .overlay--read .mark { color: var(--ok); animation: settle .35s ease-out 1; }
      .overlay--not-read .mark { color: var(--warn); animation: refuse .4s ease-in-out 1; }

      /* Not yet known: the bound itself, drawn. It runs out, and the outcome replaces it. */
      .track {
        width: 70%;
        height: var(--space-sm);
        border-radius: var(--radius-md);
        background: var(--card);
        overflow: hidden;
      }
      .track__bar {
        height: 100%;
        width: 100%;
        background: var(--text);
        /* Si consuma da sinistra a destra: il movimento segue il verso di lettura. */
        transform-origin: right;
        animation: runout var(--wait) linear 1 forwards;
      }

      @keyframes settle { from { transform: scale(.4); opacity: 0 } to { transform: scale(1); opacity: 1 } }
      @keyframes refuse { 0%, 100% { transform: translateX(0) } 25% { transform: translateX(-10px) } 75% { transform: translateX(10px) } }
      @keyframes runout { from { transform: scaleX(1) } to { transform: scaleX(0) } }

      /* Movement is one of the three ways the outcomes are told apart, so where it is refused
         the other two still stand: the mark keeps its shape and its colour, and the line is
         shown whole and still. */
      @media (prefers-reduced-motion: reduce) {
        .mark, .track__bar { animation: none !important; }
      }


      .actions { width: 100%; display: grid; gap: var(--space-sm); margin-top: var(--space-xl); }
      .action {
        width: 100%;
        background: var(--accent);
        color: var(--text);
        font: inherit;
        font-weight: 600;
        padding: var(--space-lg);
        border: 0;
        border-radius: var(--radius-lg);
        cursor: pointer;
        margin-top: var(--space-md);
      }
      .actions .action { margin-top: 0; }
    `;
    return style;
  }
}

/* Self-check: the rule is a bound and three outcomes, so check the bound and the outcomes.
   Pure, so it runs without a turnstile and without touching the screen. */
(function checkValidationRule() {
  const card = { passHeldBy: "physical-card", outcome: null, afterMs: null };
  const quick = { passHeldBy: "service", outcome: "read", afterMs: 600 };
  const silent = { passHeldBy: "service", outcome: null, afterMs: null };
  const late = { passHeldBy: "service", outcome: "read", afterMs: 4200 };
  const failures = [];
  const is = (got, want, what) => { if (got !== want) failures.push(`${what}: ${got} invece di ${want}`); };

  is(validationState(card, 0), "no-signal", "tessera fisica, nessun segnale");
  is(validationState(card, 9000), "no-signal", "tessera fisica, anche dopo");
  is(validationState(quick, 0), "unknown", "prima della risposta");
  is(validationState(quick, 600), "read", "letto quando arriva");
  is(validationState(silent, 2999), "unknown", "entro i 3 secondi");
  is(validationState(silent, 3000), "not-read", "al limite dei 3 secondi");
  is(validationState(late, 3000), "not-read", "risposta tardiva, al limite");
  is(validationState(late, 4200), "not-read", "risposta tardiva non ribalta l'esito");
  is(tripRegistered("read"), true, "si registra solo se letto");
  is(tripRegistered("not-read"), false, "non letto non registra");
  is(tripRegistered("unknown"), false, "non ancora noto non registra");
  is(tripRegistered("no-signal"), false, "tessera fisica non registra");

  if (failures.length) console.error("validation-outcome (U13):", failures.join(" · "));
})();

customElements.define("validation-outcome", ValidationOutcome);
