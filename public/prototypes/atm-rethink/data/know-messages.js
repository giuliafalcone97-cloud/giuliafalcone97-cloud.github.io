/* Know messages — le "Cose da sapere" della Home: quello che il servizio sa in anticipo e che
   può cambiare se e quando partire. Non sono i disservizi in corso, che stanno in
   data/service-disruptions.js. Dal più vicino nel tempo. `lines` sono le linee che riguarda,
   vuoto se riguarda tutte. Dati di esempio. */

const MOCK_KNOW_MESSAGES = [
  {
    id: "concerto-12-dicembre",
    kind: "event",
    title: "Concerto a San Siro sabato 12 dicembre",
    text: "A fine concerto la M5 passa più spesso fino all'una di notte.",
    lines: ["M5"]
  },
  {
    id: "sciopero-18-dicembre",
    kind: "strike",
    title: "Possibile sciopero venerdì 18 dicembre",
    text: "Le corse potrebbero mancare dalle 8:45 alle 15:00 e dalle 18:00 a fine servizio.",
    lines: []
  },
  {
    id: "orari-feste",
    kind: "more",
    title: "Orari delle feste",
    text: "Il 24 e il 31 dicembre le metro chiudono prima del solito.",
    lines: []
  }
];
