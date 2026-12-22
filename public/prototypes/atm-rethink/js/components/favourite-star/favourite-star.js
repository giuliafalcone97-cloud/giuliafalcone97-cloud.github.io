/* <favourite-star kind="stop" id-of="porta-romana" name="Porta Romana"> — la stella che salva una
   fermata, una linea o un percorso: una sola, uguale ovunque (style.md regola 18). È quella
   dell'app ATM, nel posto che ha il cuore in moodboard/18.

   Autosufficiente come da spec 00 R03: JavaScript, CSS e marcatura in questo file solo,
   shadow DOM, solo token globali. */

const STAR_LABELS = {
  add: (name) => `Salva ${name} nei preferiti`,
  remove: (name) => `Togli ${name} dai preferiti`
};

class FavouriteStar extends HTMLElement {
  connectedCallback() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.button = document.createElement("button");
      this.button.type = "button";
      this.button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/></svg>';
      this.button.addEventListener("click", (event) => {
        // Sta dentro schede che si toccano: il tocco sulla stella è solo suo.
        event.stopPropagation();
        toggleFavourite(this.getAttribute("kind"), this.getAttribute("id-of"));
        this.bounce();
      });
      this.shadowRoot.append(this.styleTag(), this.button);
    }
    this.update = () => this.draw();
    addEventListener("favourites", this.update);
    this.draw();
  }

  disconnectedCallback() {
    removeEventListener("favourites", this.update);
  }

  draw() {
    const on = isFavourite(this.getAttribute("kind"), this.getAttribute("id-of"));
    const name = this.getAttribute("name");
    this.button.setAttribute("aria-pressed", String(on));
    this.button.setAttribute("aria-label", on ? STAR_LABELS.remove(name) : STAR_LABELS.add(name));
  }

  bounce() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.button.firstElementChild.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], { duration: 250, easing: "ease-out" });
  }

  styleTag() {
    const style = document.createElement("style");
    style.textContent = `
      :host { display: inline-flex; flex: none; }
      button { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; }
      button:focus-visible { outline: var(--focus-ring); outline-offset: -2px; border-radius: var(--radius-sm); }
      svg { width: 24px; height: 24px; fill: none; stroke: var(--accent); stroke-width: 1.7; stroke-linejoin: round; }
      [aria-pressed="true"] svg { fill: var(--accent); }
    `;
    return style;
  }
}

/* La stella di una cosa, pronta da mettere dove serve. */
function favouriteStar(kind, id, name) {
  const star = document.createElement("favourite-star");
  star.setAttribute("kind", kind);
  star.setAttribute("id-of", id);
  star.setAttribute("name", name);
  return star;
}

customElements.define("favourite-star", FavouriteStar);
