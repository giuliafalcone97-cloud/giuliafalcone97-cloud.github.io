/* Favourites — i preferiti con cui si apre il prototipo la prima volta; da lì in poi li tiene il
   browser (js/favourites.js). `kind` è stop | line | route; `id` è l'id della fermata, il nome
   della linea, o i punti del percorso uniti da "|" ("here" è la posizione attuale). Nessuna
   fermata è già salvata: così nella Home si vede quella che si usa di più. Dati di esempio. */

const MOCK_FAVOURITES = [
  { kind: "line", id: "M3" },
  { kind: "route", id: "Porta Romana|Centrale FS" }
];
