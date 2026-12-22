/* Related services — gli altri servizi di mobilità che la Home tiene a portata, con lo
   stato che li rende utili adesso e non in astratto: quante bici ci sono, quali parcheggi
   sono pieni, da che ora valgono le linee notturne.

   `state` è la riga che cambia nel tempo; `note` è quella che non cambia.
   Valori inventati ma plausibili, come chiede foundation.md §4. */

const MOCK_RELATED_SERVICES = [
  {
    id: "bikemi",
    name: "Bici",
    state: "14 bici e 6 elettriche in piazza Cinque Giornate",
    note: "Stazione BikeMi a 200 metri."
  },
  {
    id: "parcheggi",
    name: "Parcheggi di interscambio",
    state: "Famagosta al completo · Lampugnano 60 posti liberi",
    note: "Lasci l'auto e prosegui in metropolitana."
  },
  {
    id: "linee-notturne",
    name: "Linee notturne",
    state: "Attive dalle 2:00 alle 6:00",
    note: "Di notte i bus NM sostituiscono le linee della metropolitana."
  }
];
