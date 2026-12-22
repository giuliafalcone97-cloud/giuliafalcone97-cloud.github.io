/* Stops and arrivals — the Milan stops the prototype can show, with the lines that serve
   each stop and what the service knows about their next arrivals.

   Each stop carries its coordinates and the code written on its stop sign: a stop is
   reached by its name, by how near it is, or by that code (U01), and the distance also
   decides the first view (U03).

   A line carries the INPUTS of knowledge-base/specs/waiting-time-reliability-states.md,
   never a state: which of the three states a line is in is decided by js/waiting-time.js
   from these fields, and changing one of them changes what the screen shows.

     minutes                     the time the service has for the next arrival, or null
     then                        the two arrivals behind it, only where the service has
                                 them; a line that has only the next one carries no `then`,
                                 and the absence of the others is never stated
     valueArrivedSecondsAgo      when THIS value first arrived (U07). The same value
                                 arriving again does not reset it: that is why the field is
                                 not called "updated".
     dataReliability             "reliable" | "unreliable" | null. null means the data
                                 declares none, which rule 1 treats as not reliable.
     announcedMinutesHistory     the announced times, oldest first → rule 3
     vehicleArrived              whether the vehicle whose time was announced has arrived
     accessible                  se il mezzo in arrivo è accessibile a chi viaggia in
                                 carrozzina. L'app ATM lo dichiara su ogni riga di arrivo
                                 (app-as-is/…-information-architecture.md): pedana e posto
                                 dedicato. Dove manca il campo, il servizio non lo sa e la
                                 riga non dice niente — non è un "no".
     update                      new information arrived carrying no usable time (U04):
                                 { known, forSeconds, lastMinutes, lastMinutesArrivedSecondsAgo }
                                 lastMinutes null = no number was ever available for it.
*/

const MOCK_STOPS = [
  {
    id: "porta-romana",
    code: "15372",
    coords: { lat: 45.4499, lon: 9.2045 },
    name: "Porta Romana",
    place: "Piazza Medaglie d'Oro, Milano",
    lines: [
      { accessible: true, line: "M3", mode: "metro", destination: "Comasina", minutes: 3, then: [7, 12],
        valueArrivedSecondsAgo: 12, dataReliability: "reliable", announcedMinutesHistory: [6, 5, 4, 3], vehicleArrived: false },
      { accessible: true, line: "M3", mode: "metro", destination: "San Donato", minutes: 6, then: [11, 17],
        valueArrivedSecondsAgo: 12, dataReliability: "reliable", announcedMinutesHistory: [9, 8, 7, 6], vehicleArrived: false },
      // F6's own circumstance, and the main check of the spec: the announced time has grown
      // in three updates in a row while the tram has not arrived. The 8 minutes are in the
      // data and must not reach the screen.
      { accessible: false, line: "9", mode: "tram", destination: "Porta Genova FS", minutes: 8, then: [16, 24],
        valueArrivedSecondsAgo: 20, dataReliability: "reliable", announcedMinutesHistory: [2, 4, 6, 8], vehicleArrived: false },
      // Update in progress, with a number behind it: U04 says what is known and how old the
      // last number was.
      { accessible: true, line: "77", mode: "bus", destination: "Piazzale Lodi", minutes: null,
        valueArrivedSecondsAgo: 150, dataReliability: "reliable", announcedMinutesHistory: [7], vehicleArrived: false,
        update: { known: "La corsa è partita dal capolinea", forSeconds: 35, lastMinutes: 7, lastMinutesArrivedSecondsAgo: 150 } },
      // Rule 1: the data declares no reliability at all.
      { accessible: true, line: "90", mode: "bus", destination: "Lotto", minutes: 14,
        valueArrivedSecondsAgo: 25, dataReliability: null, announcedMinutesHistory: [14], vehicleArrived: false }
    ]
  },
  {
    id: "lodi-tibb",
    code: "15486",
    coords: { lat: 45.4487, lon: 9.2133 },
    name: "Lodi T.I.B.B.",
    place: "Piazzale Lodi, Milano",
    lines: [
      { accessible: true, line: "M3", mode: "metro", destination: "Comasina", minutes: 2, then: [6, 11],
        valueArrivedSecondsAgo: 20, dataReliability: "reliable", announcedMinutesHistory: [5, 4, 3, 2], vehicleArrived: false },
      // Rule 2: nothing new for four minutes. The 11 minutes must not reach the screen.
      { accessible: false, line: "16", mode: "tram", destination: "San Siro Stadio", minutes: 11,
        valueArrivedSecondsAgo: 240, dataReliability: "reliable", announcedMinutesHistory: [12, 11], vehicleArrived: false },
      // Older than 60 seconds and inside the 2 minutes: the number stays, with the second
      // of U06's two words.
      { accessible: true, line: "84", mode: "bus", destination: "Quartiere Adriano", minutes: 5, then: [14, 26],
        valueArrivedSecondsAgo: 75, dataReliability: "reliable", announcedMinutesHistory: [8, 7, 6, 5], vehicleArrived: false }
    ]
  },
  {
    id: "piazza-cinque-giornate",
    code: "12907",
    coords: { lat: 45.4625, lon: 9.2060 },
    name: "Piazza Cinque Giornate",
    place: "Piazza Cinque Giornate, Milano",
    lines: [
      { accessible: true, line: "9", mode: "tram", destination: "Centrale FS", minutes: 4, then: [10, 17],
        valueArrivedSecondsAgo: 30, dataReliability: "reliable", announcedMinutesHistory: [7, 6, 5, 4], vehicleArrived: false },
      // Tutte le linee della fermata hanno i loro passaggi, così ogni pillola apre le sue righe
      // (owner, 09/12/2026). I casi senza un tempo — U04, U05 — si vedono a Porta Romana.
      { accessible: true, line: "12", mode: "tram", destination: "Roserio", minutes: 6, then: [14, 22],
        valueArrivedSecondsAgo: 20, dataReliability: "reliable", announcedMinutesHistory: [8, 7, 6], vehicleArrived: false },
      { accessible: true, line: "73", mode: "bus", destination: "Linate Aeroporto", minutes: 9, then: [21, 33],
        valueArrivedSecondsAgo: 95, dataReliability: "reliable", announcedMinutesHistory: [11, 10, 9], vehicleArrived: false },
      { accessible: false, line: "27", mode: "tram", destination: "Viale Ungheria", minutes: 11, then: [23, 35],
        valueArrivedSecondsAgo: 40, dataReliability: "reliable", announcedMinutesHistory: [13, 12, 11], vehicleArrived: false }
    ]
  }
];
