/* Network lines — le linee della rete ATM che il prototipo conosce *come rete*, e non
   perché passano da una delle sue tre fermate: le cinque linee della metropolitana, con i
   loro capolinea. Serve alla scheda Metro della Home e all'elenco della scheda Linee, che
   altrimenti conoscerebbero la sola M3 — l'unica metropolitana che tocca le fermate di
   data/stops-and-arrivals.js.

   I capolinea sono quelli letti nell'app ATM il 01/12/2026
   (app-as-is/mac-2026-12-01/linee-elenco-metro). Dalla webapp open source
   https://github.com/moebiusmania/atmmi-info-ui (MIT) viene una sola informazione: che
   l'API di GiroMilano dichiara lo stato per direzione e non per linea.

   Questa distinzione il prototipo non la modella: i suoi disservizi
   (data/service-disruptions.js) riguardano una linea intera. `directions` tiene quindi solo
   le etichette delle due direzioni, e lo stato resta uno per linea, calcolato dai
   disservizi in corso. Se servisse lo stato per direzione, è qui che va aggiunto.

   Nessuno stato è scritto in questo file: un dato che esiste in due posti è un dato che
   prima o poi dice due cose diverse. */

const MOCK_NETWORK_LINES = [
  {
    line: "M1",
    mode: "metro",
    name: "Linea 1",
    directions: ["Sesto FS", "Rho Fieramilano/Bisceglie"]
  },
  {
    line: "M2",
    mode: "metro",
    name: "Linea 2",
    directions: ["P.za Abbiategrasso/Assago Forum", "Gessate/Cologno Nord"]
  },
  {
    line: "M3",
    mode: "metro",
    name: "Linea 3",
    directions: ["San Donato", "Comasina"]
  },
  {
    line: "M4",
    mode: "metro",
    name: "Linea 4",
    directions: ["Linate Aeroporto", "San Cristoforo"]
  },
  {
    line: "M5",
    mode: "metro",
    name: "Linea 5",
    directions: ["Bignami", "San Siro Stadio"]
  }
];
