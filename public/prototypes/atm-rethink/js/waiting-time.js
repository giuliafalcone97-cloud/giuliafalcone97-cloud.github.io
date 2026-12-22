/* U04–U07 of knowledge-base/specs/waiting-time-reliability-states.md — the state of a
   waiting time. No UI here: this file decides, the <stop-arrivals> component shows.

   Every waiting time is in exactly one of three states, and the spec fixes the order they
   are decided in: no reliable time first, then update in progress, then the number with its
   age and its word. The data gives the inputs — the time, when that value first arrived,
   the reliability the data itself declares, the announced times, whether the vehicle has
   arrived — and never the state: the state is this rule's conclusion.

   Vanilla, no library, no build step (foundation.md §2). */

/* The three numbers the knowledge base does not give: they are decisions of the spec
   (*Values set here*), and the first test is what calibrates them. Changing one here
   changes the states and nothing else. */
const WAITING_TIME_VALUES = {
  staleAfterSeconds: 120,
  freshWithinSeconds: 60,
  updateInProgressLastsSeconds: 60
};

/* The prototype has no real-time feed, so the ages in the data would stand still and the
   two bounds above would never be seen doing their work. The clock runs from the moment
   the page opens: an age grows, a number past 2 minutes goes away (U07), and an update in
   progress runs out at 60 seconds (U04). */
const WAITING_TIME_OPENED_AT = Date.now();
function secondsNow(secondsInTheData) {
  return secondsInTheData + Math.floor((Date.now() - WAITING_TIME_OPENED_AT) / 1000);
}

/* L'età di un tempo. Un servizio che funziona manda un valore nuovo ogni poco: una linea che
   nei dati ha un tempo valido lo riceve di nuovo ogni 20 secondi, e una pagina lasciata aperta
   continua a mostrare quello per cui è stata disegnata. Senza questo, dopo 2 minuti ogni linea
   diceva "nessun tempo affidabile" (test del 14/12/2026). Un valore che nei dati è già troppo
   vecchio (il 16 a Lodi) resta così, e la regola 2 la si vede ancora.
   20 secondi tengono ogni età dei dati dalla stessa parte dei 60 secondi di U06. */
const WAITING_TIME_REFRESH_SECONDS = 20;
function valueAgeNow(secondsInTheData) {
  if (secondsInTheData > WAITING_TIME_VALUES.staleAfterSeconds) return secondsNow(secondsInTheData);
  const elapsed = Math.floor((Date.now() - WAITING_TIME_OPENED_AT) / 1000);
  return Math.min(secondsInTheData + (elapsed % WAITING_TIME_REFRESH_SECONDS), WAITING_TIME_VALUES.staleAfterSeconds);
}

/* Rule 3, read as: the last three updates each announced a larger time than the one before
   — so four announced values, the first being the one the three grew from. The spec says
   "grown in 3 consecutive updates" without saying whether an update is a value or a step,
   and this is the reading that makes each of the three a growth. */
function grewInThreeConsecutiveUpdates(history) {
  const values = history || [];
  if (values.length < 4) return false;
  const last = values.slice(-4);
  return last[1] > last[0] && last[2] > last[1] && last[3] > last[2];
}

/* The reliability rule: a time is not reliable when any one of the three holds, and only
   then. Returns why, so a prototype can be inspected; nothing on screen says it, because
   U05 gives a plain statement and no reason. */
function notReliableBecause(line) {
  if (line.dataReliability !== "reliable") return "il dato non dichiara un'affidabilità (regola 1)";
  if (valueAgeNow(line.valueArrivedSecondsAgo) > WAITING_TIME_VALUES.staleAfterSeconds) {
    return "nessun valore nuovo da più di 2 minuti (regola 2)";
  }
  if (grewInThreeConsecutiveUpdates(line.announcedMinutesHistory) && !line.vehicleArrived) {
    return "il tempo è cresciuto in 3 aggiornamenti di fila e il mezzo non è arrivato (regola 3)";
  }
  return null;
}

/* The state of one line's waiting time: one of "no-reliable-time", "update-in-progress",
   "time-available". */
function waitingTimeState(line) {
  // The rule judges a number. Where there is none there is nothing to judge, so the two
  // cases without a number are decided first — which is also the spec's own order.
  if (line.update) {
    const forSeconds = secondsNow(line.update.forSeconds);
    if (forSeconds >= WAITING_TIME_VALUES.updateInProgressLastsSeconds) {
      return { name: "no-reliable-time", because: "l'aggiornamento in corso ha superato i 60 secondi (U04)" };
    }
    const hadNumber = typeof line.update.lastMinutes === "number";
    return {
      name: "update-in-progress",
      known: line.update.known,
      forSeconds,
      lastMinutes: hadNumber ? line.update.lastMinutes : null,
      lastMinutesAgeSeconds: hadNumber ? secondsNow(line.update.lastMinutesArrivedSecondsAgo) : null
    };
  }
  if (typeof line.minutes !== "number") {
    return { name: "no-reliable-time", because: "non è arrivata nessuna informazione per questa linea" };
  }
  const because = notReliableBecause(line);
  if (because) return { name: "no-reliable-time", because };

  const ageSeconds = valueAgeNow(line.valueArrivedSecondsAgo);
  return {
    name: "time-available",
    minutes: line.minutes,
    then: line.then || [],
    ageSeconds,
    // U06: two words only, told apart by one measured threshold.
    fresh: ageSeconds <= WAITING_TIME_VALUES.freshWithinSeconds
  };
}

/* Self-check: every line is in exactly one of the three states, and a shown number always
   carries its age — the acceptance checks that can be run without a person. It also prints
   which rule fired for each line, which is the only place the reason is said out loud. */
(function checkWaitingTimes() {
  const names = ["no-reliable-time", "update-in-progress", "time-available"];
  const report = [];
  for (const stop of MOCK_STOPS) {
    for (const line of stop.lines) {
      const state = waitingTimeState(line);
      if (!names.includes(state.name)) {
        console.error(`js/waiting-time.js: stato sconosciuto "${state.name}" su ${stop.id} / ${line.line}`);
      }
      if (state.name === "time-available" && typeof state.ageSeconds !== "number") {
        console.error(`data/stops-and-arrivals.js: ${stop.id} / ${line.line} mostra un numero senza la sua età (U07)`);
      }
      if (state.name === "time-available" && state.ageSeconds > WAITING_TIME_VALUES.staleAfterSeconds) {
        console.error(`js/waiting-time.js: ${stop.id} / ${line.line} mostra un numero vecchio di più di 2 minuti`);
      }
      report.push(`${stop.id} / ${line.line}: ${state.name}${state.because ? " — " + state.because : ""}`);
    }
  }
  console.info("Stato dei tempi di attesa all'apertura:\n" + report.join("\n"));
})();
