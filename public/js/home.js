// Homepage: scripted conversation, live prototype, X-ray switch. No dependencies.
(() => {
  const root = document.body;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wide = matchMedia("(min-width: 60em)");
  const log = document.querySelector("[data-log]");
  const asks = document.querySelector("[data-asks]");
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
  const toEnd = () => { log.scrollTop = log.scrollHeight; };

  const clock = log.querySelector("[data-clock]");
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
  const tick = () => { clock.textContent = clock.dataset.clock.replace("{time}", time.format(new Date())); };
  tick();
  setInterval(tick, 20000);

  const typing = document.createElement("p");
  typing.className = "msg msg--typing";
  typing.setAttribute("aria-hidden", "true");
  typing.innerHTML = "<i></i><i></i><i></i>";
  const say = async (nodes) => {
    for (const node of nodes) {
      if (!calm) { log.append(typing); toEnd(); await wait(450 + Math.min(node.textContent.length * 9, 550)); typing.remove(); }
      log.append(node);
      toEnd();
    }
  };

  // Opening, on a new visit: the name, then the conversation, then the work once you answer
  const page = document.documentElement;
  const showWork = () => {
    if (page.classList.contains("is-closed")) root.classList.add("is-arriving");
    page.classList.remove("is-closed", "is-intro");
    asks.querySelectorAll("[data-later]").forEach((b) => { b.hidden = false; });
    asks.querySelector(`[data-ask="${workAsk}"]`)?.remove();
  };
  const workAnswer = document.querySelector('[data-action="work"]');
  const workAsk = workAnswer.dataset.answer;

  const intro = async () => {
    const name = document.querySelector(".lockup");
    const small = document.querySelector("[data-intro]");
    await Promise.race([Promise.all([document.fonts.load('10px "Jersey 10"'), document.fonts.load('10px "Pinyon Script"')]).catch(() => {}), wait(1200)]);
    const box = name.getBoundingClientRect();
    const k = Math.min(innerWidth * 0.8, innerHeight * 1.1, 860) / box.width;
    const x = innerWidth / 2 - (box.left + box.width / 2);
    const y = innerHeight / 2 - (box.top + box.height / 2);
    const at = (dy) => `translate(${x}px, ${y + dy}px) scale(${k})`;
    small.style.width = `${box.width * k}px`;
    small.style.top = `${innerHeight / 2 + (box.height * k) / 2 + 12}px`;
    const parts = [...small.children].map((s, n) => s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 900 + n * 500, fill: "both" }));
    const rise = name.animate([{ opacity: 0, transform: at(70) }, { opacity: 1, transform: at(0) }], { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
    let skip;
    const skipped = new Promise((r) => { skip = r; });
    ["pointerdown", "keydown", "wheel"].forEach((e) => addEventListener(e, skip, { once: true, passive: true }));
    await rise.finished;
    await Promise.race([wait(2300), skipped]);
    parts.forEach((a) => a.cancel());
    small.remove();
    const home = name.animate([{ transform: at(0) }, { transform: "none" }], { duration: 750, easing: "cubic-bezier(.7,0,.2,1)" });
    rise.cancel();
    page.classList.remove("is-intro");
    await home.finished;
  };

  try { sessionStorage.setItem("greeted", "1"); } catch { /* storage off */ }
  if (page.classList.contains("is-closed")) {
    const lines = [...log.children];
    lines.forEach((n) => n.remove());
    asks.style.visibility = "hidden";
    asks.querySelectorAll("[data-later]").forEach((b) => { b.hidden = true; });
    intro().then(() => wait(250)).then(() => say(lines)).then(() => { asks.style.visibility = ""; });
  } else {
    // Coming back: everything is already here
    log.lastElementChild.remove();
    log.append(...workAnswer.children);
    showWork();
  }
  // Menu links and #links never wait for the conversation
  document.querySelectorAll('.nav a[href*="#"]').forEach((a) => a.addEventListener("click", showWork));

  // Live prototype inside its card
  const openLive = (shot) => {
    if (shot.classList.contains("is-live")) return;
    shot.classList.add("is-live");
    const phone = document.createElement("div");
    phone.className = "live-phone";
    const frame = document.createElement("iframe");
    frame.title = shot.dataset.liveTitle;
    frame.src = shot.dataset.live;
    phone.append(frame);
    shot.append(phone);
    const fit = () => phone.style.setProperty("--k", Math.min((shot.clientHeight - 44) / 844, (shot.clientWidth - 30) / 390, 1));
    fit();
    addEventListener("resize", fit);
    shot.querySelector("video")?.pause();
    shot.querySelector("[data-try]").hidden = true;
  };
  document.querySelectorAll("[data-try]").forEach((b) => {
    b.hidden = false;
    b.addEventListener("click", () => {
      const shot = b.closest(".shot");
      openLive(shot);
      shot.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      shot.querySelector("iframe").focus({ preventScroll: true });
    });
  });

  let busy = false;
  asks.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-ask]");
    if (!btn || busy) return;
    busy = true;
    const answer = document.querySelector(`[data-answer="${btn.dataset.ask}"]`);
    const mine = document.createElement("p");
    mine.className = "msg msg--mine";
    mine.textContent = btn.textContent;
    const next = [...asks.querySelectorAll("[data-ask]:not([hidden])")].find((b) => b !== btn);
    btn.remove();
    (next || log).focus?.({ preventScroll: true });
    log.append(mine);
    toEnd();
    const card = answer.dataset.show && document.getElementById(`card-${answer.dataset.show}`);
    if (answer.dataset.action === "work") {
      await say([...answer.children]);
      showWork();
      const works = document.getElementById("work");
      if (!wide.matches) works.scrollIntoView({ behavior: "smooth", block: "start" });
      busy = false;
      return;
    }
    if (card) {
      if (answer.dataset.action === "live") openLive(card.querySelector(".shot"));
      if (wide.matches) card.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    }
    await say([...answer.children]);
    if (card && !wide.matches) { await wait(900); card.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); }
    busy = false;
  });

  const xray = document.querySelector("[data-xray]");
  xray.addEventListener("click", () => xray.setAttribute("aria-checked", String(root.classList.toggle("is-xray"))));

  // Motion: videos play only while visible, and everything can be paused
  const videos = [...document.querySelectorAll("video[data-motion]")];
  const visible = new Set();
  const pause = document.querySelector("[data-pause]");
  const play = () => videos.forEach((v) => (visible.has(v) && !root.classList.contains("is-paused") && !v.closest(".is-live") ? v.play().catch(() => {}) : v.pause()));
  if (calm) { root.classList.add("is-paused"); pause.hidden = true; }
  const io = new IntersectionObserver((es) => { es.forEach((x) => (x.isIntersecting ? visible.add(x.target) : visible.delete(x.target))); play(); }, { threshold: 0.2 });
  videos.forEach((v) => io.observe(v));
  pause.addEventListener("click", () => { pause.textContent = root.classList.toggle("is-paused") ? "Play motion" : "Pause motion"; play(); });
})();
