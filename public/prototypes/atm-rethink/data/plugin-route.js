/* Plugin route — il percorso come lo propone un'app di percorso generica, dentro cui si
   innesta il livello di ATM (html/plugin.html).

   L'ospite è finto e non ha marchio: sta per Google Maps, Moovit o Citymapper, le app che
   nelle interviste le persone usano già per il tragitto (touchpoints.md TP2: "Di solito
   Google Maps", "utilizzo sempre l'app Moovit"). Nessun nome, nessun logo, nessun colore
   di nessuna delle tre: qui conta che l'ospite non è ATM, non quale sia.

   `hostMinutes` è il numero che l'ospite mostra da solo: quello grezzo del feed, lo stesso
   che sta in data/stops-and-arrivals.js. È il confronto di tutta la pagina, quindi non è
   scritto a mano due volte — il controllo in fondo a js/components/plugin-route/plugin-route.js
   fallisce se i due si separano.

   `needsTicket` segna la tratta per cui serve un titolo di viaggio: è la parte che un plug-in
   non può servire, perché la convalida è dell'azienda. */

const MOCK_PLUGIN_ROUTE = {
  host: { name: "Percorsi", note: "app di percorso, esempio senza marchio" },
  from: "Via Lazzaro Papi",
  to: "Porta Genova FS",
  departAt: "09:24",
  arriveAt: "09:44",
  minutes: 20,
  legs: [
    { kind: "walk", minutes: 2, text: "Fino alla fermata di Porta Romana" },
    {
      kind: "ride",
      stopId: "porta-romana",
      line: "9",
      mode: "tram",
      destination: "Porta Genova FS",
      getOff: "Porta Genova FS",
      stops: 5,
      minutes: 15,
      hostMinutes: 8,
      needsTicket: true
    },
    { kind: "walk", minutes: 3, text: "Fino a destinazione" }
  ]
};
