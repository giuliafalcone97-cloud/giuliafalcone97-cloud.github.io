/* Service messages — the things the service would like to say to the person. U12 is the rule
   that none of these may stand before the ticket: they are shown after it, or not at all.

   `ridesFrom` and `ridesTo`: how many rides of the carnet are left when it is worth saying. No
   promotion (Giulia, 01/12/2026). */

const MOCK_SERVICE_MESSAGES = [
  {
    id: "nuovo-carnet",
    title: "Le corse stanno per finire",
    text: "Acquista un carnet adesso, così non resti senza davanti al tornello.",
    action: "Acquista un carnet",
    ridesFrom: 1,
    ridesTo: 2
  },
  {
    id: "carnet-finito",
    title: "Le corse sono finite",
    text: "Per viaggiare con il carnet ne serve uno nuovo.",
    action: "Acquista un carnet",
    ridesFrom: 0,
    ridesTo: 0
  }
];
