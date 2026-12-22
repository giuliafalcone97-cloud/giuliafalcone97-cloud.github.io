/* Map drawing — la città disegnata che fa da terreno alla scheda Cerca: strade principali,
   parchi, acqua, nomi e luoghi. È un disegno che somiglia a Milano, non una mappa: forme e
   distanze sono inventate, e solo le fermate stanno dove dicono le loro coordinate.

   Le misure sono in metri dal centro (`origin`): x verso est, y verso nord. Un punto scritto
   come testo è l'id di una fermata di data/stops-and-arrivals.js, così la strada ci passa
   esattamente. Isolati ed edifici non stanno qui: li genera js/city-drawing.js.

   `routes` dice dove va ogni linea da ogni fermata ("fermata|linea|destinazione"): su quale
   strada, in che verso (1 nell'ordine dei punti, -1 al contrario), ogni quanti metri ferma, i
   nomi delle fermate che seguono. I percorsi sono dati di esempio; i minuti stanno in
   data/line-stops.js. */

const MOCK_MAP_DRAWING = {
  city: "Milano",
  origin: { lat: 45.4641, lon: 9.1899 },
  roads: [
    { id: "navigli", width: 16, closed: true, points: [[0, 640], [430, 480], [660, 60], [480, -470], [20, -660], [-470, -470], [-650, 30], [-440, 480]] },
    { id: "bastioni", width: 30, closed: true, points: [[150, 1520], [720, 1390], [1080, 1000], [1330, 480], "piazza-cinque-giornate", [1400, -900], "porta-romana", [420, -1830], [-420, -1700], [-1230, -1270], [-1600, -420], [-1560, 480], [-1120, 1270], [-480, 1620]] },
    { id: "circonvallazione", width: 30, closed: true, points: [[100, 3000], [1500, 2560], [2600, 1400], [2760, 100], [2500, -980], "lodi-tibb", [900, -2500], [-500, -2720], [-1900, -2250], [-2800, -900], [-2850, 800], [-1800, 2350]] },
    { id: "vittoria", width: 26, points: [[180, -40], [700, -110], "piazza-cinque-giornate", [2000, -230], [3200, -420], [4600, -700]] },
    { id: "romana", width: 24, points: [[110, -150], [560, -800], "porta-romana", [1480, -1690], "lodi-tibb", [2700, -2300], [4000, -3300]] },
    { id: "umbria", width: 22, points: ["lodi-tibb", [2060, -900], [2000, -230], [1960, 700], [2100, 1800]] },
    { id: "buenos-aires", width: 26, points: [[130, 150], [620, 620], [1080, 1000], [1900, 2060], [3000, 3400]] },
    { id: "garibaldi", width: 20, points: [[-40, 200], [-180, 900], [-300, 1620], [-380, 3000], [-420, 4300]] },
    { id: "sempione", width: 28, points: [[-1390, 1120], [-1900, 1800], [-2800, 2900], [-3500, 3700]] },
    { id: "vercellina", width: 24, points: [[-190, 20], [-760, 60], [-1590, 60], [-2850, 160], [-4500, 260]] },
    { id: "genova", width: 22, points: [[-140, -130], [-640, -640], [-1230, -1270], [-1900, -1750], [-3000, -2600]] },
    { id: "ticinese", width: 20, points: [[-30, -190], [-160, -900], [-420, -1700], [-520, -2720], [-560, -4200]] }
  ],
  railway: [[-4600, -1500], [-2300, -1720], [-900, -2080], [600, -2160], [2100, -2060], [3100, -900], [3150, 900], [2300, 2300], [900, 2250]],
  water: [
    { name: "Naviglio Grande", width: 30, points: [[-900, -1560], [-1500, -1900], [-2600, -2300], [-4600, -2700]] },
    { name: "Naviglio Pavese", width: 26, points: [[-760, -1640], [-860, -2400], [-900, -4400]] },
    { name: "Darsena", width: 80, points: [[-980, -1480], [-600, -1660]] }
  ],
  parks: [
    { name: "Parco Sempione", at: [-1010, 900], size: [360, 300] },
    { name: "Giardini Montanelli", at: [770, 1060], size: [210, 170] },
    { name: "Largo Marinai d'Italia", at: [1830, -560], size: [140, 110] },
    { name: "Giardino della Guastalla", at: [760, -400], size: [90, 70] },
    { name: "Parco Ravizza", at: [690, -2100], size: [190, 130] },
    { name: "Piazza Medaglie d'Oro", at: [1060, -1680], size: [42, 34] },
    { name: "Giardino Monte Nero", at: [1200, -300], size: [44, 60] },
    { name: "Giardini Lodi", at: [1930, -1780], size: [70, 50] },
    { name: "Parco Formentano", at: [2250, -120], size: [110, 80] },
    { name: "Parco Solari", at: [-1720, -1180], size: [130, 100] }
  ],
  streetNames: [
    { road: "bastioni", near: [1390, -820], text: "Viale Monte Nero" },
    { road: "bastioni", near: [1335, -450], text: "Viale Monte Nero" },
    { road: "bastioni", near: [1310, 120], text: "Viale Premuda" },
    { road: "bastioni", near: [900, -1720], text: "Viale Sabotino" },
    { road: "bastioni", near: [1230, -1420], text: "Viale Sabotino" },
    { road: "vittoria", near: [1000, -145], text: "Corso di Porta Vittoria" },
    { road: "vittoria", near: [1560, -205], text: "Corso XXII Marzo" },
    { road: "vittoria", near: [2400, -300], text: "Corso XXII Marzo" },
    { road: "romana", near: [900, -1260], text: "Corso di Porta Romana" },
    { road: "romana", near: [1430, -1680], text: "Corso Lodi" },
    { road: "romana", near: [2200, -1980], text: "Corso Lodi" },
    { road: "umbria", near: [1990, -1250], text: "Viale Umbria" },
    { road: "circonvallazione", near: [2150, -1420], text: "Viale Umbria" },
    { road: "circonvallazione", near: [1400, -2150], text: "Viale Isonzo" },
    { road: "buenos-aires", near: [1500, 1540], text: "Corso Buenos Aires" },
    { road: "sempione", near: [-2100, 2050], text: "Corso Sempione" },
    { road: "vercellina", near: [-2100, 110], text: "Corso Vercelli" },
    { road: "genova", near: [-900, -910], text: "Corso Genova" },
    { road: "ticinese", near: [-180, -1000], text: "Corso di Porta Ticinese" }
  ],
  districts: [
    { text: "Duomo", at: [0, 0] }, { text: "Brera", at: [-120, 1130] }, { text: "Porta Venezia", at: [1250, 1350] },
    { text: "Porta Vittoria", at: [1650, 250] }, { text: "Porta Romana", at: [1250, -1260] }, { text: "Calvairate", at: [2350, -700] },
    { text: "Corvetto", at: [2500, -2600] }, { text: "Navigli", at: [-1050, -2050] }, { text: "Porta Genova", at: [-1600, -1500] },
    { text: "Isola", at: [150, 2200] }, { text: "Città Studi", at: [3100, 600] }, { text: "Pagano", at: [-2150, 560] }
  ],
  // Luoghi qualsiasi attorno alle fermate, per avere dei riferimenti (moodboard/18).
  places: [
    { text: "Farmacia", at: [1150, -90] }, { text: "Mercato", at: [1390, -280] }, { text: "Biblioteca", at: [1370, -60] },
    { text: "Bar", at: [1020, -1500] }, { text: "Terme", at: [1230, -1600] }, { text: "Scuola", at: [1060, -1430] }, { text: "Edicola", at: [1180, -1690] },
    { text: "Cinema", at: [1740, -1640] }, { text: "Supermercato", at: [1960, -1600] }, { text: "Palestra", at: [1760, -1810] }
  ],
  routes: {
    "porta-romana|M3|Comasina": { road: "romana", dir: -1, step: 600, stops: ["Crocetta", "Missori", "Duomo"] },
    "porta-romana|M3|San Donato": { road: "romana", dir: 1, step: 720, stops: ["Lodi T.I.B.B.", "Brenta", "Corvetto", "San Donato"] },
    "porta-romana|9|Porta Genova FS": { road: "bastioni", dir: 1, step: 480, stops: ["Sabotino", "Ripamonti", "Porta Lodovica", "Porta Ticinese", "Porta Genova FS"] },
    "porta-romana|77|Piazzale Lodi": { road: "romana", dir: 1, step: 340, stops: ["Muratori", "Piazzale Lodi"] },
    "porta-romana|90|Lotto": { road: "bastioni", dir: 1, step: 760, stops: ["Ripamonti", "Porta Lodovica", "Cassala", "Lotto"] },
    "lodi-tibb|M3|Comasina": { road: "romana", dir: -1, step: 660, stops: ["Porta Romana", "Crocetta", "Missori", "Duomo"] },
    "lodi-tibb|16|San Siro Stadio": { road: "circonvallazione", dir: 1, step: 900, stops: ["Toscana", "Tibaldi", "Romolo", "Bolivar", "San Siro Stadio"] },
    "lodi-tibb|84|Quartiere Adriano": { road: "umbria", dir: 1, step: 700, stops: ["Tertulliano", "Martini", "Dateo", "Susa", "Quartiere Adriano"] },
    "piazza-cinque-giornate|9|Centrale FS": { road: "bastioni", dir: -1, step: 430, stops: ["Premuda", "Piave", "Porta Venezia", "Repubblica", "Centrale FS"] },
    "piazza-cinque-giornate|12|Roserio": { road: "vittoria", dir: -1, step: 300, stops: ["Tribunale", "Larga", "Duomo"] },
    "piazza-cinque-giornate|73|Linate Aeroporto": { road: "vittoria", dir: 1, step: 560, stops: ["Dateo", "Corsica", "Forlanini", "Linate Aeroporto"] },
    "piazza-cinque-giornate|27|Viale Ungheria": { road: "vittoria", dir: 1, step: 480, stops: ["Dateo", "Mugello", "Ungheria", "Viale Ungheria"] }
  }
};
