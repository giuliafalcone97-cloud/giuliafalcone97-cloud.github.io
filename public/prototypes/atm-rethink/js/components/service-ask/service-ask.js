/* <service-ask> — la domanda che il servizio fa a chi è lì, perché in quel momento la persona
   ne sa più del servizio. È il gesto delle app di mappe, che dopo un viaggio chiedono conferma
   di quello che è appena successo, portato nei due momenti che questo progetto tiene:

     kind="passed"     il mezzo è appena passato? Va dove l'app ammette di non sapere quando
                       passa (U04, U05 di waiting-time-reliability-states.md) e sulla pagina
                       dell'arrivo. Chi è alla fermata lo dice a chi aspetta.
     kind="onboard"    com'è stare a bordo del mezzo in arrivo, per chi lo prende dopo. Si
                       chiede della corsa, mai di chi c'è sopra.

   La risposta resta nel browser, come i preferiti (js/favourites.js), e torna indietro a chi
   l'ha data: per mezz'ora al suo posto si legge quello che ha detto, così il comando non è una
   promessa mancata (style.md regola 14) e la stessa domanda non viene rifatta subito.

   Le parole dicono solo quello che succede davvero (U17 di service-asks-the-person.md): finché
   le segnalazioni non vengono raccolte, la risposta è registrata e basta. "Lo diciamo a chi
   aspetta" si potrà scrivere quando sarà vero.

   Sotto la domanda c'è quello che hanno detto gli altri, quando sono abbastanza (U18): non
   un numero, ma le loro risposte contate, dichiarate per quello che sono — segnalazioni di chi
   è lì, non una misura del servizio. Serve al pain point più grande della ricerca: sapere
   qualcosa in più sullo stato dei mezzi proprio dove il servizio ammette di non saperlo.

   shortcut: le segnalazioni degli altri sono finte e stanno in data/rider-reports.js, perché
   dietro non c'è nessun servizio che le raccoglie; e non rientrano nel tempo di attesa, che
   resta quello del servizio (U04–U07). Quando ATM dirà se e come si raccolgono, va sostituita
   la sorgente, non queste parole.

   `show(arrival, stop)` la riempie: servono la linea e la sua destinazione; la fermata serve
   solo a kind="passed", per nominarla nelle segnalazioni ("Fermata 15372").

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const SERVICE_ASK_LABELS = {
  passed: {
    question: (line) => `Il ${line} è appena passato da qui?`,
    why: "Il servizio non lo sa: tu sei lì e lo vedi.",
    answers: { yes: "Sì", no: "No" },
    said: { yes: "Hai detto che il mezzo era appena passato.", no: "Hai detto che non era ancora passato." },
    thanks: "Grazie: l'abbiamo registrato."
  },
  /* Si chiede com'è stare a bordo, non quanto è pieno: nelle interviste nessuno parla di
     affollamento in sé, parlano di come si sta. Sara dice che le dà ansia sia strapieno
     sia troppo vuoto, Marco racconta la persona ubriaca sul bus di notte. "Vuoto" come
     risposta buona sarebbe una risposta sbagliata alla loro domanda (18/12/2026).
     La domanda è sulla corsa, mai su chi c'è a bordo: vedi i confini nella spec. */
  onboard: {
    question: (line) => `Com'è a bordo del ${line}?`,
    why: "Il servizio non lo misura: tu sei lì.",
    answers: { calm: "Tranquillo", crowded: "Affollato", uneasy: "A disagio" },
    said: { calm: "Hai detto che era tranquillo.", crowded: "Hai detto che era affollato.", uneasy: "Hai detto che non ci stavi a tuo agio." },
    thanks: "Grazie: l'abbiamo registrato."
  },
  // Quando l'hai detto: le stesse parole dell'età di un tempo, in <stop-arrivals>.
  ago: (seconds) => (seconds < 60 ? "poco fa" : `${Math.round(seconds / 60)} min fa`),
  /* Una riga sola per quello che dicono gli altri: chi parla (chi è lì, non il servizio),
     i conti e quando. Due righe dicevano la stessa cosa e rubavano spazio ai passaggi. */
  others: (code) => `Fermata ${code}`,
  othersOnboard: "Chi c'è a bordo, non il servizio"
};

/* Due segnalazioni: il minimo per dire "gli altri". Una sola sarebbe una persona sola che parla
   con la voce del servizio, ed è proprio il numero che U05 promette di non mostrare. */
const SERVICE_ASK_MIN_REPORTS = 2;

/* Mezz'ora: più del tempo che si passa a una fermata, meno di un viaggio di ritorno. Passata,
   la domanda torna, perché nel frattempo è passato un altro mezzo. */
const SERVICE_ASK_REMEMBER_SECONDS = 1800;
const SERVICE_ASK_KEY = "atm-prototype-reports";

function serviceReports() {
  try {
    const kept = JSON.parse(localStorage.getItem(SERVICE_ASK_KEY));
    return kept && typeof kept === "object" ? kept : {};
  } catch {
    return {}; /* Senza memoria del browser si riparte dalla domanda. */
  }
}

function saveServiceReport(key, answer) {
  const all = { ...serviceReports(), [key]: { answer, at: Date.now() } };
  try {
    localStorage.setItem(SERVICE_ASK_KEY, JSON.stringify(all));
  } catch { /* Memoria piena o negata: la risposta vale per questa schermata e basta. */ }
  return all;
}

// Una risposta vale finché è recente: dopo, la domanda si rifà.
function recentServiceReport(key, reports = serviceReports()) {
  const kept = reports[key];
  if (!kept || typeof kept.at !== "number") return null;
  const seconds = Math.floor((Date.now() - kept.at) / 1000);
  return seconds > SERVICE_ASK_REMEMBER_SECONDS || seconds < 0 ? null : { ...kept, seconds };
}

/* Le segnalazioni degli altri su questa linea, in questo verso, dentro la stessa mezz'ora della
   propria risposta: contate per risposta data, più la propria se c'è. Restituisce null sotto la
   soglia, perché sotto la soglia non c'è niente da dire. */
function othersSaid(kind, arrival, mine) {
  const pool = typeof MOCK_RIDER_REPORTS === "undefined" ? [] : MOCK_RIDER_REPORTS;
  const theirs = pool.filter((r) => r.kind === kind && r.line === arrival.line
    && r.destination === arrival.destination && r.minutesAgo * 60 <= SERVICE_ASK_REMEMBER_SECONDS);
  const all = mine ? [...theirs, { answer: mine.answer, minutesAgo: mine.seconds / 60 }] : theirs;
  if (all.length < SERVICE_ASK_MIN_REPORTS) return null;
  const counts = {};
  for (const r of all) counts[r.answer] = (counts[r.answer] || 0) + 1;
  return { counts, total: all.length, lastMinutes: Math.min(...all.map((r) => r.minutesAgo)) };
}

class ServiceAsk extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    if (this.arrival) this.render();
  }

  show(arrival, stop) {
    this.arrival = arrival;
    // Il numero della fermata, per dire di dove sono le segnalazioni (kind="passed"): a
    // bordo non c'è una fermata da nominare.
    this.stopCode = stop ? stop.code : null;
    // La risposta è su quel mezzo, su quella linea, in quel verso: la stessa domanda su un
    // verso diverso è un'altra domanda.
    this.key = `${this.kind}:${arrival.line}:${arrival.destination}`;
    if (this.shadowRoot) this.render();
  }

  get kind() {
    return this.getAttribute("kind") === "onboard" ? "onboard" : "passed";
  }

  el(tag, cls, text) {
    return Object.assign(document.createElement(tag), { className: cls || "", textContent: text ?? "" });
  }

  render() {
    const L = SERVICE_ASK_LABELS[this.kind];
    const box = this.el("section", "ask");
    const said = recentServiceReport(this.key);

    if (said) {
      // Al posto della domanda, quello che hai risposto e quando: il tocco ha lasciato un segno.
      const answer = this.el("p", "ask__said", L.said[said.answer] || "");
      box.append(answer, this.el("p", "sub", `Detto ${SERVICE_ASK_LABELS.ago(said.seconds)}. ${L.thanks}`));
    } else {
      const answers = this.el("div", "ask__answers");
      answers.setAttribute("role", "group");
      answers.setAttribute("aria-label", L.question(this.arrival.line));
      for (const [id, word] of Object.entries(L.answers)) {
        const button = this.el("button", "ask__answer", word);
        button.type = "button";
        button.addEventListener("click", () => {
          saveServiceReport(this.key, id);
          this.render();
          // Il fuoco era sul bottone che non c'è più: va su quello che gli risponde.
          this.shadowRoot.querySelector(".ask__said")?.focus();
        });
        answers.append(button);
      }
      /* Dentro il blocco di una linea il perché è già scritto sopra, in grande: lì c'è
         scritto che non sappiamo quando passa. Qui sarebbe una riga ripetuta. */
      const head = [this.el("h2", "", L.question(this.arrival.line))];
      if (!this.hasAttribute("joined")) head.push(this.el("p", "sub", L.why));
      box.append(...head, answers);
    }

    /* Quello che dicono gli altri viene prima della domanda: è l'informazione per cui sei qui,
       e la domanda è quello che il servizio chiede in cambio. Dopo che hai risposto resta dov'è,
       con la tua risposta dentro il conto. */
    const others = othersSaid(this.kind, this.arrival, said);
    if (others && this.kind === "passed") {
      // Fermata [numero] - [N] sì, [N] no. (owner, 18/12/2026): il numero della fermata al
      // posto di "Chi è alla fermata", i conti senza il quando.
      const words = Object.entries(L.answers)
        .filter(([id]) => others.counts[id])
        .map(([id, word]) => `${others.counts[id]} ${word.toLowerCase()}`)
        .join(", ");
      box.prepend(this.el("p", "ask__others", `${SERVICE_ASK_LABELS.others(this.stopCode)} - ${words}.`));
    } else if (others) {
      const words = Object.entries(L.answers)
        .filter(([id]) => others.counts[id])
        .map(([id, word]) => `${word} ${others.counts[id]}`)
        .join(" · ");
      box.prepend(this.el("p", "ask__others",
        `${SERVICE_ASK_LABELS.othersOnboard} — ${words} · ${SERVICE_ASK_LABELS.ago(others.lastMinutes * 60)}`));
    }

    this.shadowRoot.replaceChildren(this.styleTag(), box);
    const answer = this.shadowRoot.querySelector(".ask__said");
    if (answer) {
      answer.tabIndex = -1;
      answer.setAttribute("role", "status");
    }
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: block; }
      /* display:block sull'host batte la regola [hidden] del browser: va ridetto. */
      :host([hidden]) { display: none; }
      p, h2 { margin: 0; }
      h2 { font-size: var(--text-size-section); }
      .ask { display: grid; gap: var(--space-sm); border: 1px solid var(--line); border-radius: var(--radius-md); padding: var(--space-lg); }
      /* joined: la scheda sta dentro il blocco di una linea, che la tiene già insieme alle
         altre cose che si dicono di quella linea. Una cornice dentro la cornice sarebbe un
         riquadro in più da leggere come un argomento a parte. */
      :host([joined]) .ask { border: 0; border-radius: 0; padding: 0; gap: var(--space-xs); }
      .sub { color: var(--muted); font-size: var(--text-size-small); }
      .ask__answers { display: flex; gap: var(--space-sm); }
      .ask__answer { flex: 1; min-height: 44px; border: 1px solid var(--accent); border-radius: var(--radius-md); background: var(--card); color: var(--accent); font: inherit; font-weight: 700; cursor: pointer; }
      .ask__said { font-weight: 600; }
      /* In grassetto: è un'altra voce, non la continuazione della propria. */
      .ask__others { font-weight: 600; font-size: var(--text-size-small); }
      .ask__answer:focus-visible, .ask__said:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
    `;
    return style;
  }
}

/* Verifica: ogni domanda ha una risposta scritta per ogni bottone, e una risposta tenuta da
   mezz'ora si rilegge mentre una di ieri no. */
(function checkServiceAsk() {
  for (const [kind, L] of Object.entries(SERVICE_ASK_LABELS)) {
    // In SERVICE_ASK_LABELS non ci sono solo domande: ago e others non ne sono.
    if (!L || !L.answers) continue;
    for (const id of Object.keys(L.answers)) {
      if (!L.said[id]) console.error(`service-ask: manca la risposta "${id}" di ${kind}`);
    }
  }
  const now = Date.now();
  const cases = [
    ["ora", { answer: "yes", at: now }, true],
    ["mezz'ora meno un minuto", { answer: "yes", at: now - (SERVICE_ASK_REMEMBER_SECONDS - 60) * 1000 }, true],
    ["ieri", { answer: "yes", at: now - 86400 * 1000 }, false],
    ["senza ora", { answer: "yes" }, false]
  ];
  for (const [what, kept, expected] of cases) {
    if (Boolean(recentServiceReport("k", { k: kept })) !== expected) {
      console.error(`service-ask: una risposta "${what}" dovrebbe ${expected ? "" : "non "}valere ancora`);
    }
  }
  /* Gli altri: sotto la soglia non si dice niente, la propria risposta entra nel conto, e una
     segnalazione più vecchia di mezz'ora non c'è più. */
  if (typeof MOCK_RIDER_REPORTS !== "undefined") {
    for (const r of MOCK_RIDER_REPORTS) {
      if (!SERVICE_ASK_LABELS[r.kind]?.answers[r.answer]) {
        console.error(`data/rider-reports.js: "${r.answer}" non è una risposta di ${r.kind}`);
      }
    }
    const nove = { line: "9", destination: "Porta Genova FS" };
    const sola = { line: "M3", destination: "Comasina" };
    if (!othersSaid("passed", nove)) console.error("service-ask: tre segnalazioni concordi dovrebbero mostrarsi");
    if (othersSaid("passed", sola)) console.error("service-ask: una sola segnalazione non deve mostrarsi");
    if (!othersSaid("passed", sola, { answer: "yes", seconds: 60 })) {
      console.error("service-ask: la propria risposta deve entrare nel conto degli altri");
    }
    const vecchie = othersSaid("passed", nove);
    if (vecchie && vecchie.total !== MOCK_RIDER_REPORTS
      .filter((r) => r.kind === "passed" && r.line === "9" && r.destination === "Porta Genova FS"
        && r.minutesAgo * 60 <= SERVICE_ASK_REMEMBER_SECONDS).length) {
      console.error("service-ask: nel conto entrano solo le segnalazioni dentro la mezz'ora");
    }
  }
})();

customElements.define("service-ask", ServiceAsk);
