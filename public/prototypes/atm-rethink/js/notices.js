/* Gli avvisi della campanella: i disservizi in corso e le cose da sapere, e quali si sono già
   visti. Nessuna UI. Visti si diventa aprendo l'elenco (html/notices.html), e vale finché la
   scheda del browser resta aperta: a ogni prova si riparte da capo. */

const NOTICES_KEY = "atm-prototype-notices-read";

function allNotices() {
  return {
    now: MOCK_DISRUPTIONS.filter((d) => d.inForce),
    know: MOCK_KNOW_MESSAGES
  };
}

function readNotices() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(NOTICES_KEY));
    return Array.isArray(kept) ? kept : [];
  } catch {
    return [];
  }
}

function unreadNotices() {
  const read = readNotices();
  const { now, know } = allNotices();
  return [...now, ...know].filter((n) => !read.includes(n.id));
}

function markNoticesRead() {
  const { now, know } = allNotices();
  try {
    sessionStorage.setItem(NOTICES_KEY, JSON.stringify([...now, ...know].map((n) => n.id)));
  } catch { /* Senza memoria del browser restano nuovi. */ }
}

/* Le linee di chi usa l'app: quelle che prende di solito e quelle che ha salvato. */
function myLines() {
  const usual = MOCK_STOPS.map((s) => usualLineAt(MOCK_PROFILE, s.id)).filter(Boolean);
  const saved = favourites().filter((f) => f.kind === "line").map((f) => f.id);
  return [...new Set([...usual, ...saved])];
}

/* Prima quello che tocca le proprie linee; per il resto l'ordine non cambia. */
function mineFirst(disruptions) {
  const mine = myLines();
  const touches = (d) => d.lines.some((l) => mine.includes(l));
  return [...disruptions].sort((a, b) => touches(b) - touches(a));
}
