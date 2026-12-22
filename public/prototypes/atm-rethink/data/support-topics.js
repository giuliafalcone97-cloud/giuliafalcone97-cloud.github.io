/* Support topics — l'aiuto che apre "Serve aiuto?" dalla Home (html/help.html), con il modo
   concreto di ottenerlo: un recapito, un orario, un luogo. Non sono voci di menu che portano
   altrove, perché il prototipo non disegna le schermate di assistenza: sono righe che si
   leggono e bastano.

   Valori inventati ma plausibili, come chiede foundation.md §4. */

const MOCK_SUPPORT_TOPICS = [
  {
    id: "assistenza",
    title: "Assistenza e supporto",
    note: "Numero verde 02 48 607 607, tutti i giorni dalle 7:30 alle 19:30."
  },
  {
    id: "accessibilita",
    title: "Guide e accessibilità",
    note: "Ascensori, pedane e come viaggiare con carrozzina, passeggino o bici."
  },
  {
    id: "atm-point",
    title: "Appuntamento ATM Point",
    note: "Duomo, Cadorna, Centrale e Garibaldi. Prenoti il giorno e l'ora."
  }
];
