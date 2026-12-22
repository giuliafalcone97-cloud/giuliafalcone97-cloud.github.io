/* Commuter profile — the person using the prototype, and the stops and lines they have
   used, each use with how long ago it happened. Feeds the context-aware first view:
   which stop opens first (U03) and which line comes first among its arrivals.

   `minutesAgo` instead of a date so the mock never goes stale: the spec's window is
   "the last 30 days" and its tie-break is "most recently used", both of which this
   carries. Porta Romana is the daily commute, Piazza Cinque Giornate a second habit,
   Lodi T.I.B.B. two uses only — below the threshold that makes a stop usual. */

const MOCK_PROFILE = {
  name: "Anna Riva",
  // Il recapito di chi usa il prototipo: precompila il campo di "paga per chi è con te",
  // così il biglietto arriva di default sul suo stesso telefono, da mostrare di persona a chi
  // non ha l'app (owner, 18/12/2026).
  phone: "+39 348 502 1174",
  uses: [
    { stopId: "porta-romana", line: "M3", minutesAgo: 960 },
    { stopId: "porta-romana", line: "M3", minutesAgo: 2400 },
    { stopId: "porta-romana", line: "M3", minutesAgo: 3840 },
    { stopId: "porta-romana", line: "M3", minutesAgo: 5280 },
    { stopId: "porta-romana", line: "M3", minutesAgo: 11040 },
    { stopId: "porta-romana", line: "9", minutesAgo: 7200 },
    { stopId: "piazza-cinque-giornate", line: "9", minutesAgo: 1440 },
    { stopId: "piazza-cinque-giornate", line: "9", minutesAgo: 4320 },
    { stopId: "piazza-cinque-giornate", line: "9", minutesAgo: 10080 },
    { stopId: "piazza-cinque-giornate", line: "73", minutesAgo: 20160 },
    { stopId: "lodi-tibb", line: "M3", minutesAgo: 8640 },
    { stopId: "lodi-tibb", line: "M3", minutesAgo: 25920 },
    { stopId: "porta-romana", line: "M3", minutesAgo: 61200 }
  ]
};
