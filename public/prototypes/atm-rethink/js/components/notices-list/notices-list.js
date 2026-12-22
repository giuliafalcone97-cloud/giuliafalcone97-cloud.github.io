/* <notices-list> — gli avvisi che si aprono dalla campanella, dell'app ATM
   (app-as-is/mac-2026-12-01/avvisi): quello che succede ora e le cose da sapere, con il segno di
   quelli nuovi. Deciso dall'owner il 01/12/2026. I motivi e fin dove arrivano hanno le parole di
   <disruption-notices> (U08).

   Aprirlo li segna come visti: il segno "nuovo" resta per questa volta, il numero sulla campanella
   no.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const NOTICES_LIST_LABELS = { now: "Succede ora", know: "Cose da sapere", fresh: "Nuovo", mine: (lines) => (lines.length === 1 ? `La tua linea: ${lines[0]}` : `Le tue linee: ${lines.join(", ")}`), openLine: (line) => `Apri la linea ${line}` };

class NoticesList extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" });
    const fresh = unreadNotices().map((n) => n.id);
    const { now, know } = allNotices();
    this.shadowRoot.append(
      this.styleTag(),
      this.el("h2", "", NOTICES_LIST_LABELS.now),
      ...mineFirst(now).map((d) => this.notice(d, d.whatHappens, this.reasons(d), fresh, true)),
      this.el("h2", "", NOTICES_LIST_LABELS.know),
      ...know.map((m) => this.notice(m, m.title, [m.text], fresh))
    );
    markNoticesRead();
  }

  el(tag, cls, text) {
    return Object.assign(document.createElement(tag), { className: cls, textContent: text ?? "" });
  }

  reasons(d) {
    const L = DISRUPTION_LABELS;
    const stops = d.stopIds.map((id) => MOCK_STOPS.find((s) => s.id === id)?.name || id);
    return [
      d.cause ? L.cause(d.cause) : L.causeUnknown,
      ...(d.more ? [d.more] : []),
      L.extent(d.lines, stops),
      ...(d.extentComplete ? [] : [L.extentPartial])
    ];
  }

  notice({ id, lines }, title, texts, fresh, now) {
    const item = this.el("article", "notice" + (now ? " notice--now" : ""));
    const head = this.el("div", "head");
    head.append(this.el("h3", "", title));
    if (fresh.includes(id)) head.append(this.el("span", "fresh", NOTICES_LIST_LABELS.fresh));
    item.append(head, ...texts.map((text) => this.el("p", "", text)));
    if (lines.length) {
      const row = this.el("div", "lines");
      for (const line of lines) {
        const link = this.el("a", "line");
        link.href = `line.html?line=${line}&via=notices`;
        link.setAttribute("aria-label", NOTICES_LIST_LABELS.openLine(line));
        const badge = document.createElement("line-badge");
        badge.setAttribute("line", line);
        badge.setAttribute("mode", LINE_NETWORK.get(line).mode);
        badge.setAttribute("small", "");
        link.append(badge);
        row.append(link);
      }
      const mine = lines.filter((l) => myLines().includes(l));
      if (mine.length) row.append(this.el("span", "mine", NOTICES_LIST_LABELS.mine(mine)));
      item.append(row);
    }
    return item;
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      :host { display: grid; gap: var(--space-md); }
      h2, h3, p { margin: 0; }
      h2 { font-size: 18px; }
      h2:not(:first-of-type) { margin-top: var(--space-lg); }
      h3 { flex: 1; font-size: 16px; line-height: 1.3; }
      .notice { display: grid; gap: var(--space-xs); border: 1px solid var(--line); border-radius: var(--radius-md); padding: var(--space-md) var(--space-lg); }
      .notice--now { background: var(--warn-bg); border-color: var(--warn); }
      .head { display: flex; align-items: flex-start; gap: var(--space-md); }
      .fresh { flex: none; padding: 2px 8px; border-radius: 999px; background: var(--accent); color: var(--card); font-size: 11px; font-weight: 700; }
      p { color: var(--muted); font-size: var(--text-size-small); }
      .notice--now p { color: var(--text); }
      .lines { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--space-sm); }
      .line { display: grid; align-content: center; min-height: 44px; text-decoration: none; }
      .line:focus-visible { outline: var(--focus-ring); outline-offset: 2px; border-radius: var(--radius-sm); }
      .mine { font-size: var(--text-size-small); font-weight: 700; }
    `;
    return style;
  }
}

customElements.define("notices-list", NoticesList);
