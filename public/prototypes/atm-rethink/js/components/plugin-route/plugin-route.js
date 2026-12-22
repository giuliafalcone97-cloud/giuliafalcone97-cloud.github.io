/* <plugin-route> — ATM come livello dentro un'app di percorso altrui (Giulia, 18/12/2026:
   «e se ATM fosse un plug-in dentro Google Maps, Moovit o Citymapper?»).

   La pagina mostra lo stesso percorso due volte, con un interruttore: senza il livello, come
   lo dà l'app ospite da sola; con il livello, quello che ATM aggiunge sulla sua tratta. Il
   confronto è il contenuto: non c'è una schermata nuova da imparare, c'è un pezzo in più
   dentro quella dove le persone sono già (touchpoints.md TP2).

   Cosa aggiunge il livello, e da dove viene — niente di inventato qui:
     · lo stato del tempo di attesa, da js/waiting-time.js (U04–U07). Dove la regola rifiuta
       il numero, il livello non ne scrive nessuno: è il punto per cui esiste, perché l'app
       ospite quel numero lo mostra lo stesso (Sara su Moovit: "è sempre sbagliata…
       magari è il doppio");
     · l'avviso con motivo e fin dove arriva, da data/service-disruptions.js (U08, U09);
     · le segnalazioni di chi è alla fermata, da data/rider-reports.js con la soglia e la
       mezz'ora di <service-ask> (U18);
     · il titolo di viaggio, che NON è nel livello: si apre nell'app ATM. La convalida è
       dell'azienda e un plug-in non la serve. La riga lo dice e il pulsante esce di qui.

   Eccezione dichiarata a style.md: qui l'ospite non è ATM, quindi la cornice non è quella
   del padrone di casa di `app-as-is/`. I valori dell'ospite — grigi freddi, un blu di
   servizio — stanno in questo file come quelli di <app-chrome> stanno nel suo, e non sono
   token: non sono nostri. Quello che è di ATM dentro il riquadro usa i token di ATM, perché
   si deve vedere di chi è.

   shortcut: un solo percorso, una sola tratta col livello, nessuna mappa — serve a far
   vedere l'innesto, non a rifare un pianificatore. Quando si deciderà di portarlo avanti,
   il percorso va preso da js/trip-planner.js invece che da data/plugin-route.js.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM.

   Attributo `layer` = "off" toglie il livello. */

const PLUGIN_ROUTE_LABELS = {
  hostNote: "App di percorso · esempio senza marchio",
  walk: (min) => `A piedi, ${min} min`,
  ride: (stops, min) => `${stops} fermate · ${min} min`,
  towards: (destination) => `verso ${destination}`,
  getOff: (stop) => `Scendi a ${stop}`,
  hostWait: (min) => `fra ${min} min`,
  hostSource: "Dall'orario del servizio",
  layerTag: "ATM",
  layerTitle: "Dal servizio, in tempo reale",
  noReliableTime: "Nessun tempo affidabile adesso",
  updateInProgress: (known) => known,
  fresh: "aggiornato ora",
  aged: (seconds) => `aggiornato ${Math.round(seconds / 60) || 1} min fa`,
  wait: (min) => `Fra ${min} min`,
  riders: (n, last) =>
    `${n} persone alla fermata dicono che è appena passato · l'ultima ${last} min fa`,
  ticketTitle: "Il biglietto resta nell'app ATM",
  ticketWhy: "La convalida al tornello è dell'azienda: questo livello non la può fare.",
  ticketAction: "Apri il titolo di viaggio",
  off: "Livello ATM spento: resta quello che l'app ospite sa da sola."
};

/* Lo stato del tempo, detto a parole. Pura: la prova in fondo al file la interroga senza
   schermo. Dove la regola rifiuta il numero, qui non ne esce nessuno. */
function pluginWaitText(state) {
  if (state.name === "time-available") return PLUGIN_ROUTE_LABELS.wait(state.minutes);
  if (state.name === "update-in-progress") return PLUGIN_ROUTE_LABELS.updateInProgress(state.known);
  return PLUGIN_ROUTE_LABELS.noReliableTime;
}

/* La riga di arrivo di questa tratta, come sta nei dati del servizio: la stessa che leggono
   le schermate dell'app ATM, così le due non possono dire cose diverse. */
function pluginArrival(leg) {
  const stop = MOCK_STOPS.find((s) => s.id === leg.stopId);
  if (!stop) return null;
  return stop.lines.find((l) => l.line === leg.line && l.destination === leg.destination) || null;
}

/* Le fermate che la tratta attraversa davvero, da dove si sale a dove si scende. */
function legCrossedStops(leg) {
  const network = LINE_NETWORK.get(leg.line);
  if (!network) return [];
  const names = network.stops.map((s) => s.name);
  const from = names.indexOf(MOCK_STOPS.find((s) => s.id === leg.stopId)?.name);
  const to = names.indexOf(leg.getOff);
  if (from < 0 || to < 0) return [];
  return names.slice(Math.min(from, to), Math.max(from, to) + 1);
}

/* Gli avvisi di questa tratta: non quelli della linea, quelli del pezzo di linea che si
   percorre. È la regola che l'app ATM oggi non applica — l'avviso lì è scritto per la linea
   intera, e chi non attraversa il tratto interrotto se lo legge lo stesso. Qui si può fare
   perché il percorso dice da dove a dove si va, e un livello dentro un'app di percorso quel
   dato ce l'ha sempre. */
function pluginTrouble(leg) {
  const crossed = legCrossedStops(leg);
  return lineTrouble(leg.line).filter((d) =>
    d.stopIds.some((id) => crossed.includes(MOCK_STOPS.find((s) => s.id === id)?.name)));
}

class PluginRoute extends HTMLElement {
  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.render();
  }

  static get observedAttributes() {
    return ["layer"];
  }

  attributeChangedCallback() {
    if (this.shadowRoot) this.render();
  }

  get layerOn() {
    return this.getAttribute("layer") !== "off";
  }

  render() {
    const route = MOCK_PLUGIN_ROUTE;
    const page = document.createElement("div");
    page.className = "page";

    const head = document.createElement("header");
    head.className = "head";
    head.append(
      this.text("p", "host", PLUGIN_ROUTE_LABELS.hostNote),
      this.text("h1", "", `${route.from} → ${route.to}`),
      this.text("p", "when", `${route.departAt} – ${route.arriveAt} · ${route.minutes} min`)
    );

    const list = document.createElement("ol");
    list.className = "legs";
    for (const leg of route.legs) list.append(leg.kind === "walk" ? this.walkLeg(leg) : this.rideLeg(leg));

    page.append(head, list);
    if (!this.layerOn) page.append(this.text("p", "off", PLUGIN_ROUTE_LABELS.off));
    this.shadowRoot.replaceChildren(this.styleTag(), page);
  }

  walkLeg(leg) {
    const item = document.createElement("li");
    item.className = "leg leg--walk";
    item.append(
      this.text("p", "legTitle", PLUGIN_ROUTE_LABELS.walk(leg.minutes)),
      this.text("p", "legSub", leg.text)
    );
    return item;
  }

  rideLeg(leg) {
    const item = document.createElement("li");
    item.className = "leg leg--ride";

    const top = document.createElement("div");
    top.className = "rideTop";
    const badge = document.createElement("line-badge");
    badge.setAttribute("line", leg.line);
    badge.setAttribute("mode", leg.mode);
    const words = document.createElement("div");
    words.append(
      this.text("p", "legTitle", PLUGIN_ROUTE_LABELS.towards(leg.destination)),
      this.text("p", "legSub", `${PLUGIN_ROUTE_LABELS.ride(leg.stops, leg.minutes)} · ${PLUGIN_ROUTE_LABELS.getOff(leg.getOff)}`)
    );
    top.append(badge, words);
    item.append(top);

    // Senza il livello l'ospite dice il numero che ha, e non ha altro da dire.
    if (!this.layerOn) {
      const host = document.createElement("div");
      host.className = "hostWait";
      host.append(
        this.text("p", "hostWaitValue", PLUGIN_ROUTE_LABELS.hostWait(leg.hostMinutes)),
        this.text("p", "legSub", PLUGIN_ROUTE_LABELS.hostSource)
      );
      item.append(host);
      return item;
    }

    item.append(this.layer(leg));
    return item;
  }

  layer(leg) {
    const box = document.createElement("section");
    box.className = "atm";

    const head = document.createElement("p");
    head.className = "atmHead";
    head.append(
      Object.assign(document.createElement("span"), { className: "tag", textContent: PLUGIN_ROUTE_LABELS.layerTag }),
      Object.assign(document.createElement("span"), { textContent: PLUGIN_ROUTE_LABELS.layerTitle })
    );
    box.append(head);

    const arrival = pluginArrival(leg);
    if (arrival) {
      const state = waitingTimeState(arrival);
      box.append(this.text("p", "atmWait", pluginWaitText(state)));
      if (state.name === "time-available") {
        box.append(this.text("p", "atmSub", state.fresh ? PLUGIN_ROUTE_LABELS.fresh : PLUGIN_ROUTE_LABELS.aged(state.ageSeconds)));
      }

      // Quello che dicono gli altri, con la soglia e la mezz'ora di <service-ask> (U18).
      const said = typeof othersSaid === "function" ? othersSaid("passed", arrival, null) : null;
      if (said && said.counts.yes) {
        box.append(this.text("p", "atmRiders", PLUGIN_ROUTE_LABELS.riders(said.counts.yes, Math.round(said.lastMinutes))));
      }
    }

    for (const disruption of pluginTrouble(leg)) box.append(this.notice(disruption));
    if (leg.needsTicket) box.append(this.ticket());
    return box;
  }

  notice(disruption) {
    const item = document.createElement("div");
    item.className = "notice";
    const stops = disruption.stopIds.map((id) => MOCK_STOPS.find((s) => s.id === id)?.name || id);
    const lines = [
      disruption.cause ? DISRUPTION_LABELS.cause(disruption.cause) : DISRUPTION_LABELS.causeUnknown,
      ...(disruption.more ? [disruption.more] : []),
      DISRUPTION_LABELS.extent(disruption.lines, stops)
    ];
    item.append(this.text("p", "noticeWhat", disruption.whatHappens), ...lines.map((t) => this.text("p", "atmSub", t)));
    return item;
  }

  ticket() {
    const row = document.createElement("div");
    row.className = "ticket";
    row.append(
      this.text("p", "ticketTitle", PLUGIN_ROUTE_LABELS.ticketTitle),
      this.text("p", "atmSub", PLUGIN_ROUTE_LABELS.ticketWhy)
    );
    const action = document.createElement("a");
    action.className = "action";
    action.href = "pass.html?show=1";
    action.textContent = PLUGIN_ROUTE_LABELS.ticketAction;
    row.append(action);
    return row;
  }

  text(tag, className, textContent) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = textContent;
    return node;
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      /* I valori dell'ospite: non sono token, non sono di ATM. Grigi freddi e un blu di
         servizio, di nessuna delle tre app vere. */
      :host {
        --host-bg: #f1f3f6;
        --host-card: #ffffff;
        --host-line: #d9dde4;
        --host-text: #1f2430;
        --host-muted: #5d6676;
        --host-accent: #2f5ca8;
        display: block;
        height: 100%;
        overflow: auto;
        background: var(--host-bg);
        color: var(--host-text);
        font-family: var(--font-ui);
      }
      *, *::before, *::after { box-sizing: border-box; }
      :focus-visible { outline: 2px solid var(--host-accent); outline-offset: 2px; }
      p { margin: 0; }

      .page { padding: var(--space-xl) var(--space-lg) 28px; display: grid; gap: var(--space-lg); }
      .head { background: var(--host-card); border: 1px solid var(--host-line); border-radius: 14px; padding: var(--space-lg); }
      .host { color: var(--host-muted); font-size: 11px; text-transform: uppercase; letter-spacing: .08em; }
      h1 { margin: 6px 0 2px; font-size: 19px; line-height: 1.2; }
      .when { color: var(--host-muted); font-size: var(--text-size-small); }

      .legs { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--space-md); }
      .leg { background: var(--host-card); border: 1px solid var(--host-line); border-radius: 14px; padding: var(--space-lg); }
      .leg--walk { background: transparent; border-style: dashed; }
      .legTitle { font-size: var(--text-size-body); font-weight: 600; }
      .legSub { color: var(--host-muted); font-size: var(--text-size-small); }
      .rideTop { display: flex; align-items: flex-start; gap: var(--space-md); }

      .hostWait { margin-top: var(--space-md); padding-top: var(--space-md); border-top: 1px solid var(--host-line); }
      .hostWaitValue { font-size: 17px; font-weight: 600; }
      .off { color: var(--host-muted); font-size: var(--text-size-small); text-align: center; }

      /* Il pezzo di ATM dentro la casa di un altro: i colori sono i suoi, e si vede. */
      .atm {
        margin-top: var(--space-md);
        border-left: 3px solid var(--accent);
        border-radius: 0 10px 10px 0;
        background: #fff7f3;
        padding: var(--space-md) var(--space-lg);
        display: grid;
        gap: var(--space-xs);
      }
      .atmHead { display: flex; align-items: center; gap: var(--space-sm); color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: .08em; }
      .tag { background: var(--accent); color: #fff; font-weight: 700; padding: 2px 6px; border-radius: 4px; letter-spacing: .04em; }
      .atmWait { font-family: var(--font-display); font-weight: 900; letter-spacing: -0.035em; font-size: 22px; line-height: 1.1; color: var(--text); }
      .atmSub { color: var(--muted); font-size: var(--text-size-small); }
      .atmRiders { color: var(--text); font-size: var(--text-size-small); }

      .notice { margin-top: var(--space-sm); padding-top: var(--space-sm); border-top: 1px solid var(--warn-line); display: grid; gap: 2px; }
      .noticeWhat { font-size: var(--text-size-body); font-weight: 600; }

      .ticket { margin-top: var(--space-sm); padding-top: var(--space-md); border-top: 1px solid var(--line); display: grid; gap: var(--space-xs); justify-items: start; }
      .ticketTitle { font-size: var(--text-size-body); font-weight: 600; }
      .action {
        margin-top: var(--space-xs);
        background: var(--accent);
        color: #fff;
        text-decoration: none;
        font-size: var(--text-size-body);
        font-weight: 600;
        padding: 10px var(--space-xl);
        border-radius: var(--radius-lg);
        min-height: 44px;
        display: inline-flex;
        align-items: center;
      }
    `;
    return style;
  }
}

/* Prova: il livello non scrive mai un numero che la regola dei tempi rifiuta, e il numero
   dell'ospite è davvero quello grezzo del feed — se qualcuno cambia uno dei due, il
   confronto della pagina diventa finto e questo lo dice. Pura: nessuno schermo. */
(function checkPluginRoute() {
  const failures = [];
  const hasDigit = (text) => /\d/.test(text);

  if (hasDigit(pluginWaitText({ name: "no-reliable-time", because: "prova" }))) {
    failures.push("senza tempo affidabile il livello scrive comunque un numero");
  }
  if (pluginWaitText({ name: "time-available", minutes: 4, fresh: true }) !== "Fra 4 min") {
    failures.push("il tempo disponibile non è detto con i suoi minuti");
  }

  for (const leg of MOCK_PLUGIN_ROUTE.legs.filter((l) => l.kind === "ride")) {
    const arrival = pluginArrival(leg);
    if (!arrival) {
      failures.push(`la tratta ${leg.line} verso ${leg.destination} non sta in data/stops-and-arrivals.js`);
      continue;
    }
    if (leg.hostMinutes !== arrival.minutes) {
      failures.push(`${leg.line}: l'ospite mostra ${leg.hostMinutes} min, il feed ne ha ${arrival.minutes}`);
    }

    // L'avviso si mostra solo se tocca il tratto percorso: se questo filtro smette di
    // funzionare, la pagina promette una cosa e ne fa un'altra.
    const crossed = legCrossedStops(leg);
    if (!crossed.length) failures.push(`${leg.line}: non si sa quali fermate attraversa`);
    for (const d of pluginTrouble(leg)) {
      const names = d.stopIds.map((id) => MOCK_STOPS.find((s) => s.id === id)?.name);
      if (!names.some((n) => crossed.includes(n))) {
        failures.push(`${leg.line}: l'avviso "${d.id}" non tocca il tratto percorso ma viene mostrato`);
      }
    }
  }

  if (failures.length) console.error("plugin-route:", failures.join(" · "));
})();

customElements.define("plugin-route", PluginRoute);
