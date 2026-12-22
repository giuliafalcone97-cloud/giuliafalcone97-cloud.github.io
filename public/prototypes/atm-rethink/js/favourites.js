/* I preferiti: fermate, linee e percorsi salvati con la stella. Nessuna UI: la stella è
   <favourite-star>, l'elenco è nella Home. Restano nel browser, dal primo salvato in cima. */

const FAVOURITES_KEY = "atm-prototype-favourites";
let favouritesNow = [...MOCK_FAVOURITES];
try {
  const kept = JSON.parse(localStorage.getItem(FAVOURITES_KEY));
  if (Array.isArray(kept)) favouritesNow = kept.filter((f) => typeof f?.id === "string");
} catch { /* Senza memoria del browser si parte dai dati di esempio. */ }

/* Solo quelli che esistono ancora: una fermata tolta dai dati non deve rompere la Home. */
function favourites() {
  const exists = {
    stop: (id) => MOCK_STOPS.some((s) => s.id === id),
    line: (id) => LINE_NETWORK.has(id),
    route: (id) => {
      const points = id.split("|");
      return points.length > 1 && points.every((p) => p === "here" || linesAt(p).length > 0);
    }
  };
  return favouritesNow.filter((f) => exists[f.kind]?.(f.id));
}

function isFavourite(kind, id) {
  return favouritesNow.some((f) => f.kind === kind && f.id === id);
}

function toggleFavourite(kind, id) {
  favouritesNow = isFavourite(kind, id)
    ? favouritesNow.filter((f) => f.kind !== kind || f.id !== id)
    : [...favouritesNow, { kind, id }];
  keepFavourites();
}

function keepFavourites() {
  try {
    localStorage.setItem(FAVOURITES_KEY, JSON.stringify(favouritesNow));
  } catch { /* Vale finché la pagina è aperta. */ }
  dispatchEvent(new CustomEvent("favourites"));
}

/* Rimette un preferito dov'era: è l'annulla di chi l'ha tolto. */
function restoreFavourite(favourite, index) {
  if (isFavourite(favourite.kind, favourite.id)) return;
  favouritesNow = favouritesNow.toSpliced(index, 0, favourite);
  keepFavourites();
}

// Verifica: ogni preferito di esempio porta a qualcosa.
(function checkFavourites() {
  const kept = favouritesNow;
  favouritesNow = MOCK_FAVOURITES;
  if (favourites().length !== MOCK_FAVOURITES.length) console.error("data/favourites.js: un preferito non porta a niente");
  favouritesNow = kept;
})();
