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
      if (!calm) { log.append(typing); toEnd(); await wait(320 + Math.min(node.textContent.length * 7, 480)); typing.remove(); }
      log.append(node);
      toEnd();
    }
  };

  // First visit: the greeting arrives one message at a time
  let seen = true;
  try { seen = sessionStorage.getItem("greeted"); sessionStorage.setItem("greeted", "1"); } catch { /* storage off */ }
  if (!seen && !calm && !location.hash) {
    const rest = [...log.children].slice(1);
    rest.forEach((n) => n.remove());
    asks.style.visibility = "hidden";
    wait(400).then(() => say(rest)).then(() => { asks.style.visibility = ""; });
  }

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
    const next = btn.nextElementSibling || btn.previousElementSibling;
    btn.remove();
    (next || log).focus?.({ preventScroll: true });
    log.append(mine);
    toEnd();
    const card = answer.dataset.show && document.getElementById(`card-${answer.dataset.show}`);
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
