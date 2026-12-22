/* <line-badge line="9" mode="tram"> — come si disegna una linea, in un posto solo.

   Lo stesso distintivo compare negli arrivi di una fermata, nell'elenco delle linee e
   sulla Home: era copiato tre volte, e tre copie sono tre cose che possono divergere. Qui
   è una sola, e chi la usa scrive `<line-badge>`.

   Il disegno è quello dell'app ATM (app-as-is/mac-2026-12-01/): la metropolitana ha il colore
   della sua linea, le altre il bordo arancione e l'icona. L'icona dice il mezzo — da moodboard/16, dove un'icona dice di che tipo è una riga e si
   capisce prima di leggere: "9" da solo non distingue un tram da un bus.

   Attributi: `line` (il nome della linea), `mode` (metro | tram | bus), `small` per la
   misura ridotta, dove sta in mezzo a un testo invece che in testa a una riga.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const LINE_BADGE_ICONS = {
  tram: '<path d="M12 2v3"/><rect x="5" y="5" width="14" height="13" rx="3"/><path d="M5 12h14M8.5 20l-2 2M15.5 20l2 2"/>',
  bus: '<rect x="4" y="4" width="16" height="12" rx="3"/><path d="M4 11h16"/><circle cx="8" cy="18" r="1.4"/><circle cx="16" cy="18" r="1.4"/>'
};

const LINE_BADGE_MODES = { metro: "metro", tram: "tram", bus: "bus" };

class LineBadge extends HTMLElement {
  static get observedAttributes() {
    return ["line", "mode", "small"];
  }

  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.render();
  }

  attributeChangedCallback() {
    if (this.shadowRoot) this.render();
  }

  render() {
    const line = this.getAttribute("line") || "";
    const mode = this.getAttribute("mode");
    const icon = LINE_BADGE_ICONS[mode];

    const metro = mode === "metro";
    const box = document.createElement("span");
    box.className = "badge" + (metro ? " badge--metro" : "");
    if (metro) box.style.setProperty("--badge", `var(--line-${line.toLowerCase()}, var(--text))`);
    if (line === "M3") box.style.setProperty("--badge-ink", "#1d2939");
    // Il mezzo è detto dall'icona, che chi non vede non ha: la riga lo dice anche a parole.
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", LINE_BADGE_MODES[mode] ? `Linea ${line}, ${LINE_BADGE_MODES[mode]}` : `Linea ${line}`);
    // Nella metropolitana la M fa parte del nome e prende il posto dell'icona.
    box.innerHTML = icon && !metro ? `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>` : "";

    const number = document.createElement("span");
    number.className = "badge__line";
    number.textContent = line;
    box.append(number);

    this.shadowRoot.replaceChildren(this.styleTag(), box);
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; }
      :host { display: inline-flex; }
      .badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        min-width: 58px;
        height: 28px;
        padding: 0 7px;
        border: 1.5px solid var(--line-surface);
        border-radius: 7px;
        /* Fissi: il distintivo è un cartello, e resta uguale anche sulle superfici scure. */
        background: #fff;
        color: #1d2939;
        font-weight: 700;
      }
      .badge--metro { border: 0; background: var(--badge); color: var(--badge-ink, #fff); }
      .badge svg { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
      .badge__line { font-size: var(--text-size-section); line-height: 1; }
      .badge--metro .badge__line { font-weight: 800; letter-spacing: .02em; }

      :host([small]) .badge { min-width: 38px; height: 24px; padding: 0 5px; gap: 4px; border-radius: 6px; }
      :host([small]) .badge svg { width: 13px; height: 13px; }
      :host([small]) .badge__line { font-size: var(--text-size-small); }
    `;
    return style;
  }
}

customElements.define("line-badge", LineBadge);
