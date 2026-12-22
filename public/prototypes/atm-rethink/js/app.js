/* Puts the screens together from the mock data in data/ and the components in
   js/components/. What each piece shows is its own spec's business: this file only decides
   which piece is on screen, and passes it what it needs.
   Only interface labels live here; every value comes from a data file. */

const LABELS = {
  ticketStates: {
    available: "Disponibile",
    "signed-out": "Non hai fatto accesso",
    "no-connection": "Senza rete",
    none: "Nessun biglietto"
  },
  rides: (n) => (n === 0 ? "Nessuna" : `${n}, nessuna attivata`)
};

/* Modalità test (test/plan.md). Durante uno user test chi conduce non deve toccare niente
   mentre la persona usa l'app: ogni task si apre con un link, e il riquadro "Comandi del
   prototipo" sparisce dallo schermo con ?rig=off. Vale per tutta la visita, anche nelle
   pagine dopo, perché i link in avanti si costruiscono con i loro parametri e non con
   l'indirizzo intero; ?rig=on lo rimette. Deciso da Giulia il 16/12/2026. */
const SETUP = new URLSearchParams(location.search);
if (SETUP.get("rig")) sessionStorage.setItem("atm-rig", SETUP.get("rig"));
if (sessionStorage.getItem("atm-rig") === "off") document.body.dataset.rig = "off";
/* ?forget=1: il prototipo dimentica chi è venuto prima. Quello che resta nel telefono fra una
   persona e l'altra falserebbe la sessione dopo: la risposta alla domanda dell'app (vale
   mezz'ora), il carnet con la corsa attivata e quelle consumate, i preferiti, gli avvisi già
   chiusi. Si svuota tutto e si riapre la stessa pagina senza il parametro, così ogni pezzo
   rilegge da zero: un caricamento in più che non si vede. */
if (SETUP.has("forget")) {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of Object.keys(store)) if (key.startsWith("atm-prototype-")) store.removeItem(key);
  }
  SETUP.delete("forget");
  location.replace(`${location.pathname}${SETUP.toString() ? `?${SETUP}` : ""}${location.hash}`);
}

if (document.body.dataset.view === "arrivals") {
  const positionPicker = document.getElementById("position-picker");
  const map = document.querySelector("stop-map");
  const carousel = document.querySelector("stop-carousel");
  const search = document.querySelector("stop-chooser");
  const arrivals = document.querySelector("stop-arrivals");
  const ask = document.querySelector("service-ask");
  const timeline = document.querySelector("arrival-line");
  const lineChips = document.querySelector("line-chips");
  /* Due elenchi di avvisi, non uno: quello della linea davanti sta attaccato al suo nome
     (`for-line`), gli altri restano nel loro elenco più sotto (`other-lines`). Vanno riempiti
     tutti e due con la stessa fermata e la stessa linea: è ognuno di loro a tenersi la parte
     che gli tocca. */
  const noticeLists = [...document.querySelectorAll("disruption-notices:not([compact])")];
  const notices = document.querySelector("disruption-notices[other-lines]") || noticeLists[0];
  const flag = document.querySelector("disruption-notices[compact]");
  const ticket = document.querySelector("brought-forward-ticket");
  const chrome = document.querySelector("app-chrome");

  // What the person chose themselves, kept apart from what the first view decided.
  let chosenStopId = null;
  // La fermata su cui la mappa è ferma: cambia solo con una scelta confermata (un tocco), mai
  // da sola dietro allo scroll della fila di schede (owner, 18/12/2026).
  let mapStopId = null;
  // Quale linea occupa il posto grande. Null = quella che decide il primo sguardo.
  let chosenLine = null;
  // E in che verso, se la linea passa in tutti e due. Null = il primo che la fermata dichiara.
  let chosenWay = null;
  let putAway = false;
  /* Chi arriva chiedendo una fermata precisa vede quella sola: le schede delle altre
     fermate non servono a chi è già lì (owner, 18/12/2026). */
  let asked = false;
  /* Il foglio della fermata ha tre altezze, come i bottom sheet delle reference: "peek"
     è la sola scheda della fermata, "half" lascia vedere la mappa, "full" la copre quasi
     tutta. Il trascinamento le attraversa; le misure stanno in css/style.css.
     Aprendo Cerca il foglio è chiuso sulla fermata più vicina; si apre solo chi arriva
     chiedendo una fermata precisa, più sotto. */
  let sheetAt = "peek";

  // Tornando da Calcola percorso si è ancora dove si era, sulla stessa fermata.
  const came = new URLSearchParams(location.search);
  if (MOCK_STOPS.some((s) => s.id === came.get("stop"))) {
    chosenStopId = mapStopId = came.get("stop");
    // Chi ha chiesto una fermata vuole quella: il titolo non le passa davanti. E se arriva da
    // una linea, quella linea davanti.
    chosenLine = came.get("line");
    chosenWay = came.get("dest");
    putAway = true;
    asked = true;
    sheetAt = "half";
    // Da una linea si torna a quella linea.
    if (came.get("from") === "line") {
      came.delete("from");
      chrome.setAttribute("back", `html/line.html?${came}`);
    }
  }

  /* Il foglio si può chiedere già aperto dall'indirizzo: sheet=peek|half|full. Serve a
     mostrare la fermata dentro un riquadro, nella presentazione, partendo da quello di cui
     si sta parlando invece che dal foglio a metà. */
  if (["peek", "half", "full"].includes(came.get("sheet"))) sheetAt = came.get("sheet");

  positionPicker.replaceChildren(...MOCK_POSITIONS.map((p) => new Option(p.label, p.id, false, p.id === came.get("position"))));

  function render() {
    const position = MOCK_POSITIONS.find((p) => p.id === positionPicker.value);
    const view = firstView(position, MOCK_STOPS, MOCK_STATIONS, MOCK_PROFILE);

    // Precedence: near a used stop and a station at once, the ticket is the first view and
    // the arrivals stay one step away.
    const ticketFirst = Boolean(view.station) && !putAway;
    ticket.hidden = !ticketFirst;
    // Il titolo che viene avanti non è un riquadro sopra gli arrivi: l'app è sul
    // portafoglio, e la barra delle schede lo dice.
    chrome.setAttribute("tab", ticketFirst ? "viaggia" : "cerca");
    // Senza la mappa in scena non c'è nessun terreno da lasciare libero: il titolo portato
    // avanti si riprende tutta l'altezza.
    if (ticketFirst) chrome.removeAttribute("ground");
    else chrome.setAttribute("ground", "fixed");
    if (ticketFirst) ticket.bringForward(view.station.name);
    for (const el of document.querySelectorAll("[data-arrivals-screen]")) el.hidden = ticketFirst;

    // Decided even while the ticket is in front: the arrivals are one step away, and the
    // step has to lead to the right stop.
    const stop = (chosenStopId && MOCK_STOPS.find((s) => s.id === chosenStopId)) || view.stop;
    const usual = stop ? usualLineAt(MOCK_PROFILE, stop.id) : null;
    // La linea in cima: quella che hai toccato, se no quella che prendi di solito, se no
    // la prima della fermata. L'elenco sotto le mostra comunque tutte (U01).
    const lead = (chosenLine && stop && stop.lines.some((l) => l.line === chosenLine) ? chosenLine : null) || usual;
    // Il verso scelto davanti all'altro, per tutto quello che legge la fermata in ordine.
    const seen = stop && { ...stop, lines: [...stop.lines].sort((a, b) => (b.destination === chosenWay) - (a.destination === chosenWay)) };
    const arrival = stop ? seen.lines.find((l) => l.line === (lead || stop.lines[0].line)) || stop.lines[0] : null;
    // La mappa resta sulla fermata confermata, non su quella che la fila sta solo scorrendo
    // davanti agli occhi (owner, 18/12/2026, `stop-confirmed` di <stop-carousel>).
    const arrivalOf = (s) => {
      const l = (chosenLine && s.lines.some((x) => x.line === chosenLine) ? chosenLine : null) || usualLineAt(MOCK_PROFILE, s.id);
      return [...s.lines].sort((a, b) => (b.destination === chosenWay) - (a.destination === chosenWay)).find((x) => x.line === l) || s.lines[0];
    };
    // Non "|| stop": prima di ogni conferma la mappa segue il primo sguardo, non lo scroll
    // non confermato, che avrebbe già spostato `stop`.
    const mapStop = (mapStopId && MOCK_STOPS.find((s) => s.id === mapStopId)) || view.stop;
    map.show(MOCK_STOPS, position, mapStop ? mapStop.id : null, mapStop ? (mapStop === stop ? arrival : arrivalOf(mapStop)) : null);
    if (ticketFirst) { chrome.dataset.here = new URLSearchParams({ position: position.id }); return; }

    carousel.planTo = (id) => `html/route.html?${new URLSearchParams({ position: position.id, stop: id, from: "stop" })}`;
    carousel.show(asked && stop ? [stop] : MOCK_STOPS, position, stop ? stop.id : null);
    search.show(MOCK_STOPS, position);
    document.body.dataset.sheet = sheetAt;
    const here = new URLSearchParams({ position: position.id, ...(stop && { stop: stop.id }) });
    chrome.dataset.here = here;
    document.getElementById("plan-link").href = `html/route.html?${here}`;

    arrivals.show(seen, arrival && arrival.line, usual, (a) => `html/arrival.html?${here}&${new URLSearchParams({ line: a.line, dest: a.destination })}`);
    search.routeTo = (points) => `html/route.html?${here}&${new URLSearchParams({ points })}`;
    // Una linea che passa dalla fermata in cui sei, nel verso cercato, apre i suoi orari qui:
    // chi scrive "centrale" vuole sapere quanto aspetta, non vedere tutta la linea (test del
    // 14/12/2026, finding 2). Altrimenti, la pagina della linea.
    search.linkTo = (line, toward) => stop && stop.lines.some((l) => l.line === line && (!toward || l.destination === toward))
      ? `index.html?${here}&${new URLSearchParams({ line, ...(toward && { dest: toward }) })}`
      : `html/line.html?${here}&${new URLSearchParams({ line, via: "search", ...(toward && { dest: toward }) })}`;
    /* La domanda a chi è alla fermata sta dove l'app ammette di non sapere quando passa
       (U04, U05): lì chi è lì ne sa più del servizio, e un tempo che c'è non si fa confermare.
       Lo stato è quello del momento in cui la schermata si disegna. */
    const askNeeded = Boolean(arrival) && waitingTimeState(arrival).name !== "time-available";
    ask.hidden = !askNeeded;
    if (askNeeded) ask.show(arrival, stop);
    timeline.show(seen, arrival && arrival.line);
    lineChips.show(stop, arrival);
    for (const list of noticeLists) list.show(stop, arrival && arrival.line);
    flag.show(stop, arrival && arrival.line);
  }

  // A change of position stands for a new opening: the first view is decided again, and
  // nothing is kept from the previous one.
  /* Il foglio si trascina e segue il dito, come i bottom sheet delle reference
     (moodboard/12, moodboard/15): mentre trascini la mappa cambia altezza in tempo reale,
     e al rilascio il foglio si ferma sull'altezza più vicina a dove l'hai lasciato.
     Sotto gli 8 pixel non è un trascinamento ma un tocco, e un tocco fa il giro delle tre
     altezze — che è anche l'unico modo di arrivarci da tastiera. */
  const DRAG_MIN = 8;
  const SHEET_ORDER = ["peek", "half", "full"];
  const screen = document.querySelector(".screen");

  const peekHeight = () => parseFloat(getComputedStyle(screen).getPropertyValue("--sheet-peek"));
  const stripOf = (state) => {
    const stage = chrome.stageHeight;
    if (state === "peek") return Math.max(0, stage - peekHeight());
    if (state === "full") return 72;
    return 240;
  };
  const nearestState = (strip) =>
    SHEET_ORDER.reduce((best, state) =>
      Math.abs(stripOf(state) - strip) < Math.abs(stripOf(best) - strip) ? state : best
    );

  // La mappa non cambia misura: le si dice quanta ne copre il foglio, e quanta la ricerca
  // e l'avviso, perché la fermata scelta resti nel pezzo che si vede.
  const of = (el) => (el.offsetHeight ? el.offsetHeight + 12 : 0);
  const cover = () => map.setInset(of(search), of(flag) + chrome.stageHeight - stripOf(sheetAt));

  const goTo = (state) => {
    sheetAt = state;
    render();
    cover();
  };

  const dragSheet = (element) => {
    let from = null;
    let fromStrip = 0;
    element.addEventListener("pointerdown", (event) => {
      from = event.clientY;
      fromStrip = stripOf(sheetAt);
      element.setPointerCapture(event.pointerId);
      // Il contenuto dev'essere in vista mentre si tira su dalla riga, o si trascinerebbe
      // un foglio vuoto. L'altezza vera la decide lo stile in linea, qui sotto.
      document.body.dataset.sheet = "half";
      document.body.classList.add("sheet-dragging");
      screen.style.setProperty("--map-strip", `${fromStrip}px`);
    });
    element.addEventListener("pointermove", (event) => {
      if (from === null) return;
      const strip = Math.min(Math.max(fromStrip + (event.clientY - from), 72), stripOf("peek"));
      screen.style.setProperty("--map-strip", `${strip}px`);
    });
    const end = (event) => {
      if (from === null) return;
      const moved = event.clientY - from;
      const strip = parseFloat(screen.style.getPropertyValue("--map-strip")) || fromStrip;
      from = null;
      document.body.classList.remove("sheet-dragging");
      screen.style.removeProperty("--map-strip");
      if (Math.abs(moved) < DRAG_MIN) {
        // Un tocco: la prossima altezza, in giro.
        goTo(SHEET_ORDER[(SHEET_ORDER.indexOf(sheetAt) + 1) % SHEET_ORDER.length]);
      } else {
        /* shortcut: il rilascio non porta con sé la velocità del dito — in moodboard/19 la
           spinta continua, qui il foglio riparte da fermo con la curva di --sheet-curve;
           da rivedere se dopo una spinta decisa il movimento sembra spento. */
        goTo(nearestState(strip));
      }
    };
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
    // Da tastiera non c'è nessun puntatore: il click arriva con detail 0 e vale come tocco.
    element.addEventListener("click", (event) => {
      if (event.detail === 0) goTo(SHEET_ORDER[(SHEET_ORDER.indexOf(sheetAt) + 1) % SHEET_ORDER.length]);
    });
  };
  dragSheet(document.getElementById("sheet-grip"));
  carousel.addEventListener("open-sheet", () => goTo("half"));
  flag.addEventListener("open-notices", () => {
    if (sheetAt === "peek") goTo("half");
    notices.scrollIntoView({ block: "start" });
  });
  // La vista del percorso vuole la mappa grande: il foglio si abbassa, e tornando indietro
  // riprende l'altezza che aveva.
  let sheetBefore = "half";
  /* L'occhiello della scheda nel foglio dice a cosa serve la scheda adesso: il carosello non
     sa né della mappa né della ricerca, quindi glielo diciamo da qui. */
  let routeOpen = false;
  let searching = false;
  const sayMode = () => carousel.setMode(searching ? "search" : routeOpen ? "route" : null);
  map.addEventListener("route-open", () => {
    sheetBefore = sheetAt;
    document.body.classList.add("route-open");
    routeOpen = true;
    sayMode();
    goTo("peek");
  });
  map.addEventListener("route-close", () => {
    document.body.classList.remove("route-open");
    routeOpen = false;
    sayMode();
    goTo(sheetBefore);
  });
  search.addEventListener("searching", (event) => {
    searching = event.detail.open;
    sayMode();
  });
  // Aprire gli arrivi vuol dire aver finito di guardare il percorso.
  carousel.addEventListener("open-sheet", () => {
    sheetBefore = "half";
    map.closeRoute();
  });
  // Ricerca e avviso coprono un po' di mappa: quanto, lo dicono loro quando cambiano misura.
  const covered = new ResizeObserver(cover);
  covered.observe(search);
  covered.observe(flag);

  positionPicker.addEventListener("change", () => {
    chosenStopId = mapStopId = null;
    chosenLine = chosenWay = null;
    putAway = asked = false;
    chrome.removeAttribute("back");
    sheetBefore = sheetAt = "peek";
    map.closeRoute();
    render();
    cover();
    // Una posizione nuova vale come un'apertura nuova: anche l'inquadratura riparte.
    map.refocus();
  });
  // Una fermata si sceglie dalle schede o dalla mappa: è lo stesso evento, e da qui in
  // avanti non c'è differenza fra i due.
  lineChips.addEventListener("line-chosen", (event) => {
    chosenLine = event.detail.line;
    chosenWay = event.detail.way;
    render();
  });
  let useTimer = null;
  const chooseStop = (event) => {
    chosenStopId = event.detail.stopId;
    // Fermata nuova, linee nuove: la scelta di prima non vale più.
    chosenLine = chosenWay = null;
    // U01: the selection counts as a use of that stop — una fermata su cui ci si ferma, non
    // una attraversata scorrendo le schede.
    clearTimeout(useTimer);
    useTimer = setTimeout(() => recordStopUse(MOCK_PROFILE, chosenStopId), 800);
    render();
  };
  // Dalla mappa o dalla ricerca una fermata si sceglie e si conferma nello stesso gesto:
  // niente scorrimento di mezzo, niente attesa. Solo dalla fila di schede le due cose si
  // separano (`stop-confirmed`, più sotto): lì si passa davanti a una fermata anche solo
  // scorrendo, e non è detto che sia quella che si vuole sulla mappa.
  const chooseAndConfirmStop = (event) => {
    chooseStop(event);
    mapStopId = event.detail.stopId;
    render();
  };
  map.addEventListener("stop-chosen", chooseAndConfirmStop);
  carousel.addEventListener("stop-chosen", chooseStop);
  carousel.addEventListener("stop-confirmed", (event) => {
    mapStopId = event.detail.stopId;
    render();
  });
  search.addEventListener("stop-chosen", chooseAndConfirmStop);
  ticket.addEventListener("put-away", () => {
    putAway = true;
    render();
  });

  render();

  /* Il percorso si può chiedere già aperto dall'indirizzo: route=1. Serve a far vedere questo
     stato senza doverlo cercare sulla mappa, nella presentazione e nelle prove. */
  if (came.get("route") === "1") map.openRoute();
} else if (document.body.dataset.view === "pass") {
  const ticket = document.querySelector("ticket-access");
  const outcome = document.querySelector("validation-outcome");
  const picker = document.getElementById("availability-picker");
  const ridesPicker = document.getElementById("rides-picker");
  const attemptPicker = document.getElementById("attempt-picker");
  const present = document.getElementById("present");
  const time = document.getElementById("time");
  const attempt = () => MOCK_VALIDATION_ATTEMPTS.find((a) => a.id === attemptPicker.value);

  // U11: chi arriva da "Mostra il titolo di viaggio" l'ha chiesto, e la corsa è già attiva.
  // L'indirizzo torna quello della scheda, così ricaricare non vale come chiederlo di nuovo.
  if (new URLSearchParams(location.search).has("show")) {
    activateRide();
    history.replaceState(null, "", "pass.html");
  }

  // The prototype's stand-ins for what the person does not choose: whether the service can
  // produce the ticket at all, how many rides are left, and what the turnstile does.
  picker.replaceChildren(...Object.entries(LABELS.ticketStates).map(([value, label]) => new Option(label, value)));
  ridesPicker.replaceChildren(...[CARNET.carnetRidesLeft, 2, 0].map((n) => new Option(LABELS.rides(n), n)));
  attemptPicker.replaceChildren(...MOCK_VALIDATION_ATTEMPTS.map((a) => new Option(a.label, a.id)));

  // Si appoggia quello che c'è da leggere: il codice in vista, o una tessera fisica, che del
  // telefono non ha bisogno. Dare un esito ad altro sarebbe inventarlo (U13).
  const ready = () => {
    const onCard = attempt().passHeldBy === "physical-card";
    present.disabled = !onCard && !(ticket.current && readyToShow(ticket.current));
    document.getElementById("card-note").hidden = !onCard;
    time.disabled = !rideEnds();
  };
  picker.addEventListener("change", () => {
    outcome.close();
    ticket.setAvailability(picker.value);
  });
  ridesPicker.addEventListener("change", () => {
    outcome.close();
    setRides(Number(ridesPicker.value));
  });
  attemptPicker.addEventListener("change", () => {
    outcome.setAttempt(attempt());
    ready();
  });
  present.addEventListener("click", () => outcome.present());
  /* Il gesto del varco è di chi sta provando l'app, non di chi conduce: appoggiare il
     telefono al lettore qui è toccare il codice (Giulia, 16/12/2026). Il bottone del
     pannello resta per le prove a mano.
     shortcut: nell'app vera il codice non si tocca — è un appoggio, non un bottone — e
     questo non è raggiungibile da tastiera; se la funzione diventa vera, serve un gesto
     vero al posto del tocco. */
  ticket.addEventListener("click", (event) => {
    if (!present.disabled && event.composedPath().some((node) => node.classList?.contains("code"))) outcome.present();
  });
  time.addEventListener("click", endRide);
  // Letto il carnet, la corsa comincia a valere.
  outcome.addEventListener("outcome", (event) => {
    if (tripRegistered(event.detail.state) && ticket.current?.kind === "carnet") validateRide();
  });
  ticket.addEventListener("ticket-change", ready);
  /* Gli stati del titolo si preparano dall'indirizzo, uno per task, così durante la sessione
     le tendine non si toccano: ?ticket=no-connection&rides=2&gate=non-letto. I valori sono
     quelli di LABELS.ticketStates, le corse del carnet e gli id di data/validation-attempts.js. */
  for (const [name, control] of [["ticket", picker], ["rides", ridesPicker], ["gate", attemptPicker]]) {
    const asked = SETUP.get(name);
    if (asked && [...control.options].some((option) => option.value === asked)) {
      control.value = asked;
      control.dispatchEvent(new Event("change"));
    }
  }
  ready();
} else if (document.body.dataset.view === "route") {
  // Da dove si arriva: la posizione, e la fermata che si stava guardando.
  const came = new URLSearchParams(location.search);
  const stop = MOCK_STOPS.find((s) => s.id === came.get("stop"));
  const planner = document.createElement("route-planner");
  planner.setAttribute("position", came.get("position") || "");
  if (stop && came.get("from") === "stop") planner.setAttribute("from", stop.name);
  if (came.get("points")) planner.setAttribute("points", came.get("points"));
  const fromHome = came.get("via") === "home";
  for (const key of ["from", "points", "via"]) came.delete(key);
  const chrome = document.querySelector("app-chrome");
  if (fromHome) chrome.setAttribute("tab", "home");
  chrome.setAttribute("back", fromHome ? `home.html?${came}` : `../index.html?${came}`);
  chrome.append(planner);
} else if (document.body.dataset.view === "line") {
  const came = new URLSearchParams(location.search);
  const line = LINE_NETWORK.has(came.get("line")) ? came.get("line") : "M1";
  const chrome = document.querySelector("app-chrome");
  const map = document.querySelector("stop-map");
  const detail = document.querySelector("line-detail");
  const places = linePlaces();

  // Si torna da dove si è venuti: l'arrivo, la ricerca, o l'elenco delle linee.
  const via = came.get("via");
  chrome.setAttribute("heading", `Linea ${line}`);
  chrome.setAttribute("tab", { arrival: "cerca", search: "cerca", home: "home", notices: "home" }[via] || "linee");
  chrome.setAttribute("back", via === "arrival" ? `arrival.html?${came}` : via === "search" ? `../index.html?${came}` : via === "home" ? "home.html" : via === "notices" ? "notices.html" : "lines.html");

  // Il foglio copre la mappa sotto la sua striscia: la linea si inquadra nel pezzo che si vede.
  const strip = parseFloat(getComputedStyle(document.querySelector(".screen")).getPropertyValue("--map-strip"));
  map.setInset(0, chrome.stageHeight - strip);
  const show = (end) => map.showLine(cityLine(lineStopsTowards(line, end), places));
  const end = LINE_NETWORK.get(line).terminals.indexOf(came.get("dest")) === 0 ? 0 : 1;

  /* In cima, fra quanto passa questa linea alla fermata in cui sei, nel verso scelto: è la
     risposta che si cerca aprendo una linea (style.md regola 17; test del 14/12/2026,
     finding 1). La fermata è quella che si stava guardando, se no la più vicina. Dove la
     linea non passa di lì, la riga non c'è. */
  const wait = document.querySelector("stop-arrivals[lead-only]");
  // Dalla tab Linee, dalla Home e dagli avvisi la posizione non arriva: vale quella con cui
  // si apre il prototipo, la prima, come fa Cerca.
  const position = MOCK_POSITIONS.find((p) => p.id === came.get("position")) || MOCK_POSITIONS[0];
  const nearest = [...MOCK_STOPS].sort((a, b) => metresBetween(position.coords, a.coords) - metresBetween(position.coords, b.coords))[0];
  const at = MOCK_STOPS.find((s) => s.id === came.get("stop")) || nearest;
  const showWait = (toward) => {
    const arrival = at && at.lines.find((l) => l.line === line && l.destination === LINE_NETWORK.get(line).terminals[toward]);
    wait.hidden = !arrival;
    if (!arrival) return;
    wait.querySelector(".line-wait-at").textContent = `Alla fermata ${at.name}`;
    wait.show({ ...at, lines: [arrival] }, line);
  };

  detail.show(line, end);
  show(end);
  showWait(end);
  detail.addEventListener("direction", (event) => { show(event.detail.end); showWait(event.detail.end); });
  detail.addEventListener("stop-picked", (event) => map.stepTo(event.detail.step));
  map.addEventListener("route-step", (event) => detail.mark(event.detail.step, true));
} else if (document.body.dataset.view === "arrival") {
  const came = new URLSearchParams(location.search);
  const stop = MOCK_STOPS.find((s) => s.id === came.get("stop")) || MOCK_STOPS[0];
  const arrival = stop.lines.find((l) => l.line === came.get("line") && l.destination === came.get("dest")) || stop.lines[0];
  const chrome = document.querySelector("app-chrome");
  chrome.setAttribute("heading", stop.name);
  chrome.setAttribute("back", `../index.html?${came}`);
  document.querySelector("arrival-detail").show(stop, arrival, `line.html?${came}&via=arrival`);
  document.getElementById("plan-from-stop").href = `route.html?${came}&from=stop`;
} else if (document.body.dataset.view === "home") {
  const picker = document.getElementById("position-picker");
  const came = new URLSearchParams(location.search).get("position");
  picker.replaceChildren(...MOCK_POSITIONS.map((p) => new Option(p.label, p.id, false, p.id === came)));
  const show = () => {
    document.querySelector("app-chrome").dataset.here = new URLSearchParams({ position: picker.value });
    document.querySelector("home-overview").setPosition(MOCK_POSITIONS.find((p) => p.id === picker.value));
  };
  picker.addEventListener("change", show);
  show();
  const phone = document.getElementById("phone-link");
  phone.addEventListener("click", () => { phone.href = `phone.html?${new URLSearchParams({ position: picker.value })}`; });
} else if (document.body.dataset.view === "phone") {
  const came = new URLSearchParams(location.search).get("position");
  const position = MOCK_POSITIONS.find((p) => p.id === came) || MOCK_POSITIONS[0];
  document.querySelector("phone-screen").show(position);
  document.getElementById("phone-back").href = `home.html?${new URLSearchParams({ position: position.id })}`;
} else if (document.body.dataset.view === "notices") {
  // Si torna alla schermata da cui si è aperta la campanella.
  const came = new URLSearchParams(location.search);
  const chrome = document.querySelector("app-chrome");
  // Dal titolo portato avanti si torna a Cerca, che lo rimette davanti.
  const fromSearch = ["cerca", "viaggia"].includes(came.get("via"));
  if (fromSearch) chrome.setAttribute("tab", "cerca");
  chrome.setAttribute("back", `${fromSearch ? "../index.html" : "home.html"}?${came}`);
} else if (document.body.dataset.view === "plugin") {
  // ATM dentro l'app di un altro: l'interruttore mostra lo stesso percorso senza e con il
  // livello. ?layer=off apre la pagina già senza, per metterli uno accanto all'altro.
  const route = document.querySelector("plugin-route");
  const layerSwitch = document.getElementById("layer-switch");
  const setLayer = (on) => {
    route.setAttribute("layer", on ? "on" : "off");
    layerSwitch.checked = on;
  };
  setLayer(SETUP.get("layer") !== "off");
  layerSwitch.addEventListener("change", () => setLayer(layerSwitch.checked));
}
