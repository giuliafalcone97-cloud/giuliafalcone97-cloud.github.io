/* Il portafoglio: quante corse restano del carnet, se ce n'è una attivata e fino a quando vale.
   Nessuna UI. Lo leggono Home, Viaggia e il titolo che viene avanti, così dicono lo stesso
   numero. Vale finché la scheda del browser resta aperta: a ogni prova si riparte da capo.

   Una corsa si attiva, si può annullare per pochi secondi finché il tornello non l'ha letta,
   e dalla prima convalida vale per i minuti del carnet; poi passa fra quelle scadute. */

const WALLET_KEY = "atm-prototype-wallet";
const UNDO_MS = 6000;
const CARNET = MOCK_PASSES.find((p) => p.kind === "carnet");
let walletNow;

function readWallet() {
  walletNow = { rides: CARNET.carnetRidesLeft, active: false };
  try {
    const kept = JSON.parse(sessionStorage.getItem(WALLET_KEY));
    if (Number.isInteger(kept?.rides) && kept.rides >= 0) walletNow = kept;
  } catch { /* Senza memoria del browser si parte dai dati di esempio. */ }
}
readWallet();

function keepWallet(next) {
  walletNow = next;
  try {
    sessionStorage.setItem(WALLET_KEY, JSON.stringify(walletNow));
  } catch { /* Vale finché la pagina è aperta. */ }
  dispatchEvent(new CustomEvent("wallet"));
}

/* Le regole, come funzioni di uno stato e di un'ora. */
const endOf = (wallet) => (wallet.validatedAt ? wallet.validatedAt + CARNET.rideMinutes * 60000 : null);
const activeAt = (wallet, now) => wallet.active === true && !(wallet.validatedAt && endOf(wallet) <= now);
const undoLeft = (wallet, now) =>
  activeAt(wallet, now) && !wallet.validatedAt ? Math.max(0, (wallet.activatedAt || 0) + UNDO_MS - now) : 0;

/* Finita la corsa, di lei resta l'ora della convalida fra quelle scadute. */
function afterEnding(wallet, now) {
  if (!wallet.validatedAt || activeAt(wallet, now)) return wallet;
  return { rides: wallet.rides, active: false, used: [wallet.validatedAt, ...(wallet.used || [])] };
}

/* Una corsa già attivata è quella di questo viaggio: chiederla di nuovo non ne consuma un'altra. */
function afterActivating(wallet, now) {
  const free = afterEnding(wallet, now);
  return activeAt(free, now) || free.rides === 0 ? free : { ...free, rides: free.rides - 1, active: true, activatedAt: now };
}

function afterUndo(wallet, now) {
  return undoLeft(wallet, now) > 0 ? { ...wallet, rides: wallet.rides + 1, active: false } : wallet;
}

/* Conta la prima convalida: le altre, nello stesso viaggio, non allungano la corsa. */
function afterValidating(wallet, now) {
  return activeAt(wallet, now) && !wallet.validatedAt ? { ...wallet, validatedAt: now } : wallet;
}

const ridesLeft = () => walletNow.rides;
const rideActive = () => activeAt(walletNow, Date.now());
const rideEnds = () => (rideActive() ? endOf(walletNow) : null);
const rideUndoLeft = () => undoLeft(walletNow, Date.now());
const usedRides = () => walletNow.used || [];
const activateRide = () => keepWallet(afterActivating(walletNow, Date.now()));
const undoRide = () => keepWallet(afterUndo(walletNow, Date.now()));
const validateRide = () => keepWallet(afterValidating(walletNow, Date.now()));

/* "Corsa attivata", o fino a che ora vale una volta letta al tornello. */
function rideWords() {
  const ends = rideEnds();
  return ends
    ? `Corsa valida fino alle ${new Date(ends).toLocaleTimeString("it", { hour: "2-digit", minute: "2-digit" })}`
    : "Corsa attivata per questo viaggio";
}

/* I comandi del prototipo: quante corse ci sono, con nessuna attivata e nessuna appena usata. */
function setRides(rides) {
  keepWallet({ rides, active: false });
}

/* Passa tutto il tempo della corsa convalidata. */
function endRide() {
  if (rideEnds()) keepWallet(afterEnding({ ...walletNow, validatedAt: walletNow.validatedAt - CARNET.rideMinutes * 60000 }, Date.now()));
}

/* Se il codice è lì da leggere: quello di un abbonamento sempre, quello del carnet a corsa attivata. */
function readyToShow(pass) {
  return pass.kind !== "carnet" || rideActive();
}

// Tornando indietro col browser la pagina può essere quella di prima, con il numero vecchio.
addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  readWallet();
  walletNow = afterEnding(walletNow, Date.now());
  dispatchEvent(new CustomEvent("wallet"));
});

// Quando la corsa finisce, le schermate aperte lo dicono da sole.
let rideClock;
function watchRide() {
  clearTimeout(rideClock);
  const ends = rideEnds();
  if (ends) rideClock = setTimeout(() => keepWallet(afterEnding(walletNow, Date.now())), ends - Date.now() + 50);
}
addEventListener("wallet", watchRide);
walletNow = afterEnding(walletNow, Date.now());
watchRide();

// Verifica: una corsa si consuma una volta sola, si annulla solo in tempo e prima del tornello,
// e vale dalla prima convalida per i minuti che deve.
(function checkWallet() {
  const bad = [];
  const is = (ok, what) => { if (!ok) bad.push(what); };
  const on = afterActivating({ rides: 2, active: false }, 1000);
  is(on.rides === 1 && activeAt(on, 1000) && afterActivating(on, 2000).rides === 1, "attivare consuma più di una corsa");
  is(!afterActivating({ rides: 0, active: false }, 1000).active, "si attiva una corsa che non c'è");
  is(afterUndo(on, 1000 + UNDO_MS - 1).rides === 2, "non si annulla in tempo");
  is(afterUndo(on, 1000 + UNDO_MS) === on, "si annulla fuori tempo");
  const read = afterValidating(on, 2000);
  is(afterUndo(read, 2500) === read, "si annulla una corsa già letta");
  is(afterValidating(read, 9000) === read, "una seconda convalida allunga la corsa");
  const end = 2000 + CARNET.rideMinutes * 60000;
  is(activeAt(read, end - 1) && !activeAt(read, end), "la corsa non finisce quando deve");
  is(afterActivating(read, end).rides === 0, "finita una corsa non se ne attiva un'altra");
  is(afterEnding(read, end).used?.[0] === 2000 && !afterEnding(read, end).active, "la corsa finita non passa fra le scadute");
  is(afterActivating(read, end).used?.length === 1 && afterEnding(read, end - 1) === read, "la corsa finita si perde o passa prima del tempo");
  if (bad.length) console.error("wallet:", bad.join(" · "));
  if (typeof MOCK_USED_TICKETS !== "undefined" && MOCK_USED_TICKETS.length !== CARNET.carnetSize - CARNET.carnetRidesLeft) {
    console.error("data/used-tickets.js: le corse usate e quelle rimaste non fanno un carnet");
  }
})();
