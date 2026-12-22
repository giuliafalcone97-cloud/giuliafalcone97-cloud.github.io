/* Fare rules — what ATM's rules give the prototype as an input, not as a behaviour:
   which ticket is issued for a companion (the same single ride the person would buy for
   themselves) and how many companions one person may pay for in one payment.

   The price is the one read in the ATM app on 01/12/2026; the rest is to be confirmed with
   ATM. `maxCompanionsPerPayment: null` = no limit given. */

const MOCK_FARE_RULES = {
  companionTicket: {
    type: "Biglietto urbano 90 minuti",
    zones: "Mi1–Mi3",
    priceCents: 220,
    validFor: "90 minuti dalla prima convalida"
  },
  maxCompanionsPerPayment: null
};
