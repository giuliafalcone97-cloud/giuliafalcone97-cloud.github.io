/* Trascinare col mouse una fila di schede che col dito scorre da sola: il prototipo si guarda
   quasi sempre da lì. Le schede delle fermate e quelle dei titoli lo leggono da qui.
   `index()` è la scheda al centro, `pick(i)` ne porta una al centro. */

function dragTrack(track, { index, pick }) {
  let moved = false;
  track.addEventListener("pointerdown", (event) => {
    moved = false;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const from = event.clientX;
    const start = track.scrollLeft;
    const startIndex = index();
    const move = (e) => {
      if (Math.abs(e.clientX - from) > 8) moved = true;
      if (!moved) return;
      track.classList.add("track--drag");
      track.scrollLeft = start + (from - e.clientX);
    };
    const up = (e) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      track.classList.remove("track--drag");
      if (!moved) return;
      // Un colpo deciso basta, anche se la scheda non è arrivata a metà.
      const pulled = from - e.clientX;
      const flick = index() === startIndex && Math.abs(pulled) > 40 ? Math.sign(pulled) : 0;
      pick(Math.min(Math.max(index() + flick, 0), track.children.length - 1));
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  });
  // Chi trascina non sta premendo quello che ha sotto. Da tastiera il click ha detail 0.
  track.addEventListener("click", (event) => {
    if (!moved || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}
