/* Used tickets — what "Biglietti scaduti" lists: the rides of the current carnet already
   travelled, the most recent first. `daysAgo` instead of a date so the mock never goes stale. */

const MOCK_USED_TICKETS = [
  { type: "Corsa del Carnet 10 viaggi", where: "Porta Romana M3", daysAgo: 1, at: "08:12" },
  { type: "Corsa del Carnet 10 viaggi", where: "Duomo M3", daysAgo: 2, at: "18:37" },
  { type: "Corsa del Carnet 10 viaggi", where: "Porta Romana M3", daysAgo: 2, at: "08:09" }
];
