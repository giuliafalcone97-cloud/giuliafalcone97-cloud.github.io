/* <app-chrome> — la pelle dell'app ATM dentro cui il prototipo si innesta: la testata,
   l'area che scorre e la barra delle schede. Ricostruita dalle schermate in app-as-is/
   (home/, profilo/, linee/, viaggia-biglietti-vuoto/).

   Non è una specifica del progetto: è l'app ospite. Qui non vive nessuna funzionalità —
   il contenuto arriva dalla pagina e scorre fra le due barre, che restano ferme.

   Attributi: `tab` (quale scheda è attiva), `heading` (titolo centrato; se manca, la
   testata mostra il marchio come nelle schermate radice), `back` (indirizzo del passo
   indietro, per le schermate di secondo livello).

   Tutte e quattro le schede portano da qualche parte: la Linee è accesa dal 30/11/2026,
   ricostruita dall'audit in app-as-is/ con i dati del prototipo.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. Vanilla, nessuna libreria (foundation.md §2). */

const CHROME_LABELS = {
  home: "Home",
  cerca: "Cerca",
  viaggia: "Viaggia",
  linee: "Linee",
  back: "Torna indietro",
  off: "Non fa parte di questo prototipo",
  notices: (n) => (n === 0 ? "Avvisi" : n === 1 ? "Avvisi, 1 nuovo" : `Avvisi, ${n} nuovi`),
  brand: "ATM"
};

const CHROME_ICONS = {
  home: '<path d="M2.5 10.8 12 3l9.5 7.8"/><path d="M4.7 9.2V19a1.5 1.5 0 0 0 1.5 1.5h11.6a1.5 1.5 0 0 0 1.5-1.5V9.2"/><path data-fill d="M9.2 20.5V14a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1v6.5z"/>',
  cerca: '<path data-fill d="M12 17.4c0-.1 5.2-4.6 5.2-8.4a5.2 5.2 0 1 0-10.4 0c0 3.8 5.2 8.3 5.2 8.4z"/><circle class="hole" cx="12" cy="9" r="1.5"/><path d="M6.6 15.4c-2 .6-3.3 1.6-3.3 2.8 0 1.9 3.9 3.3 8.7 3.3s8.7-1.4 8.7-3.3c0-1.2-1.3-2.2-3.3-2.8"/>',
  viaggia: '<rect data-fill x="3" y="8" width="18" height="12.5" rx="2"/><path d="M3.6 8 16 3.5a1 1 0 0 1 1.3.9V8"/><circle class="hole" cx="17" cy="14.3" r=".8"/>',
  linee: '<circle data-fill cx="5" cy="5" r="2.4"/><circle data-fill cx="19" cy="19" r="2.4"/><path d="M10.5 5h6.3a1.8 1.8 0 0 1 1.1 3.2L6.3 15.8A1.8 1.8 0 0 0 7.4 19h6"/>'
};

// Le pagine in html/ stanno un livello sotto la radice: l'indirizzo delle schede si
// calcola da dove siamo, così la stessa marcatura vale su tutte le pagine.
const CHROME_ROOT = location.pathname.includes("/html/") ? "../" : "";

const CHROME_TABS = [
  { id: "home", href: `${CHROME_ROOT}html/home.html` },
  { id: "cerca", href: `${CHROME_ROOT}index.html` },
  { id: "viaggia", href: `${CHROME_ROOT}html/pass.html` },
  { id: "linee", href: `${CHROME_ROOT}html/lines.html` }
];

class AppChrome extends HTMLElement {
  static get observedAttributes() {
    return ["tab", "heading", "back"];
  }

  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.render();
  }

  attributeChangedCallback() {
    if (this.shadowRoot) this.render();
  }

  /* Quanto spazio c'è fra la testata e le schede. Lo chiede chi trascina il foglio della
     fermata, per sapere fin dove può tirarlo: la misura è qui dentro, e un conto fatto
     fuori su quello che si vede sarebbe un conto che si rompe al primo cambio di barra. */
  get stageHeight() {
    return this.shadowRoot?.querySelector(".stage")?.clientHeight ?? 0;
  }

  render() {
    const heading = this.getAttribute("heading");
    const back = this.getAttribute("back");
    const active = this.getAttribute("tab");

    const head = document.createElement("header");
    let backLink = null;
    if (back) {
      backLink = document.createElement("a");
      backLink.className = "back";
      backLink.href = back;
      backLink.setAttribute("aria-label", CHROME_LABELS.back);
      backLink.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7"/></svg>';
    }
    if (heading) {
      head.className = "head head--titled";
      if (backLink) head.append(backLink);
      const title = document.createElement("h2");
      title.className = "head__title";
      title.textContent = heading;
      head.append(title);
    } else {
      head.className = "head";
      head.innerHTML = `
        <span class="brand" role="img" aria-label="${CHROME_LABELS.brand}">
          <svg viewBox="0 0 132 38" aria-hidden="true">
            <path d="M40 2h91l-9 8H43q-3 0-5 2L24 26h-8L35 6q4-4 5-4z" fill="#f58220"/>
            <path d="M92 36H1l9-8h79q3 0 5-2l14-14h8L97 32q-4 4-5 4z" fill="#e2231a"/>
            <text x="44" y="26" font-family="Georgia, 'Times New Roman', serif" font-size="18" font-weight="700" fill="#15263f">ATM</text>
          </svg>
        </span>
        <span class="head__side">
          <a class="chip chip--bell">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 17.5V11a5.5 5.5 0 0 1 11 0v6.5zM4.8 17.5h14.4M10 20.2h4"/></svg>
          </a>
          <span class="chip chip--me" aria-hidden="true">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="3.4"/><path d="M5.5 19.5a6.5 6.5 0 0 1 13 0"/></svg>
          </span>
        </span>`;
      // Una schermata radice a cui si è arrivati da un'altra: il marchio resta, e si torna.
      if (backLink) head.prepend(backLink);
    }

    // La campanella: quanti avvisi sono nuovi, e dove si leggono. Si torna da dove si è partiti,
    // che la pagina scrive in data-here.
    const bell = head.querySelector(".chip--bell");
    if (bell) {
      const fresh = typeof unreadNotices === "function" ? unreadNotices().length : 0;
      bell.setAttribute("aria-label", CHROME_LABELS.notices(fresh));
      if (fresh) bell.append(Object.assign(document.createElement("span"), { className: "dot", textContent: fresh }));
      const aim = () => { bell.href = `${CHROME_ROOT}html/notices.html?${this.dataset.here || ""}&via=${active}`; };
      aim();
      bell.addEventListener("pointerdown", aim);
      bell.addEventListener("keydown", aim);
    }

    // Il palcoscenico: sotto il terreno (la mappa, dove c'è), sopra il contenuto che
    // scorre. Chi vuole stare sul fondo si mette nello slot "ground" — style.md regola 1.
    const stage = document.createElement("div");
    stage.className = "stage";
    const ground = document.createElement("div");
    ground.className = "ground";
    const groundSlot = document.createElement("slot");
    groundSlot.name = "ground";
    ground.append(groundSlot);
    const body = document.createElement("main");
    body.className = "body";
    body.append(document.createElement("slot"));
    stage.append(ground, body);

    const nav = document.createElement("nav");
    nav.className = "tabs";
    nav.setAttribute("aria-label", CHROME_LABELS.brand);
    for (const tab of CHROME_TABS) {
      const on = tab.id === active;
      const item = document.createElement(tab.href ? "a" : "span");
      item.className = "tab" + (on ? " tab--on" : "") + (tab.href ? "" : " tab--off");
      if (tab.href) {
        item.href = tab.href;
        if (on) item.setAttribute("aria-current", "page");
      } else {
        item.setAttribute("aria-disabled", "true");
        item.title = CHROME_LABELS.off;
      }
      item.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${CHROME_ICONS[tab.id]}</svg>`;
      const label = document.createElement("span");
      label.className = "tab__label";
      label.textContent = CHROME_LABELS[tab.id];
      item.append(label);
      nav.append(item);
    }

    this.shadowRoot.replaceChildren(this.styleTag(), head, stage, nav);
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      /* Il reset globale non attraversa il confine dello shadow DOM. */
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: flex; flex-direction: column; height: 100%; background: var(--bg); }
      svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.7;
            stroke-linecap: round; stroke-linejoin: round; }

      .head {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-md);
        padding: var(--space-lg) var(--space-xl);
        /* Testata e barra delle schede sono bianche su ogni schermata, Home compresa
           (Giulia, 16/12/2026): il caldo è il fondo del corpo della Home, dove le schede
           bianche devono staccarsi, e non la cornice dell'app. */
        background: var(--card);
      }
      .head--titled {
        justify-content: center;
        position: relative;
        border-bottom: 1px solid var(--line);
        padding: var(--space-lg) 48px;
      }
      .head__title { margin: 0; font-size: 17px; font-weight: 500; }
      .head--titled .back { position: absolute; left: var(--space-sm); }
      .head:not(.head--titled) .back { margin: 0 calc(-1 * var(--space-lg)); }
      .brand { margin-right: auto; }
      .back {
        display: grid;
        place-items: center;
        color: var(--accent);
        width: 44px;
        height: 44px;
      }
      .brand svg { width: 92px; height: 27px; stroke: none; }
      .head__side { display: flex; align-items: center; gap: var(--space-sm); }
      .chip { display: grid; place-items: center; width: 44px; height: 44px; border-radius: var(--radius-md); position: relative; }
      .chip--bell:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
      .chip--bell { color: var(--accent); border: 1.5px solid var(--accent); }
      .chip--me { color: var(--card); background: var(--text); }
      .dot {
        position: absolute; top: -7px; right: -7px;
        min-width: 20px; height: 20px; border-radius: 999px;
        background: var(--accent); color: #fff;
        font-size: 11px; font-weight: 700;
        display: grid; place-items: center;
      }

      .stage { position: relative; flex: 1; min-height: 0; }
      /* Il terreno è alto quanto la striscia dichiarata in css/style.css: oltre quella
         comincia il pannello, e una mappa disegnata sotto non la vedrebbe nessuno. */
      .ground { position: absolute; left: 0; right: 0; top: 0; height: var(--map-strip); }
      /* ground="fixed": la mappa riempie tutto e resta ferma; il foglio le scorre sopra dal
         basso e comincia a --map-strip, come il foglio di AllTrails (Giulia, 09/12/2026).
         Ci va con una transizione, tranne mentre il dito trascina, dove --map-ease la azzera
         e il foglio segue il dito senza ritardo. Il terreno non fa da contesto di
         sovrapposizione: così la ricerca e i suoi risultati, che stanno sul terreno con il
         loro z-index, passano comunque sopra il foglio. */
      :host([ground="fixed"]) .ground { height: 100%; }
      :host([ground="fixed"]) .body {
        position: absolute;
        left: 0; right: 0; bottom: 0;
        top: var(--map-strip);
        height: auto;
        z-index: 1;
        /* Il foglio va da bordo a bordo e poggia sulla barra delle schede. */
        padding: 0;
        transition: top var(--map-ease, .35s) var(--sheet-curve, cubic-bezier(.25, 1, .5, 1));
      }
      .body {
        position: relative;
        height: 100%;
        overflow-y: auto;
        overscroll-behavior: contain;
        /* Chi ha un foglio appoggiato in basso lo fa cominciare a filo dell'area che
           scorre: --body-pad-top a 0, e la fascia dove il contenuto passerebbe dietro
           alla testata non esiste più. */
        padding: var(--body-pad-top, var(--space-xl)) 16px 28px;
        display: flex;
        flex-direction: column;
        gap: var(--space-xl);
      }

      /* Nome stabile nelle due pagine del passaggio: così la barra non si dissolve
         insieme al contenuto, resta dov'è mentre sotto cambia la schermata. */
      .head { view-transition-name: chrome-testata; }
      .tabs { view-transition-name: chrome-schede; }
      .tabs {
        flex: none;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        /* Bianca come la testata, su ogni schermata. */
        background: var(--card);
        border-top: 1px solid var(--line);
        padding-bottom: var(--space-sm);
      }
      .tab {
        position: relative;
        display: grid;
        justify-items: center;
        gap: 4px;
        padding: var(--space-md) 0 var(--space-sm);
        color: var(--text);
        text-decoration: none;
      }
      /* La barra arancione sopra la scheda attiva: è il segno che ATM usa per dire
         "sei qui" (app-as-is/home, app-as-is/linee). */
      .tab--on::before {
        content: "";
        position: absolute;
        top: -1px;
        width: 84%;
        height: 4px;
        border-radius: 0 0 4px 4px;
        background: var(--accent);
      }
      .tab--on .tab__label { font-weight: 700; }
      /* La scheda attiva ha l'icona piena, come nell'app. */
      .tab--on [data-fill] { fill: currentColor; }
      .tab--on .hole { fill: var(--card); stroke: var(--card); }
      .tab--off { opacity: .4; cursor: default; }
      .tab__label { font-size: 13px; }
    `;
    return style;
  }
}

customElements.define("app-chrome", AppChrome);
