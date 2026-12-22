/* <home-overview> — la scheda Home dell'app ATM: quello che vale la pena sapere prima di
   mettersi in viaggio. Ricostruita da app-as-is/home/.

   I blocchi, nell'ordine in cui servono (instructions/style.md, "The Home, in order"):
   la fermata più vicina; Succede ora, il primo avviso e la strada per gli altri; Preferiti;
   il titolo di viaggio, con la faccia che ha in Viaggia; la pubblicità di ATM; Cose da
   sapere (data/know-messages.js); Serve aiuto?, che apre la sua pagina; Anche questo è ATM.

   Legge MOCK_DISRUPTIONS, MOCK_PROFILE, MOCK_STOPS,
   MOCK_RELATED_SERVICES. Niente di quello che mostra è scritto qui dentro.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. Vanilla, nessuna libreria (foundation.md §2). */

const HOME_LABELS = {
  nowTitle: "Succede ora",
  walletTitle: "Il tuo titolo di viaggio",
  walletRides: (n, of) => `${n === 1 ? "corsa rimasta" : "corse rimaste"} su ${of}`,
  walletPass: "Abbonamento attivo",
  walletGo: "Mostra il titolo di viaggio",
  walletActivate: "Attiva la corsa",
  walletKinds: { carnet: "Carnet", subscription: "Abbonamento" },
  promoFrom: "Da ATM",
  promoTitle: "Viaggi tutti i giorni?",
  promoText: "Con l'abbonamento mensile non conti più le corse.",
  promoGo: "Scopri l'abbonamento",
  promoClose: "Chiudi la proposta",
  external: "si apre fuori dall'app",
  nowNone: "Nessun disservizio in corso sulle linee che prendi.",
  nowCount: (n) => (n === 1 ? "1 avviso in corso" : `${n} avvisi in corso`),
  // Accanto ai distintivi: quali sono le tue, nominate solo se non lo sono tutte.
  nowMine: (mine, all) => mine.length === all.length
    ? (mine.length === 1 ? "la tua linea" : "le tue linee")
    : (mine.length === 1 ? `la tua: ${mine[0]}` : `le tue: ${mine.join(", ")}`),
  nearTitle: "La fermata più vicina a te",
  nearGo: "Vai alla fermata",
  nearPlan: "Calcola percorso",
  nowNotMine: "Nessuno sulle tue linee",
  nowWhat: (lines, what) => `${lines}: ${what[0].toLowerCase()}${what.slice(1)}`,
  nowCauseUnknown: "Non si sa ancora perché",
  nowAll: "Vedi tutti gli avvisi",
  nearWhere: (metres, code) => `${metres < 20 ? "Sei qui" : metres < 1000 ? `A ${Math.round(metres / 10) * 10} m da te` : `A ${(metres / 1000).toFixed(1)} km da te`} · Pensilina ${code}`,
  nearTowards: (destination) => `per ${destination}`,
  nearNone: "Per ora nessuna linea ha un tempo affidabile.",
  minutesUnit: "min",
  regular: "Regolare",
  favouritesTitle: "Preferiti",
  favouritesNone: "Non ci sono ancora preferiti. Salva fermate, linee o percorsi con la stella.",
  favouriteNext: (line, minutes) => `Linea ${line} fra ${minutes} min`,
  favouriteNoTime: "Orari",
  favouriteUsed: "La fermata che usi di più",
  favouriteGone: (name) => `${name} non è più nei preferiti`,
  undo: "Annulla",
  knowMore: (n) => (n === 1 ? "Un'altra cosa" : `Altre ${n} cose`),
  favouriteLine: (places) => places.join(" – "),
  favouriteRoute: (names) => names.join(" – "),
  here: "Posizione attuale",
  knowTitle: "Cose da sapere",
  supportTitle: "Serve aiuto?",
  supportNote: "Numero verde, accessibilità, ATM Point",
  relatedTitle: "Anche questo è ATM"
};

// La finestra è la stessa del primo sguardo (js/first-view.js): "di solito" vuol dire la
// stessa cosa nelle due schermate, o la Home prometterebbe una fermata diversa.
// Oltre questa distanza la fermata più vicina è una meta, e serve sapere come arrivarci.
const HOME_FAR_METRES = 1000;
const HOME_RECENT_MINUTES = 30 * 24 * 60;

function mostUsedStop(profile, stops) {
  const counted = new Map();
  for (const use of profile.uses) {
    if (use.minutesAgo > HOME_RECENT_MINUTES) continue;
    counted.set(use.stopId, (counted.get(use.stopId) || 0) + 1);
  }
  let best = null;
  for (const [stopId, times] of counted) {
    const stop = stops.find((s) => s.id === stopId);
    if (stop && (!best || times > best.times)) best = { stop, times };
  }
  return best;
}

/* L'audit dell'app ATM descrive le righe di "Serve aiuto?" come riquadro con icona più
   etichetta: l'icona dice di che tipo è la riga prima che la si legga (moodboard/16).
   La mappa fra riga e icona sta qui e non nei dati: un'icona è interfaccia, e in data/
   ci va solo quello che il servizio sa (foundation.md §5). */
const HOME_ICONS = {
  bikemi: '<circle cx="6" cy="16.5" r="3.5"/><circle cx="18" cy="16.5" r="3.5"/><path d="M6 16.5 10 8h4l3 8.5M9 8h4.5l2.5 4"/>',
  parcheggi: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M10 16V8h2.6a2.7 2.7 0 0 1 0 5.4H10"/>',
  "linee-notturne": '<path d="M20 13.5A8 8 0 0 1 10.5 4a8 8 0 1 0 9.5 9.5z"/>'
};

/* I segni accanto ai titoli delle schede, come nell'app. */
const HOME_TITLE_ICONS = {
  stop: '<path d="M12 21c0-.1 6.5-6.1 6.5-10.6a6.5 6.5 0 1 0-13 0c0 4.5 6.5 10.6 6.5 10.6z"/><circle cx="12" cy="10.2" r="2.3"/>',
  favourites: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>',
  route: '<circle cx="7" cy="5.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="M9.5 5.5h6.2a2 2 0 0 1 1.4 3.4l-9.9 6.2a2 2 0 0 0 1.4 3.4H15"/>',
  wallet: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M3 8.5h18M3 12h4.5l1.5 2h6l1.5-2H21"/>',
  services: '<circle cx="6" cy="16.5" r="3.5"/><circle cx="18" cy="16.5" r="3.5"/><path d="M6 16.5 10 8h4l3 8.5M9 8h4.5l2.5 4"/>',
  know: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 11v5.5M12 7.5v.2"/>',
  // Le stesse icone del tipo che ha la carta in Viaggia (<ticket-card>).
  carnet: '<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5v2a2.5 2.5 0 0 0 0 5v2a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5v-2a2.5 2.5 0 0 0 0-5z"/><path d="M14 6v12" stroke-dasharray="1.5 2"/>',
  subscription: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3.5v3M16 3.5v3"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="M7 7l10 10M17 7 7 17"/>',
  support: '<path d="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-4.5L12 21l-2.5-3H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M9.8 8.5a2.3 2.3 0 1 1 3.2 2.1c-.7.3-1 .7-1 1.4M12 14.5v.2"/>'
};

class HomeOverview extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    this.render();
    // Un tempo d'attesa invecchia mentre lo si guarda, anche qui (U07).
    this.clock = setInterval(() => this.live.forEach((update) => update()), 1000);
    this.onFavourites = () => this.fillFavourites();
    addEventListener("favourites", this.onFavourites);
    this.onWallet = () => this.render();
    addEventListener("wallet", this.onWallet);
  }

  disconnectedCallback() {
    clearInterval(this.clock);
    clearTimeout(this.goneTimer);
    removeEventListener("favourites", this.onFavourites);
    removeEventListener("wallet", this.onWallet);
  }

  /* Un pezzo che cambia da solo: lo aggiorna subito, e poi ogni secondo. */
  keep(update) {
    this.live.push(update);
    update();
  }

  /* Ogni scheda espone `body`: è lì che va il contenuto. Serve perché la scheda
     pieghevole ha un involucro in più (vedi foldable) e i chiamanti non devono saperlo. */
  card(title, extra) {
    const card = document.createElement("section");
    card.className = "card" + (extra ? ` ${extra}` : "");
    const head = document.createElement("h2");
    head.textContent = title;
    const body = document.createElement("div");
    body.className = "fold";
    card.append(head, body);
    card.body = body;
    return card;
  }

  /* I riquadri della Home di ATM si aprono e si chiudono, chevron compreso: lo dice
     l'audit in app-as-is/2026-11-24-observation-atm-app-information-architecture.md.
     <details> lo fa da solo, con la tastiera e con il lettore di schermo già a posto.
     "Succede ora" resta un avviso e non si chiude: è l'unico che non si deve poter
     mettere via. */
  foldable(title, icon, open = true) {
    const card = document.createElement("details");
    card.className = "card";
    card.open = open;
    const head = document.createElement("summary");
    head.innerHTML = icon ? `<svg class="title__icon" viewBox="0 0 24 24" aria-hidden="true">${HOME_TITLE_ICONS[icon]}</svg>` : "";
    const name = document.createElement("span");
    name.className = "title__name";
    name.textContent = title;
    head.append(name);
    // Il contenuto di <details> finisce in un riquadro anonimo che non eredita né il
    // flex né il suo spazio: senza questo involucro le righe si toccano.
    const body = document.createElement("div");
    body.className = "fold";
    card.append(head, body);
    card.body = body;
    return card;
  }

  row(title, note, icon) {
    const row = document.createElement("div");
    row.className = "row" + (icon ? " row--icon" : "");
    if (icon) {
      const tile = document.createElement("span");
      tile.className = "tile";
      tile.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`;
      row.append(tile);
    }
    const text = document.createElement("div");
    const name = document.createElement("p");
    name.className = "row__name";
    name.textContent = title;
    const sub = document.createElement("p");
    sub.className = "row__note";
    sub.textContent = note;
    text.append(name, sub);
    row.append(text);
    return row;
  }

  link(label, href) {
    const link = document.createElement("a");
    link.className = "go";
    link.href = href;
    link.textContent = label;
    return link;
  }

  /* La riga di un avviso: su quali linee, cosa succede e perché. Le linee sono dette a
     parole, non solo con i numeri: "9" da solo non dice che è un tram. */
  alertRow(disruption) {
    const row = document.createElement("div");
    row.className = "row";
    // Le icone dicono il mezzo prima di leggere: il quadrato colorato è la metro, il tram ha il suo segno.
    const badges = document.createElement("p");
    badges.className = "badges";
    for (const line of disruption.lines) {
      const badge = document.createElement("line-badge");
      badge.setAttribute("line", line);
      badge.setAttribute("mode", LINE_NETWORK.get(line)?.mode || "");
      badge.setAttribute("small", "");
      badges.append(badge);
    }
    const mine = disruption.lines.filter((line) => myLines().includes(line));
    if (mine.length) badges.append(Object.assign(document.createElement("span"), { className: "now__mine", textContent: HOME_LABELS.nowMine(mine, disruption.lines) }));
    row.append(badges);
    const name = document.createElement("p");
    name.className = "now__what";
    name.textContent = HOME_LABELS.nowWhat(linesInWords(disruption.lines), disruption.whatHappens);
    const why = document.createElement("p");
    why.className = "row__note";
    why.textContent = disruption.cause || HOME_LABELS.nowCauseUnknown;
    row.append(name, why);
    // Quello che aiuta a decidere: quando è ancora regolare, ogni quanto passa, cosa prendere.
    if (disruption.more) row.append(Object.assign(document.createElement("p"), { className: "now__more-info", textContent: disruption.more }));
    return row;
  }

  /* Dove si è: la pagina lo dice, e la Home lo porta con sé aprendo una fermata. */
  setPosition(position) {
    this.position = position;
    this.render();
  }

  stopHref(id) {
    return `../index.html?${new URLSearchParams({ ...(this.position && { position: this.position.id }), stop: id })}`;
  }

  /* La fermata più vicina: quale, quanto dista, i prossimi due passaggi e il pulsante che ci porta.
     È la stessa che apre Cerca (nearestStop). Chiesta dall'owner il 01/12/2026. */
  nearView() {
    const stop = this.position && nearestStop(this.position, MOCK_STOPS);
    if (!stop) return null;
    const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? "" });
    const card = el("section", "card near");
    const list = el("ul", "near__list");
    this.keep(() => {
      const next = stop.lines
        .map((l) => ({ ...l, state: waitingTimeState(l) }))
        .filter((l) => l.state.name === "time-available")
        .sort((a, b) => a.state.minutes - b.state.minutes)
        .slice(0, 2);
      const key = next.map((l) => `${l.line}${l.destination}${l.state.minutes}`).join();
      if (key === list.dataset.key) return;
      list.dataset.key = key;
      list.replaceChildren(...(next.length ? next.map((l, i) => {
        // Il primo passaggio è il titolo della Home (style.md regola 17).
        const row = el("li", "near__row" + (i === 0 ? " near__row--first" : ""));
        const badge = document.createElement("line-badge");
        badge.setAttribute("line", l.line);
        badge.setAttribute("mode", l.mode);
        badge.setAttribute("small", "");
        const minutes = el("strong", "near__min");
        minutes.append(el("span", "near__number", l.state.minutes), ` ${HOME_LABELS.minutesUnit}`);
        row.append(badge, el("span", "near__to", HOME_LABELS.nearTowards(l.destination)), minutes);
        return row;
      }) : [el("li", "row__note", HOME_LABELS.nearNone)]));
    });
    /* La strada per la fermata è una freccia accanto al suo nome, non una fascia piena:
       sotto c'è la fascia rossa di "Succede ora", e due barre dello stesso calore una
       sull'altra si leggevano come la stessa cosa (Giulia, 16/12/2026). La freccia è la
       stessa che apre l'etichetta sulla mappa, e porta il suo nome a chi non la vede. */
    const go = el("a", "near__open");
    go.href = this.stopHref(stop.id);
    go.setAttribute("aria-label", `${HOME_LABELS.nearGo}: ${stop.name}`);
    go.title = HOME_LABELS.nearGo;
    go.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 7 5 5-5 5"/></svg>';
    /* La freccia sta in alto a destra, in riga con l'occhiello e non con il nome: così il
       nome ha tutta la larghezza della scheda e una fermata che si chiama più lungo di
       "Piazza Cinque Giornate" non va a sbattere contro il pulsante (Giulia, 16/12/2026). */
    const head = el("div", "near__head");
    head.append(el("h2", "near__title", HOME_LABELS.nearTitle), go);
    const metres = metresBetween(this.position.coords, stop.coords);
    card.append(
      head,
      el("p", "near__name", stop.name),
      el("p", "row__note", HOME_LABELS.nearWhere(metres, stop.code)),
      list
    );
    if (metres > HOME_FAR_METRES) {
      const plan = el("a", "near__go near__go--quiet", HOME_LABELS.nearPlan);
      plan.href = `route.html?${new URLSearchParams({ position: this.position.id, points: `here|${stop.name}`, via: "home" })}`;
      card.append(plan);
    }
    return card;
  }

  /* "Succede ora" è un avviso fisso, non una tendina: il segno, quanti sono, il primo per
     esteso e la strada per tutti gli altri, che stanno nella pagina Avvisi. Non si chiude. */
  nowView() {
    // Prima gli avvisi sulle proprie linee.
    const inForce = mineFirst(MOCK_DISRUPTIONS.filter((d) => d.inForce));
    const card = document.createElement("section");
    card.className = "card";
    const head = document.createElement("div");
    head.className = "now__head";
    const sign = document.createElement("span");
    sign.className = "now__sign";
    sign.setAttribute("aria-hidden", "true");
    sign.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 4.5 21 19.5H3z"/><path d="M12 10v4M12 16.6v.2"/></svg>';
    const title = document.createElement("h2");
    title.textContent = HOME_LABELS.nowTitle;
    head.append(sign, title);
    card.append(head);
    if (inForce.length === 0) {
      const none = document.createElement("p");
      none.className = "row__note";
      none.textContent = HOME_LABELS.nowNone;
      card.append(none);
      return card;
    }
    // Il rosso è solo della fascia, e solo se c'è qualcosa: sotto, il testo sta sul bianco.
    card.classList.add("card--now");
    const count = document.createElement("span");
    count.className = "now__count";
    count.setAttribute("aria-hidden", "true");
    count.textContent = inForce.length;
    const spoken = document.createElement("span");
    spoken.className = "spoken";
    spoken.textContent = HOME_LABELS.nowCount(inForce.length);
    head.append(count, spoken);

    // Se niente tocca le proprie linee basta una riga: gli avvisi si leggono nella pagina.
    if (inForce[0].lines.some((line) => myLines().includes(line))) card.append(this.alertRow(inForce[0]));
    else {
      const note = document.createElement("p");
      note.className = "row__note";
      note.textContent = HOME_LABELS.nowNotMine;
      card.append(note);
    }
    const all = document.createElement("a");
    all.className = "now__all";
    all.href = "notices.html";
    all.textContent = HOME_LABELS.nowAll;
    card.append(all);
    return card;
  }

  /* Il titolo di viaggio con la faccia che ha in Viaggia, in piccolo: lo stesso fondo scuro,
     il nome, le corse e il pulsante arancio. Porta al titolo in un passo (U11). */
  walletView() {
    if (typeof MOCK_PASSES === "undefined") return null;
    const pass = MOCK_PASSES[0];
    const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? "" });
    const card = el("section", "card card--ink ticket");
    const head = el("h2", "");
    head.innerHTML = `<svg class="title__icon" viewBox="0 0 24 24" aria-hidden="true">${HOME_TITLE_ICONS.wallet}</svg>`;
    head.append(HOME_LABELS.walletTitle);
    const kind = el("p", "ticket__kind", HOME_LABELS.walletKinds[pass.kind] || "");
    kind.insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 24 24" aria-hidden="true">${HOME_TITLE_ICONS[pass.kind] || ""}</svg>`);
    card.append(head, kind, el("p", "ticket__name", pass.type));
    let go = HOME_LABELS.walletGo;
    if (pass.kind === "carnet") {
      const rides = el("p", "ticket__rides");
      rides.append(el("span", "ticket__count", ridesLeft()), el("span", "ticket__of", HOME_LABELS.walletRides(ridesLeft(), pass.carnetSize)));
      card.append(rides);
      if (rideActive()) card.append(el("p", "ticket__state", rideWords()));
      else if (ridesLeft() > 0) go = HOME_LABELS.walletActivate;
    } else {
      card.append(el("p", "ticket__state", HOME_LABELS.walletPass));
    }
    const link = el("a", "ticket__go", go);
    link.href = "pass.html?show=1";
    card.append(link);
    return card;
  }

  /* La pubblicità di ATM: a chi ha un carnet propone l'abbonamento. Si chiude, e per questa
     visita resta chiusa. Porta a un servizio fuori dall'app, che il prototipo non apre. */
  promoView() {
    if (MOCK_PASSES[0].kind !== "carnet" || sessionStorage.getItem("atm-prototype-promo")) return null;
    const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? "" });
    const card = el("aside", "card promo");
    const go = el("span", "promo__go", HOME_LABELS.promoGo);
    go.setAttribute("role", "link");
    go.setAttribute("aria-disabled", "true");
    go.setAttribute("aria-label", `${HOME_LABELS.promoGo}, ${HOME_LABELS.external}`);
    go.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 24 24" aria-hidden="true">${HOME_TITLE_ICONS.out}</svg>`);
    const close = el("button", "promo__close");
    close.type = "button";
    close.setAttribute("aria-label", HOME_LABELS.promoClose);
    close.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${HOME_TITLE_ICONS.close}</svg>`;
    close.addEventListener("click", () => {
      sessionStorage.setItem("atm-prototype-promo", "closed");
      card.remove();
      this.shadowRoot.querySelector(".ticket__go")?.focus();
    });
    card.append(el("p", "promo__from", HOME_LABELS.promoFrom), el("p", "promo__title", HOME_LABELS.promoTitle), el("p", "row__note", HOME_LABELS.promoText), go, close);
    return card;
  }

  /* L'aiuto è una riga sola che apre la sua pagina: chi non ne ha bisogno non lo legge. */
  supportView() {
    const link = document.createElement("a");
    link.className = "card help";
    link.href = "help.html";
    link.append(this.row(HOME_LABELS.supportTitle, HOME_LABELS.supportNote, HOME_TITLE_ICONS.support));
    link.insertAdjacentHTML("beforeend", `<svg class="help__next" viewBox="0 0 24 24" aria-hidden="true">${HOME_TITLE_ICONS.next}</svg>`);
    return link;
  }

  /* Gli altri servizi di ATM, uno accanto all'altro: si scorrono di lato. */
  relatedView() {
    const card = this.card(HOME_LABELS.relatedTitle, "related");
    const track = document.createElement("ul");
    track.className = "related__track";
    track.tabIndex = 0;
    track.setAttribute("aria-label", HOME_LABELS.relatedTitle);
    for (const service of MOCK_RELATED_SERVICES) {
      const item = document.createElement("li");
      item.className = "related__item";
      item.append(this.row(service.name, service.state, HOME_ICONS[service.id]));
      track.append(item);
    }
    card.body.append(track);
    return card;
  }

  /* I preferiti, uno per riga: la stella accesa li toglie, il resto della riga li apre. Di una
     fermata si legge già il prossimo passaggio, dove c'è un tempo affidabile (U05). */
  favouritesView() {
    const card = this.foldable(HOME_LABELS.favouritesTitle, "favourites");
    this.favouritesBody = card.body;
    this.fillFavourites();
    return card;
  }

  fillFavourites() {
    this.live = this.live.filter((update) => !update.saved);
    const kept = favourites();
    // Quello che un momento fa c'era e ora no: per qualche secondo si può rimettere.
    const gone = (this.shown || []).findIndex((f) => !kept.some((k) => k.kind === f.kind && k.id === f.id));
    if (gone >= 0) this.gone = { favourite: this.shown[gone], index: gone };
    else if (this.gone && kept.some((k) => k.kind === this.gone.favourite.kind && k.id === this.gone.favourite.id)) this.gone = null;
    this.shown = kept;

    const entries = kept.map((f) => [f, this.favouriteRow(f)]);
    if (this.gone) entries.push([this.gone.favourite, this.goneRow()]);
    // Senza una fermata salvata, in cima c'è quella che si usa di più.
    const used = mostUsedStop(MOCK_PROFILE, MOCK_STOPS);
    // Se è anche la più vicina sta già in cima alla Home: due volte non serve.
    const nearest = this.position && nearestStop(this.position, MOCK_STOPS);
    if (used && used.stop !== nearest && !entries.some(([f]) => f.kind === "stop")) {
      const favourite = { kind: "stop", id: used.stop.id };
      entries.push([favourite, this.favouriteRow(favourite, true)]);
    }
    const order = ["stop", "line", "route"];
    entries.sort(([a], [b]) => order.indexOf(a.kind) - order.indexOf(b.kind));

    if (entries.length === 0) {
      const none = document.createElement("p");
      none.className = "row__note";
      none.textContent = HOME_LABELS.favouritesNone;
      this.favouritesBody.replaceChildren(none);
      return;
    }
    const list = document.createElement("div");
    list.className = "boxed";
    list.append(...entries.map(([, row]) => row));
    const focused = this.favouritesBody.contains(this.shadowRoot.activeElement);
    const starred = this.shadowRoot.activeElement?.getAttribute("id-of");
    this.favouritesBody.replaceChildren(list);
    if (!focused) return;
    // Il fuoco va sull'annulla appena comparso, o torna sulla stella appena toccata.
    const star = [...list.querySelectorAll("favourite-star")].find((s) => s.getAttribute("id-of") === starred) || list.querySelector("favourite-star");
    (gone >= 0 ? list.querySelector(".undo") : star?.shadowRoot.querySelector("button"))?.focus({ preventScroll: true });
  }

  /* Al posto della riga tolta, per sei secondi, la possibilità di rimetterla. */
  goneRow() {
    const { favourite, index } = this.gone;
    const row = document.createElement("div");
    row.className = "row gone";
    const text = document.createElement("span");
    text.className = "row__note";
    text.setAttribute("role", "status");
    text.textContent = HOME_LABELS.favouriteGone(this.favouriteName(favourite));
    const undo = document.createElement("button");
    undo.type = "button";
    undo.className = "undo";
    undo.textContent = HOME_LABELS.undo;
    undo.addEventListener("click", () => restoreFavourite(favourite, index));
    row.append(text, undo);
    clearTimeout(this.goneTimer);
    this.goneTimer = setTimeout(() => {
      this.gone = null;
      this.fillFavourites();
    }, 6000);
    return row;
  }

  favouriteName({ kind, id }) {
    if (kind === "stop") return MOCK_STOPS.find((s) => s.id === id).name;
    if (kind === "line") return `Linea ${id}`;
    return HOME_LABELS.favouriteRoute(id.split("|").map((p) => (p === "here" ? HOME_LABELS.here : p)));
  }

  favouriteRow({ kind, id }, suggested) {
    const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? "" });
    const row = el("div", "row saved");
    const open = el("a", "saved__open");
    const text = el("span", "saved__text");
    const icon = (path) => { const tile = el("span", "tile"); tile.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`; return tile; };
    let name;
    if (kind === "stop") {
      const stop = MOCK_STOPS.find((s) => s.id === id);
      name = stop.name;
      open.href = this.stopHref(id);
      const note = el("span", "row__note");
      const refresh = () => {
        const usual = usualLineAt(MOCK_PROFILE, id);
        // Prima la linea che si prende di solito, se ha un tempo affidabile (U05).
        const next = stop.lines
          .map((l) => ({ line: l.line, state: waitingTimeState(l) }))
          .filter((n) => n.state.name === "time-available")
          .sort((a, b) => (b.line === usual) - (a.line === usual) || a.state.minutes - b.state.minutes)[0];
        note.textContent = next ? HOME_LABELS.favouriteNext(next.line, next.state.minutes) : HOME_LABELS.favouriteNoTime;
      };
      refresh.saved = true;
      this.keep(refresh);
      text.append(...(suggested ? [el("span", "row__why", HOME_LABELS.favouriteUsed)] : []), el("span", "row__name", name), note);
      open.append(icon(HOME_TITLE_ICONS.stop), text);
    } else if (kind === "line") {
      const entry = LINE_NETWORK.get(id);
      name = `la linea ${id}`;
      open.href = `line.html?line=${id}&via=home`;
      const badge = document.createElement("line-badge");
      badge.setAttribute("line", id);
      badge.setAttribute("mode", entry.mode);
      badge.setAttribute("small", "");
      const tile = el("span", "saved__badge");
      tile.append(badge);
      const trouble = lineTrouble(id)[0];
      text.append(el("span", "row__name", HOME_LABELS.favouriteLine(entry.terminals)), el("span", "row__note" + (trouble ? " row__note--trouble" : ""), trouble ? trouble.whatHappens : HOME_LABELS.regular));
      open.append(tile, text);
    } else {
      const names = id.split("|").map((p) => (p === "here" ? HOME_LABELS.here : p));
      name = `il percorso ${HOME_LABELS.favouriteRoute(names)}`;
      open.href = `route.html?${new URLSearchParams({ points: id, via: "home" })}`;
      text.append(el("span", "row__name", HOME_LABELS.favouriteRoute(names)));
      open.append(icon(HOME_TITLE_ICONS.route), text);
    }
    row.append(open, favouriteStar(kind, id, name));
    return row;
  }

  /* "Cose da sapere": nell'app ATM è il riquadro scuro della Home (il titolo di viaggio lo è perché ha la faccia di Viaggia), ed è da lì che viene il
     blu di questo prototipo (instructions/style.md). Come "Succede ora", mostra la prima e
     tiene le altre piegate. Scioperi, eventi e più corse, come nell'app: le promozioni no. */
  knowView() {
    if (typeof MOCK_KNOW_MESSAGES === "undefined" || MOCK_KNOW_MESSAGES.length === 0) return null;
    const [first, ...others] = MOCK_KNOW_MESSAGES;
    const card = document.createElement("details");
    card.className = "card card--ink";
    const summary = document.createElement("summary");
    summary.className = "now__summary";
    const head = document.createElement("h2");
    head.innerHTML = `<svg class="title__icon" viewBox="0 0 24 24" aria-hidden="true">${HOME_TITLE_ICONS.know}</svg>`;
    head.append(HOME_LABELS.knowTitle);
    summary.append(head, this.knowRow(first));
    if (others.length) {
      const more = document.createElement("p");
      more.className = "now__more";
      more.textContent = HOME_LABELS.knowMore(others.length);
      summary.append(more);
    }
    const rest = document.createElement("div");
    rest.className = "fold";
    rest.append(...others.map((message) => this.knowRow(message)));
    card.append(summary, rest);
    return card;
  }

  knowRow(message) {
    const row = document.createElement("div");
    row.className = "row know";
    const title = document.createElement("p");
    title.className = "row__name";
    title.textContent = message.title;
    const text = document.createElement("p");
    text.className = "row__note";
    text.textContent = message.text;
    row.append(title, text);
    if (message.lines.length) {
      const badges = document.createElement("p");
      badges.className = "badges";
      for (const line of message.lines) {
        const badge = document.createElement("line-badge");
        badge.setAttribute("line", line);
        badge.setAttribute("mode", LINE_NETWORK.get(line).mode);
        badge.setAttribute("small", "");
        badges.append(badge);
      }
      row.append(badges);
    }
    return row;
  }

  render() {
    this.live = [];
    this.shadowRoot.replaceChildren(
      ...[
      this.styleTag(),
      this.nearView(),
      this.nowView(),
      this.favouritesView(),
      this.walletView(),
      this.promoView(),
      this.knowView(),
      this.supportView(),
      this.relatedView()
      ].filter(Boolean)
    );
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: flex; flex-direction: column; gap: var(--space-xl); position: relative; z-index: 0; }
      p { margin: 0; }

      /* Il riquadro con l'icona delle righe elencate, dall'audit dell'app ATM. */
      .row.row--icon { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: var(--space-md); align-items: start; }
      .tile {
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        border-radius: var(--radius-md);
        background: var(--tint);
      }
      .tile svg {
        width: 22px; height: 22px; fill: none; stroke: var(--accent);
        stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round;
      }

      /* Il riquadro scuro della Home, quello dell'app vera: i nomi dei token sono
         gli stessi, i valori quelli della sotto-palette (css/style.css). */
      .card--ink {
        --card: var(--ink-card);
        --line: var(--ink-line);
        --text: var(--ink-text);
        --muted: var(--ink-muted);
        background: var(--ink);
        border-color: var(--ink);
        color: var(--ink-text);
      }
      .card--ink h2 { display: flex; align-items: center; gap: var(--space-md); color: var(--ink-text); }
      .card--ink .title__icon { stroke: var(--ink-text); }
      .know .row__name { font-size: 16px; letter-spacing: 0; line-height: 1.3; }
      .know .row__note { font-weight: 400; letter-spacing: 0; }
      .card--ink .now__more { color: var(--ink-text); }
      .card--ink summary::after { position: absolute; top: 9px; right: 4px; border-color: var(--ink-text); }
      .card--ink[open] .fold > .row:first-child { border-top: 1px solid var(--line); padding-top: var(--space-md); }

      .saved__open:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      .boxed .saved { display: flex; align-items: center; padding: var(--space-xs) 0 var(--space-xs) var(--space-md); }
      .saved__open { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-md); min-height: 52px; color: inherit; text-decoration: none; }
      .saved__badge { flex: none; width: 40px; display: grid; place-items: center; }
      .saved .tile { flex: none; }
      .saved__text { display: grid; gap: 1px; min-width: 0; }
      .saved .row__name { line-height: 1.25; }
      .row__why { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: .06em; }
      .boxed .gone { display: flex; align-items: center; gap: var(--space-md); min-height: 60px; background: var(--tint); }
      .gone .row__note { flex: 1; }
      .undo { flex: none; min-height: 44px; padding: 0 var(--space-md); border: 0; background: none; color: var(--accent); font: inherit; font-weight: 700; cursor: pointer; }
      .undo:focus-visible { outline: var(--focus-ring); outline-offset: -2px; border-radius: var(--radius-sm); }
      .row__note--trouble { color: var(--warn); }
      [hidden] { display: none !important; }

      /* Il titolo in piccolo: la stessa superficie scura della carta in Viaggia. */
      .ticket { gap: var(--space-sm); }
      .ticket__kind {
        align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px 4px 8px;
        border: 1px solid var(--ink-line); border-radius: 999px;
        font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase;
      }
      .ticket__kind svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
      .ticket__name { font-size: 18px; font-weight: var(--weight-title); }
      .ticket__rides { display: flex; align-items: baseline; gap: var(--space-sm); }
      .ticket__count { font-family: var(--font-display); font-weight: var(--weight-display); letter-spacing: var(--tracking-display); font-size: var(--text-size-title); line-height: 1; }
      .ticket__of { color: var(--ink-muted); font-size: var(--text-size-body); }
      .ticket__state { color: var(--ink-text); font-weight: 700; font-size: var(--text-size-body); }
      .ticket__go {
        display: grid; place-items: center; min-height: 48px; margin-top: var(--space-xs);
        border-radius: var(--radius-md); background: var(--accent); color: var(--ink-text);
        font-weight: 700; text-decoration: none;
      }
      .ticket__go:focus-visible { outline: 2px solid var(--ink-text); outline-offset: 2px; }

      /* La pubblicità si dichiara: "Da ATM" sopra, e un fondo che non è quello delle schede. */
      .promo { position: relative; gap: var(--space-xs); background: var(--tint); border-color: var(--tint); padding-right: 56px; }
      .promo__from { color: var(--muted); font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; }
      .promo__title { font-size: 18px; font-weight: var(--weight-title); }
      .promo__go { display: inline-flex; align-items: center; gap: var(--space-xs); min-height: 44px; color: var(--accent); font-weight: 700; cursor: default; }
      .promo__go svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .promo__close { position: absolute; top: 4px; right: 4px; width: 44px; height: 44px; display: grid; place-items: center; border: 0; background: none; color: var(--text); cursor: pointer; border-radius: var(--radius-sm); }
      .promo__close svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
      .promo__close:focus-visible { outline: var(--focus-ring); outline-offset: -2px; }

      .card.help { flex-direction: row; align-items: center; gap: var(--space-md); color: inherit; text-decoration: none; }
      .help .row { flex: 1; min-width: 0; padding: 0; border: 0; }
      .help__next { flex: none; width: 20px; height: 20px; fill: none; stroke: var(--muted); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .help:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }

      .related__track {
        display: flex; gap: var(--space-md); margin: 0 calc(-1 * var(--space-lg)); padding: 2px var(--space-lg) var(--space-sm);
        list-style: none; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding: 0 var(--space-lg);
      }
      .related__track:focus-visible { outline: var(--focus-ring); outline-offset: -2px; }
      .related__item { flex: 0 0 72%; scroll-snap-align: start; padding: var(--space-md); border: 1px solid var(--line); border-radius: var(--radius-md); }
      .related__item .row { padding: 0; border: 0; }

      /* Le righe di "Serve aiuto?": un riquadro solo, divise da una linea. */
      .boxed { border: 1px solid var(--line); border-radius: var(--radius-md); }
      .boxed .row { padding: var(--space-md); }
      .title__icon { flex: none; width: 24px; height: 24px; fill: none; stroke: var(--text); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
      .title__name { flex: 1; }

      .badges { display: flex; gap: var(--space-xs); margin-top: var(--space-xs); }
      .next { display: flex; align-items: baseline; gap: var(--space-xs); flex-wrap: wrap; }
      .next__value {
        font-family: var(--font-display);
        font-weight: var(--weight-display);
        letter-spacing: var(--tracking-display);
        font-size: var(--text-size-title);
        line-height: 1;
      }
      .next__unit { color: var(--muted); font-size: var(--text-size-small); }
      .next__line { color: var(--muted); font-size: var(--text-size-body); margin-left: var(--space-sm); }

      .card {
        background: var(--card);
        border: 1px solid transparent;
        box-shadow: var(--shadow-card);
        border-radius: var(--radius-lg);
        padding: var(--space-xl) var(--space-lg);
        display: flex;
        flex-direction: column;
        gap: var(--space-md);
      }
      /* Quello che sta succedendo ora si vede prima di tutto il resto: è l'unico riquadro
         che si annuncia da solo, come l'avviso rosso della Home di ATM. */
      .near { gap: var(--space-sm); }
      .near__title { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: .06em; }
      .near__list { list-style: none; margin: var(--space-xs) 0; padding: 0; display: grid; gap: var(--space-sm); }
      .near__row { display: flex; align-items: center; gap: var(--space-md); }
      .near__to { flex: 1; min-width: 0; font-size: var(--text-size-body); }
      .near__name { font-size: 18px; font-weight: var(--weight-title); line-height: 1.2; }
      .near__min { flex: none; font-size: var(--text-size-section); font-weight: 600; }
      .near__number { font-weight: 800; }
      .near__row--first .near__number {
        font-family: var(--font-display); font-weight: var(--weight-display); letter-spacing: var(--tracking-display);
        font-size: var(--text-size-lead); line-height: .9;
      }
      .near__row--first .near__to { font-weight: 600; }
      .near__head { display: flex; align-items: center; gap: var(--space-md); }
      .near__head .near__title { flex: 1; min-width: 0; }
      /* Un bersaglio pieno da 44px: piccolo abbastanza da non pesare come la fascia rossa
         che sta sotto, grande abbastanza da prendersi un dito. */
      .near__open {
        flex: none; display: grid; place-items: center; width: 44px; height: 44px;
        border-radius: var(--radius-sm); background: var(--accent); color: var(--card); text-decoration: none;
      }
      .near__open svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
      .near__open:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      .near__go { display: grid; place-items: center; min-height: 48px; border-radius: var(--radius-sm); background: var(--accent); color: var(--card); font-weight: 700; text-decoration: none; }
      .near__go--quiet { background: var(--card); color: var(--accent); border: 1px solid var(--accent); }
      .near__go:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      /* Succede ora: la fascia rossa dice che c'è un problema, il corpo bianco si legge.
         Una sola riga in grassetto, quella che dice cosa succede. */
      .card--now { position: relative; overflow: hidden; padding-top: 0; border: 1px solid var(--warn); }
      .card--now .now__head { margin: 0 calc(-1 * var(--space-lg)); padding: var(--space-md) var(--space-lg); background: var(--warn); color: var(--card); }
      .card--now .now__sign svg { stroke: var(--card); }
      .card--now .now__count { background: var(--card); color: var(--warn); }
      .card--now .row { gap: var(--space-xs); }
      .card--now .badges { align-items: center; margin: 0 0 var(--space-xs); }
      .now__what { font-size: 17px; font-weight: 700; line-height: 1.3; }
      .card--now .row__note { font-size: var(--text-size-body); }
      .now__more-info { font-size: var(--text-size-body); }
      .now__mine { margin-left: var(--space-xs); color: var(--muted); font-size: var(--text-size-small); }
      /* L'avviso si comporta come una notifica: il segno, il titolo e quanti sono, poi il
         primo per esteso. Il resto sta piegato sotto. */
      .now__summary { display: grid; gap: var(--space-md); position: relative; padding-right: var(--space-xl); }
      .now__summary > .row { font-weight: 400; letter-spacing: normal; }
      .now__head { display: flex; align-items: center; gap: var(--space-sm); }
      .now__sign svg {
        width: 20px; height: 20px; display: block; fill: none; stroke: var(--warn);
        stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round;
      }
      .now__count {
        min-width: 22px;
        height: 22px;
        padding: 0 6px;
        border-radius: var(--radius-md);
        background: var(--warn);
        color: var(--card);
        font-size: 12px;
        font-weight: 700;
        display: grid;
        place-items: center;
      }
      /* Il primo avviso sta nel riassunto e gli altri sotto: il filetto fra loro non
         nasce da solo, perché non sono fratelli. */
      /* Secondario: dice che c'è altro, non è un altro allarme. */
      .now__more { color: var(--text); font-size: var(--text-size-small); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
      .now__all { display: flex; align-items: center; min-height: 44px; color: var(--accent); font-weight: 700; text-decoration: none; }
      .now__all:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      details[open] .now__more { display: none; }
      /* Detto a chi ascolta e non vede: il numero nel pallino da solo non si capisce. */
      .spoken {
        position: absolute;
        width: 1px; height: 1px;
        margin: -1px; padding: 0; border: 0;
        overflow: hidden; clip-path: inset(50%); white-space: nowrap;
      }

      .card:not(.card--ink) > summary:not(.now__summary) { min-height: 44px; margin: -9px 0; }
      h2, summary { margin: 0; font-size: 18px; font-weight: var(--weight-title); letter-spacing: var(--tracking-title); }
      summary {
        cursor: pointer;
        list-style: none;
        display: flex;
        align-items: center;
        gap: var(--space-md);
      }
      summary::-webkit-details-marker { display: none; }
      summary::after {
        content: "";
        width: 9px;
        height: 9px;
        border-right: 2px solid var(--accent);
        border-bottom: 2px solid var(--accent);
        transform: translateY(-3px) rotate(45deg);
      }
      details[open] summary::after { transform: translateY(2px) rotate(-135deg); }
      /* Chiuso, il riquadro è solo il suo titolo: niente spazio vuoto sotto. */
      details:not([open]) { gap: 0; }

      .fold { display: flex; flex-direction: column; gap: var(--space-md); }
      .row { display: grid; gap: 2px; }
      .row.row--icon { gap: var(--space-md); }
      .row + .row { border-top: 1px solid var(--line); padding-top: var(--space-md); }
      .row__name { font-weight: 600; }
      .row__note { color: var(--muted); font-size: var(--text-size-small); line-height: 1.35; }

      .stop__name { font-size: 18px; font-weight: var(--weight-title); line-height: 1.2; }

      .go {
        display: block;
        color: var(--accent);
        font-weight: 700;
        font-size: var(--text-size-body);
        text-underline-offset: 3px;
        align-self: flex-end;
        padding: 12px 0;
        margin: -12px 0;
      }
      .go::after { content: " →"; }
    `;
    return style;
  }
}

// Verifica: una cosa da sapere su una linea che non c'è non si potrebbe disegnare.
(function checkKnow() {
  for (const { id, lines } of MOCK_KNOW_MESSAGES) {
    for (const line of lines) if (!LINE_NETWORK.has(line)) console.error(`data/know-messages.js: "${id}" riguarda la ${line}, che non c'è`);
  }
})();

// Verifica: la Home non deve promettere una fermata diversa da quella che il primo sguardo
// apre, e ogni uso contato deve essere di una fermata che esiste.
(function checkHome() {
  if (typeof MOCK_PROFILE === "undefined" || typeof MOCK_STOPS === "undefined") return;
  const used = mostUsedStop(MOCK_PROFILE, MOCK_STOPS);
  if (used && !MOCK_STOPS.includes(used.stop)) {
    console.error("home-overview: la fermata più usata non è una fermata nota");
  }
  if (used && used.times < 1) {
    console.error("home-overview: la fermata più usata non ha usi recenti");
  }
})();

customElements.define("home-overview", HomeOverview);
