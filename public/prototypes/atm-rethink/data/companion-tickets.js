/* Companion tickets — what the prototype needs to know about the people travelling with you,
   which from 18/12/2026 is nothing about them at all: no names, no relations, no address
   book. You say how many tickets you are paying for and where each one is to go (U14).

   The only thing left here is which delivery fails: a ticket that is paid for and issued but
   never arrives is a designed branch (U14), and without a mock it would never be seen. */

// Il secondo biglietto non arriva: serve a mostrare il ramo "non consegnato".
const MOCK_DELIVERY_FAILS_AT = 2;
