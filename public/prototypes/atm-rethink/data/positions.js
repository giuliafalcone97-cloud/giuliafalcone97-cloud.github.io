/* Positions — where the person is, as an input to the first view. How a real service
   would know it is not part of the spec (permission requests are phase 2), so the
   prototype carries a handful of plausible positions and lets you switch between them.
   Each one produces a different branch of the first view. */

const MOCK_POSITIONS = [
  {
    id: "cinque-giornate",
    label: "Alla fermata di Piazza Cinque Giornate",
    coords: { lat: 45.4625, lon: 9.2060 }
  },
  {
    id: "verso-porta-romana",
    label: "In arrivo alla stazione di Porta Romana",
    coords: { lat: 45.4503, lon: 9.2038 }
  },
  {
    id: "lodi-tram",
    label: "Al tram di Lodi T.I.B.B. (fermata usata due volte)",
    coords: { lat: 45.4487, lon: 9.2133 }
  },
  {
    id: "tortona",
    label: "In via Tortona, lontano dalle tue fermate",
    coords: { lat: 45.4510, lon: 9.1680 }
  }
];
