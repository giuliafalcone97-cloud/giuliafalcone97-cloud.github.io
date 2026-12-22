/* <stop-carousel> — le fermate come schede affiancate, dalla più vicina: moodboard/18.

   La scheda al centro è la fermata scelta. Scorrendo, appena un'altra scheda passa al centro
   la fermata cambia sotto, nel foglio — ma non sulla mappa: la mappa resta dov'è finché non
   si conferma con un tocco, perché rincorrere ogni scheda che passa il centro rendeva lo
   scroll poco fluido (owner, 18/12/2026). Il bordo della scheda accanto resta in vista: è
   quello che dice che ce ne sono altre.

   `planTo(id)`, che dà la pagina, porta a Calcola percorso da quella fermata.
   `show(stops, position, selectedId)` la riempie; scorrere lancia `stop-chosen` con l'id (per
   tutto quello che non è la mappa); un tocco esplicito — sulla scheda, su "Orari" o con le
   frecce — lancia anche `stop-confirmed`, che la mappa sola ascolta. "Orari" lancia anche
   `open-sheet`. Si scorre col dito, trascinando col mouse, toccando la scheda accanto, o con
   le frecce della tastiera.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const CAROUSEL_LABELS = {
  group: "Fermate vicine: scorri per cambiare fermata",
  alone: "La fermata che hai cercato",
  route: "La fermata da cui parti",
  nearest: "La fermata più vicina a te",
  other: (n) => `${n}ª fermata più vicina`,
  sign: (code) => `Pensilina ${code}`,
  // Sotto i venti metri la distanza non è un'informazione: è dire a qualcuno che è dove è.
  distance: (m) => (m < 20 ? "Sei qui" : m < 1000 ? `${Math.round(m)} m da te` : `${(m / 1000).toFixed(1)} km da te`),
  open: "Orari",
  plan: (name) => `Calcola percorso da ${name}`
};

/* L'indice della scheda il cui centro è più vicino al centro della finestra che scorre. */
function centredIndex(centres, middle) {
  let best = 0;
  centres.forEach((c, i) => { if (Math.abs(c - middle) < Math.abs(centres[best] - middle)) best = i; });
  return best;
}

class StopCarousel extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    this.track = document.createElement("div");
    this.track.className = "track";
    this.track.tabIndex = 0;
    this.track.setAttribute("role", "group");
    this.track.setAttribute("aria-label", CAROUSEL_LABELS.group);
    this.shadowRoot.append(this.styleTag(), this.track);

    this.track.addEventListener("scroll", () => this.onScroll());
    // Un gesto della persona vince sullo scorrimento partito dalla mappa.
    this.track.addEventListener("wheel", () => { this.target = null; }, { passive: true });
    this.track.addEventListener("pointerdown", () => { this.target = null; });
    dragTrack(this.track, { index: () => this.current, pick: (i) => this.pick(i) });
    this.track.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step || e.target !== this.track) return;
      e.preventDefault();
      this.pick(this.current + step);
    });
    // Cambiando misura (il foglio nascosto e poi mostrato) la scheda scelta torna al centro.
    this.watcher = new ResizeObserver(() => this.settle(false));
    this.watcher.observe(this.track);
  }

  disconnectedCallback() {
    this.watcher.disconnect();
  }

  show(stops, position, selectedId) {
    const ordered = stops
      .map((stop) => ({ stop, metres: metresBetween(position.coords, stop.coords) }))
      .sort((a, b) => a.metres - b.metres);
    const signature = position.id + ordered.map((o) => o.stop.id).join();
    const rebuilt = signature !== this.signature;
    if (rebuilt) {
      this.signature = signature;
      this.items = ordered;
      this.track.replaceChildren(...ordered.map((o, i) => this.card(o, i)));
      // Una fermata sola non è una fila da scorrere, e non è detto che sia la più vicina.
      this.track.setAttribute("aria-label", ordered.length === 1 ? CAROUSEL_LABELS.alone : CAROUSEL_LABELS.group);
    }
    const index = Math.max(0, ordered.findIndex((o) => o.stop.id === selectedId));
    const moved = index !== this.current;
    this.current = index;
    // Qui la scelta arriva da fuori (la mappa, o un primo show): la fila non deve rimandarla
    // indietro quando lo scroll si ferma.
    this.lastChosenId = ordered[index]?.stop.id;
    this.mark();
    if (rebuilt || moved) this.settle(!rebuilt);
  }

  card({ stop, metres }, index) {
    const card = document.createElement("article");
    card.className = "card";
    const text = (tag, cls, value) => {
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = value;
      return el;
    };
    const star = favouriteStar("stop", stop.id, stop.name);
    star.className = "star";
    const name = text("div", "name", stop.name);
    name.setAttribute("role", "heading");

    const plan = document.createElement("a");
    plan.className = "plan";
    plan.href = this.planTo(stop.id);
    plan.title = CAROUSEL_LABELS.plan(stop.name);
    plan.setAttribute("aria-label", plan.title);
    plan.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="5.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="M9.5 5.5h6.2a2 2 0 0 1 1.4 3.4l-9.9 6.2a2 2 0 0 0 1.4 3.4H15"/></svg>';
    // Trascinando la fila il browser trascinerebbe il collegamento.
    plan.draggable = false;

    const lines = document.createElement("p");
    lines.className = "lines";
    for (const line of new Map(stop.lines.map((l) => [l.line, l])).values()) {
      const badge = document.createElement("line-badge");
      badge.setAttribute("line", line.line);
      badge.setAttribute("mode", line.mode);
      badge.setAttribute("small", "");
      lines.append(badge);
    }

    const open = text("button", "open", CAROUSEL_LABELS.open);
    open.type = "button";
    open.addEventListener("click", (e) => {
      if (index !== this.current) return; // sulla scheda accanto il tocco la porta al centro
      e.stopPropagation();
      // Ferma la propagazione verso il tocco della scheda: la conferma tocca a noi dirla.
      this.choose(index);
      this.confirm(index);
      this.dispatchEvent(new CustomEvent("open-sheet", { bubbles: true }));
    });

    card.append(
      star,
      plan,
      text("p", "eyebrow", this.eyebrow(index)),
      name,
      text("p", "place", stop.place),
      text("p", "place", `${CAROUSEL_LABELS.distance(metres)} · ${CAROUSEL_LABELS.sign(stop.code)}`),
      lines,
      open
    );
    card.addEventListener("click", () => this.pick(index));
    return card;
  }

  /* L'occhiello dice a cosa serve la scheda adesso: la fermata trovata, quella da cui parte
     il percorso aperto sulla mappa, o niente mentre si sta cercando un'altra fermata — lì la
     scheda sotto non è la risposta a niente (owner, 18/12/2026). */
  setMode(mode) {
    this.mode = mode;
    if (!this.track) return;
    [...this.track.children].forEach((card, i) => { card.querySelector(".eyebrow").textContent = this.eyebrow(i); });
  }

  eyebrow(index) {
    const L = CAROUSEL_LABELS;
    if (this.mode === "search") return "";
    if (this.mode === "route") return L.route;
    if (this.items.length === 1) return L.alone;
    return index === 0 ? L.nearest : L.other(index + 1);
  }

  mark() {
    [...this.track.children].forEach((card, i) => {
      const on = i === this.current;
      card.classList.toggle("card--on", on);
      card.querySelector(".name").setAttribute("aria-level", on ? "1" : "2");
      // Il pulsante della scheda accanto non si raggiunge da tastiera: prima la si sceglie.
      card.querySelector(".open").tabIndex = on ? 0 : -1;
      // Vale anche per la stella: sulla scheda accanto il tocco la porta al centro.
      for (const own of card.querySelectorAll(".star, .plan")) own.inert = !on;
    });
  }

  centres() {
    return [...this.track.children].map((c) => c.offsetLeft + c.offsetWidth / 2);
  }

  settle(smooth) {
    const card = this.track.children[this.current];
    if (!card || !this.track.clientWidth) return;
    const left = card.offsetLeft + card.offsetWidth / 2 - this.track.clientWidth / 2;
    const max = this.track.scrollWidth - this.track.clientWidth;
    if (Math.abs(Math.min(Math.max(left, 0), max) - this.track.scrollLeft) < 2) return;
    // Finché non arriva, gli eventi di scorrimento sono nostri e non una scelta.
    this.target = this.current;
    const still = !smooth || matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.track.scrollTo({ left, behavior: still ? "instant" : "smooth" });
  }

  onScroll() {
    const index = centredIndex(this.centres(), this.track.scrollLeft + this.track.clientWidth / 2);
    if (this.target !== null && this.target !== undefined) {
      if (index === this.target) this.target = null;
      return;
    }
    // Lo scroll segue il dito e porta con sé quello che c'è sotto la scheda (owner,
    // 18/12/2026): solo la mappa aspetta un tocco esplicito, più sotto.
    if (index !== this.current) this.choose(index);
  }

  /* Cambia quello che c'è sotto la scheda al centro — tutto, tranne la mappa. */
  choose(index) {
    this.current = index;
    this.mark();
    const stopId = this.items[index].stop.id;
    if (stopId === this.lastChosenId) return;
    this.lastChosenId = stopId;
    this.dispatchEvent(new CustomEvent("stop-chosen", { detail: { stopId }, bubbles: true }));
  }

  /* L'unico momento in cui la mappa si muove: un tocco, non uno scroll che passa di lì. */
  confirm(index) {
    this.dispatchEvent(
      new CustomEvent("stop-confirmed", { detail: { stopId: this.items[index].stop.id }, bubbles: true })
    );
  }

  pick(index) {
    if (index < 0 || index >= this.items.length) return;
    this.choose(index);
    this.confirm(index);
    this.settle(true);
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: block; }
      p { margin: 0; }
      .track {
        position: relative;
        display: flex;
        gap: var(--space-sm);
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        scrollbar-width: none;
        padding: 0 var(--space-lg) var(--space-md);
        cursor: grab;
      }
      .track::-webkit-scrollbar { display: none; }
      .track--drag { scroll-snap-type: none; cursor: grabbing; user-select: none; }
      .track:focus-visible { outline: var(--focus-ring); outline-offset: -2px; border-radius: var(--radius-lg); }
      .card {
        position: relative;
        flex: none;
        width: 88%;
        scroll-snap-align: center;
        scroll-snap-stop: always;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: var(--radius-lg);
        padding: var(--space-md) var(--space-lg);
      }
      /* Da sola occupa tutta la larghezza: il bordo tagliato direbbe che ce n'è un'altra. */
      .card:only-child { width: 100%; }
      .star { position: absolute; right: 0; top: 0; }
      .plan { position: absolute; right: 0; top: 44px; display: grid; place-items: center; width: 44px; height: 44px; }
      .plan svg { width: 24px; height: 24px; fill: none; stroke: var(--accent); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
      .plan:focus-visible { outline: var(--focus-ring); outline-offset: -2px; border-radius: var(--radius-sm); }
      .name { padding-right: 18px; }
      .eyebrow { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: .08em; }
      /* Senza occhiello la scheda non lascia il buco dove stava. */
      .eyebrow:empty { display: none; }
      .name { font-size: var(--text-size-head); font-weight: var(--weight-title); line-height: 1.2; letter-spacing: var(--tracking-title); margin-top: 2px; }
      .place { padding-right: 24px; color: var(--muted); font-size: var(--text-size-small); line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      /* Linee e azione servono quando la scheda è tutto quello che resta del foglio; con il
         foglio aperto stanno già sotto. Lo dice la pagina, con un token. */
      .lines { display: var(--card-more, none); flex-wrap: wrap; gap: var(--space-xs); margin-top: var(--space-sm); min-height: 36px; }
      .open {
        display: var(--card-more, none);
        justify-content: center;
        width: 100%;
        margin-top: var(--space-md);
        padding: var(--space-md);
        border: 0;
        border-radius: 999px;
        background: var(--tint);
        color: var(--text);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .open:focus-visible { outline: var(--focus-ring); outline-offset: 2px; }
    `;
    return style;
  }
}

// Verifica: al centro c'è una scheda sola, anche agli estremi.
(function checkCarousel() {
  const c = [100, 300, 500];
  if (centredIndex(c, 0) !== 0 || centredIndex(c, 310) !== 1 || centredIndex(c, 900) !== 2) {
    console.error("stop-carousel: la scheda al centro non è quella giusta");
  }
})();

customElements.define("stop-carousel", StopCarousel);
