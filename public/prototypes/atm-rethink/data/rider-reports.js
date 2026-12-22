/* Rider reports — quello che hanno segnalato le altre persone alla fermata, nei due momenti in
   cui il servizio ammette di non sapere: se il mezzo è appena passato, e quanto è pieno.

   Finché non esiste un servizio che le raccoglie, queste sono le segnalazioni finte che fanno da
   "gli altri" (specs/service-asks-the-person.md, U18). `minutesAgo` invece di una data, come in
   data/commuter-profile.js, così il finto non invecchia: la finestra della spec è mezz'ora, e
   oltre quella una segnalazione non si mostra più.

   `answer` usa le stesse parole del componente: yes/no per "è appena passato",
   calm/crowded/uneasy per "com'è a bordo". Il verso conta: la stessa linea nell'altro senso è
   un'altra domanda. */

const MOCK_RIDER_REPORTS = [
  /* La 9 verso Porta Genova a Porta Romana: è la linea di cui l'app non sa dire il tempo
     (U05), ed è lì che la domanda compare. Tre persone concordi, l'ultima da poco. */
  { kind: "passed", line: "9", destination: "Porta Genova FS", answer: "yes", minutesAgo: 2 },
  { kind: "passed", line: "9", destination: "Porta Genova FS", answer: "yes", minutesAgo: 6 },
  { kind: "passed", line: "9", destination: "Porta Genova FS", answer: "no", minutesAgo: 19 },
  /* La 9 verso Piazzale Lodi: l'orario annunciato è cresciuto, e chi è lì dice che non è
     ancora passato. Due segnalazioni: il minimo che la spec mostra. */
  { kind: "passed", line: "9", destination: "Piazzale Lodi", answer: "no", minutesAgo: 4 },
  { kind: "passed", line: "9", destination: "Piazzale Lodi", answer: "no", minutesAgo: 11 },
  /* Una sola segnalazione sulla M3: sotto la soglia, non si mostra. Serve a far vedere che la
     soglia esiste. */
  { kind: "passed", line: "M3", destination: "Comasina", answer: "yes", minutesAgo: 3 },
  /* Com'è a bordo: il tram delle 8 del mattino, pieno ma senza problemi. */
  { kind: "onboard", line: "9", destination: "Porta Genova FS", answer: "crowded", minutesAgo: 5 },
  { kind: "onboard", line: "9", destination: "Porta Genova FS", answer: "crowded", minutesAgo: 9 },
  { kind: "onboard", line: "9", destination: "Porta Genova FS", answer: "calm", minutesAgo: 24 }
];
