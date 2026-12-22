/* <help-topics> — la pagina che apre "Serve aiuto?" dalla Home: le voci di aiuto, ognuna con
   il modo concreto di ottenerlo (data/support-topics.js). Si leggono e bastano: il prototipo
   non disegna le schermate dell'assistenza. Deciso dall'owner il 09/12/2026.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

/* Lo stesso segno per voce che aveva la Home: un'icona è interfaccia, non dato. */
const HELP_ICONS = {
  assistenza: '<path d="M5 13a7 7 0 0 1 14 0"/><rect x="3" y="13" width="4" height="6" rx="1.6"/><rect x="17" y="13" width="4" height="6" rx="1.6"/><path d="M19 19v.6a2.4 2.4 0 0 1-2.4 2.4H13"/>',
  accessibilita: '<circle cx="12" cy="4.6" r="1.8"/><path d="M5.5 8.4 12 9.8l6.5-1.4M12 9.8v4.4M12 14.2l-3 6.2M12 14.2l3 6.2"/>',
  "atm-point": '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3.5v3M16 3.5v3"/>'
};

class HelpTopics extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      :host { display: grid; gap: var(--space-md); }
      p { margin: 0; }
      .topic { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: var(--space-md); align-items: start; padding: var(--space-md) var(--space-lg); background: var(--card); border: 1px solid var(--line); border-radius: var(--radius-md); }
      .tile { display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--radius-md); background: var(--tint); }
      .tile svg { width: 22px; height: 22px; fill: none; stroke: var(--accent); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
      .name { font-weight: 700; font-size: 16px; line-height: 1.3; }
      .note { color: var(--muted); font-size: var(--text-size-body); }
    `;
    this.shadowRoot.append(style, ...MOCK_SUPPORT_TOPICS.map((topic) => {
      const row = document.createElement("article");
      row.className = "topic";
      row.innerHTML = `<span class="tile"><svg viewBox="0 0 24 24" aria-hidden="true">${HELP_ICONS[topic.id] || ""}</svg></span>`;
      const text = document.createElement("div");
      text.append(
        Object.assign(document.createElement("p"), { className: "name", textContent: topic.title }),
        Object.assign(document.createElement("p"), { className: "note", textContent: topic.note })
      );
      row.append(text);
      return row;
    }));
  }
}

customElements.define("help-topics", HelpTopics);
