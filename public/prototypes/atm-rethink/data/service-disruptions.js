/* Service disruptions — what is going wrong on a stop or a line, with the cause and the
   extent the notice has to carry (U08), and the lines and stops it covers, which decide
   where it is shown (U09).

   `cause: null` is a disruption whose cause is not known yet: the notice appears anyway
   and says so, instead of being withheld or reduced to a status word.
   `extentComplete: false` is an extent known only in part: the notice says what is known
   and that the rest is not.
   `more` is what the notice adds to help decide: when the service is still regular, how
   often it passes instead, what to take in its place. Optional: where it is missing the
   notice says nothing more.
   `inForce: false` is a disruption that has ended: no notice outlives it, so it is never
   shown. Nothing here says how long a disruption will last: ATM publishes no expected
   duration, so no notice states one. */

const MOCK_DISRUPTIONS = [
  {
    id: "sciopero-12-novembre",
    inForce: true,
    // Uno sciopero pesa più di un cantiere o di una linea ferma: il suo avviso si fa notare
    // di più fra gli altri (18/12/2026).
    kind: "sciopero",
    cause: "Sciopero del personale, dalle 18:00 alle 22:00",
    whatHappens: "Alcune corse potrebbero essere cancellate",
    more: "Prima delle 18:00 e dopo le 22:00 il servizio è regolare.",
    lines: ["M3", "9"],
    stopIds: ["porta-romana", "lodi-tibb", "piazza-cinque-giornate"],
    extentComplete: true
  },
  {
    id: "cantiere-viale-montenero",
    inForce: true,
    cause: "Cantiere in viale Monte Nero",
    whatHappens: "Passano meno spesso del solito",
    more: "Ogni 15 minuti invece che ogni 8.",
    lines: ["9", "12"],
    stopIds: ["piazza-cinque-giornate"],
    extentComplete: true
  },
  {
    id: "blocco-77-porta-romana",
    inForce: true,
    cause: null,
    whatHappens: "La linea è ferma",
    more: "Al posto del 77 puoi prendere la M3 a Porta Romana.",
    lines: ["77"],
    stopIds: ["porta-romana"],
    extentComplete: false
  },
  {
    id: "deviazione-16-finita",
    inForce: false,
    cause: "Manifestazione in piazzale Lodi",
    whatHappens: "Il tram era deviato",
    lines: ["16"],
    stopIds: ["lodi-tibb"],
    extentComplete: true
  }
];
