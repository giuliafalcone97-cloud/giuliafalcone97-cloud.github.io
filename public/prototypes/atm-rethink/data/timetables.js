/* Timetables — l'orario programmato, uno per mezzo e per tipo di giorno. Dati di esempio, uguali
   per tutte le linee dello stesso mezzo. Un'ora ha i minuti dei passaggi (`at`) o ogni quanti
   minuti passa (`every`); le ore che mancano non hanno passaggi. `validFrom` è da quando vale.

   È l'orario previsto, non un tempo d'attesa: quello lo decide js/waiting-time.js. */

const MOCK_TIMETABLES = {
  validFrom: "07/09/2026",
  metro: {
    weekday: [{ from: 6, to: 6, every: 6 }, { from: 7, to: 9, every: 3 }, { from: 10, to: 16, every: 4 }, { from: 17, to: 19, every: 3 }, { from: 20, to: 22, every: 8 }, { from: 23, to: 23, every: 12 }, { from: 0, to: 0, at: ["04", "16"] }],
    saturday: [{ from: 6, to: 6, every: 8 }, { from: 7, to: 20, every: 5 }, { from: 21, to: 23, every: 10 }, { from: 0, to: 0, at: ["04", "18"] }],
    holiday: [{ from: 6, to: 8, every: 10 }, { from: 9, to: 20, every: 7 }, { from: 21, to: 23, every: 12 }, { from: 0, to: 0, at: ["04", "18"] }]
  },
  tram: {
    weekday: [{ from: 5, to: 5, at: ["19", "34", "45", "56"] }, { from: 6, to: 6, at: ["05", "14", "23", "31", "39", "47", "54"] }, { from: 7, to: 9, every: 7 }, { from: 10, to: 19, every: 9 }, { from: 20, to: 20, at: ["09", "22", "37", "52"] }, { from: 21, to: 23, every: 20 }, { from: 0, to: 0, at: ["22", "46"] }],
    saturday: [{ from: 5, to: 6, every: 15 }, { from: 7, to: 20, every: 11 }, { from: 21, to: 23, every: 20 }, { from: 0, to: 0, at: ["22"] }],
    holiday: [{ from: 6, to: 8, every: 20 }, { from: 9, to: 20, every: 14 }, { from: 21, to: 23, every: 24 }, { from: 0, to: 0, at: ["22"] }]
  },
  bus: {
    weekday: [{ from: 5, to: 5, at: ["25", "43", "58"] }, { from: 6, to: 9, every: 8 }, { from: 10, to: 16, every: 11 }, { from: 17, to: 19, every: 9 }, { from: 20, to: 22, every: 20 }, { from: 23, to: 23, at: ["05", "35"] }],
    saturday: [{ from: 6, to: 8, every: 18 }, { from: 9, to: 20, every: 14 }, { from: 21, to: 22, every: 24 }],
    holiday: [{ from: 7, to: 9, every: 25 }, { from: 10, to: 20, every: 18 }, { from: 21, to: 22, at: ["10", "40"] }]
  }
};
