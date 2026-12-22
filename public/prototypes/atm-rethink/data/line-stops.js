/* Line stops — le fermate di ogni linea da un capolinea all'altro, con i minuti di viaggio dal
   primo. Dati di esempio: i nomi sono plausibili, molte fermate mancano e i minuti sono
   inventati. Le linee della metropolitana vanno nell'ordine di `directions` in
   data/network-lines.js.

   `at` è dove sta la fermata nella città disegnata, in metri dal centro
   (data/map-drawing.js): serve solo dove il disegno non la conosce già o la mette altrove.
   `name` è scritto come in data/stops-and-arrivals.js, dove la fermata c'è anche lì. */

const MOCK_LINE_STOPS = {
  M1: [
    { name: "Sesto FS", minutes: 0, at: [2900, 3900] }, { name: "Loreto", minutes: 12, at: [2050, 2200] }, { name: "Lima", minutes: 14, at: [1600, 1680] },
    { name: "Porta Venezia", minutes: 16 }, { name: "San Babila", minutes: 19, at: [620, 330] }, { name: "Duomo", minutes: 21 },
    { name: "Cadorna FN", minutes: 24, at: [-750, 330] }, { name: "Pagano", minutes: 27, at: [-1900, 480] },
    { name: "Lotto", minutes: 33, at: [-3000, 900] }, { name: "Rho Fieramilano", minutes: 47, at: [-4300, 2600] }
  ],
  M2: [
    { name: "P.za Abbiategrasso", minutes: 0, at: [-700, -4100] }, { name: "Romolo", minutes: 4 }, { name: "Porta Genova FS", minutes: 6 },
    { name: "Cadorna FN", minutes: 11 }, { name: "Garibaldi FS", minutes: 15, at: [-330, 1780] }, { name: "Centrale FS", minutes: 18 },
    { name: "Loreto", minutes: 21 }, { name: "Lambrate FS", minutes: 25, at: [3500, 1900] }, { name: "Cologno Nord", minutes: 40, at: [4300, 3800] }
  ],
  M3: [
    { name: "San Donato", minutes: 0 }, { name: "Corvetto", minutes: 4 }, { name: "Brenta", minutes: 6 }, { name: "Lodi T.I.B.B.", minutes: 8 },
    { name: "Porta Romana", minutes: 10 }, { name: "Crocetta", minutes: 11 }, { name: "Missori", minutes: 13 }, { name: "Duomo", minutes: 15 },
    { name: "Turati", minutes: 18, at: [480, 850] }, { name: "Repubblica", minutes: 19 }, { name: "Centrale FS", minutes: 21 },
    { name: "Zara", minutes: 25, at: [350, 2900] }, { name: "Maciachini", minutes: 27, at: [-250, 3300] }, { name: "Comasina", minutes: 35, at: [-1500, 4300] }
  ],
  M4: [
    { name: "Linate Aeroporto", minutes: 0 }, { name: "Forlanini", minutes: 4 }, { name: "Dateo", minutes: 8, at: [1960, -225] }, { name: "Tricolore", minutes: 10, at: [1330, 130] },
    { name: "San Babila", minutes: 12 }, { name: "Vetra", minutes: 16, at: [-250, -620] }, { name: "Coni Zugna", minutes: 20, at: [-1150, -950] },
    { name: "San Cristoforo", minutes: 26, at: [-2600, -2300] }
  ],
  M5: [
    { name: "Bignami", minutes: 0, at: [900, 4300] }, { name: "Zara", minutes: 8 }, { name: "Isola", minutes: 10, at: [-40, 2300] }, { name: "Garibaldi FS", minutes: 11 },
    { name: "Monumentale", minutes: 13, at: [-900, 1950] }, { name: "Domodossola", minutes: 16, at: [-2000, 1500] }, { name: "Lotto", minutes: 20 },
    { name: "San Siro Stadio", minutes: 26, at: [-4200, 600] }
  ],
  "9": [
    { name: "Porta Genova FS", minutes: 0 }, { name: "Porta Ticinese", minutes: 4 }, { name: "Porta Lodovica", minutes: 7 }, { name: "Ripamonti", minutes: 10 },
    { name: "Sabotino", minutes: 13 }, { name: "Porta Romana", minutes: 15 }, { name: "Piazza Cinque Giornate", minutes: 21 }, { name: "Premuda", minutes: 23 },
    { name: "Piave", minutes: 25 }, { name: "Porta Venezia", minutes: 28 }, { name: "Repubblica", minutes: 32 }, { name: "Centrale FS", minutes: 35 }
  ],
  "12": [
    { name: "Molise", minutes: 0, at: [2700, -900] }, { name: "Piazza Cinque Giornate", minutes: 6 }, { name: "Tribunale", minutes: 8 }, { name: "Larga", minutes: 11 },
    { name: "Duomo", minutes: 13 }, { name: "Monumentale", minutes: 21 }, { name: "Roserio", minutes: 35, at: [-3400, 4200] }
  ],
  "16": [
    { name: "Monte Velino", minutes: 0, at: [2700, -1500] }, { name: "Lodi T.I.B.B.", minutes: 5 }, { name: "Toscana", minutes: 9 }, { name: "Tibaldi", minutes: 14 },
    { name: "Romolo", minutes: 19 }, { name: "Bolivar", minutes: 25 }, { name: "San Siro Stadio", minutes: 33 }
  ],
  "27": [
    { name: "Duomo", minutes: 0 }, { name: "Larga", minutes: 2 }, { name: "Tribunale", minutes: 5 }, { name: "Piazza Cinque Giornate", minutes: 7 }, { name: "Dateo", minutes: 10 },
    { name: "Mugello", minutes: 16 }, { name: "Ungheria", minutes: 22 }, { name: "Viale Ungheria", minutes: 25 }
  ],
  "73": [
    { name: "Duomo", minutes: 0 }, { name: "Larga", minutes: 2 }, { name: "Tribunale", minutes: 5 }, { name: "Piazza Cinque Giornate", minutes: 7 }, { name: "Dateo", minutes: 10 },
    { name: "Corsica", minutes: 14 }, { name: "Forlanini", minutes: 20 }, { name: "Linate Aeroporto", minutes: 29 }
  ],
  "77": [
    { name: "Poasco", minutes: 0, at: [1500, -4200] }, { name: "Vigentina", minutes: 15, at: [900, -2700] }, { name: "Porta Romana", minutes: 22 },
    { name: "Muratori", minutes: 24 }, { name: "Piazzale Lodi", minutes: 26 }
  ],
  "84": [
    { name: "San Donato", minutes: 0 }, { name: "Corvetto", minutes: 5 }, { name: "Lodi T.I.B.B.", minutes: 9 }, { name: "Tertulliano", minutes: 13, at: [2060, -1050] },
    { name: "Martini", minutes: 16, at: [2030, -650] }, { name: "Dateo", minutes: 20 }, { name: "Susa", minutes: 24 }, { name: "Quartiere Adriano", minutes: 36, at: [2700, 3300] }
  ],
  "90": [
    { name: "Isonzo", minutes: 0, at: [1500, -2250] }, { name: "Porta Romana", minutes: 4 }, { name: "Ripamonti", minutes: 7 }, { name: "Porta Lodovica", minutes: 11 },
    { name: "Cassala", minutes: 16 }, { name: "Lotto", minutes: 28 }
  ]
};
