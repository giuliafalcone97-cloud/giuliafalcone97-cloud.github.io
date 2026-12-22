/* Stations — the stations the prototype knows, each with the entrances a person walks
   towards. Feeds U10: within the spec's distance of an entrance, the ticket comes
   forward by itself. Only two stations are mocked, so a stop can also sit far from any
   of them and show the other branch of the first view. */

const MOCK_STATIONS = [
  {
    id: "porta-romana-m3",
    name: "Porta Romana M3",
    entrances: [
      { name: "Piazza Medaglie d'Oro, lato nord", coords: { lat: 45.4500, lon: 9.2041 } },
      { name: "Viale Sabotino", coords: { lat: 45.4495, lon: 9.2050 } }
    ]
  },
  {
    id: "duomo-m3",
    name: "Duomo M3",
    entrances: [
      { name: "Piazza del Duomo", coords: { lat: 45.4641, lon: 9.1899 } }
    ]
  }
];
