/* Travel passes — the tickets the person holds, shown at the gate. The first is the one last
   used at a gate: it is the one that comes forward (U10) and the first card in Viaggia.

   `kind: "carnet"` is the case the story is about: a ride has to be activated to get a
   ticket to show (RC, F16). `carnetSize` is how many rides a carnet holds, `carnetRidesLeft`
   how many are left when the prototype starts; what happens next is js/wallet.js's. A ride is
   valid for `rideMinutes` from its first validation.
   The subscription covers zones the carnet does not, so holding both makes sense. */

const MOCK_PASSES = [
  {
    id: "carnet",
    holder: "Marco Villa",
    kind: "carnet",
    type: "Carnet 10 viaggi",
    zones: "Mi1–Mi3",
    validUntil: "2027-03-31",
    code: "ATM-8831-4402-7719",
    carnetSize: 10,
    carnetRidesLeft: 7,
    rideMinutes: 90
  },
  {
    id: "mensile",
    holder: "Marco Villa",
    kind: "subscription",
    type: "Abbonamento mensile",
    zones: "Mi4–Mi6",
    validUntil: "2026-12-31",
    code: "ATM-2207-9154-0386"
  }
];
