/* Validation attempts — what happens at the turnstile when the person presents the pass,
   and what the service learns from it.

   U13 (knowledge-base/specs/validation-outcome-signal.md) reacts to the outcome *as the
   service learns it*, so each record holds the outcome and how long it takes to arrive:
     `outcome`     → "read", "not-read", or null when the turnstile says nothing at all
     `afterMs`     → how long the service waits before it knows; realistic for a gate reader
     `passHeldBy`  → "service" when the pass is the one the service holds, "physical-card"
                     when it is an annual pass on a card. With a card the service learns
                     nothing, and U13 gives no outcome rather than a guessed one.

   One record per situation, because a state that no record produces cannot be seen
   (spec 00 R02). The two slow cases exist to exercise the 3-second bound: past it, "not
   yet known" becomes "not read", and an outcome arriving later does not undo that.

   The failures are frequent on record: "in fila c'è sempre qualcuno a cui non funziona il
   telefono o il pass" (field notes, TP26); "Il tornello convalida raramente l'abbonamento
   in app." (review 05/06/2026, features.md F20). */

const MOCK_VALIDATION_ATTEMPTS = [
  {
    id: "lettura-rapida",
    label: "Il tornello legge subito",
    passHeldBy: "service",
    outcome: "read",
    afterMs: 600
  },
  {
    id: "lettura-lenta",
    label: "Il tornello ci mette qualche secondo",
    passHeldBy: "service",
    outcome: "read",
    afterMs: 2200
  },
  {
    id: "non-letto",
    label: "Il tornello non legge il titolo",
    passHeldBy: "service",
    outcome: "not-read",
    afterMs: 1100
  },
  {
    // Choices made here: read but not registered counts as not read, because nothing was
    // registered. The person is not told a fourth thing.
    id: "letto-non-registrato",
    label: "Letto ma non registrato",
    passHeldBy: "service",
    outcome: "not-read",
    afterMs: 1400
  },
  {
    id: "nessuna-risposta",
    label: "Il tornello non risponde",
    passHeldBy: "service",
    outcome: null,
    afterMs: null
  },
  {
    id: "risposta-oltre-i-3-secondi",
    label: "Il tornello risponde dopo più di 3 secondi",
    passHeldBy: "service",
    outcome: "read",
    afterMs: 4200
  },
  {
    id: "tessera-fisica",
    label: "Abbonamento su tessera fisica",
    passHeldBy: "physical-card",
    outcome: null,
    afterMs: null
  }
];
