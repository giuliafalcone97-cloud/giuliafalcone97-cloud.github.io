// Interactive blocks of the project pages. No dependencies.
(() => {
  // Click-through
  document.querySelectorAll("[data-walk]").forEach((walk) => {
    const steps = [...walk.querySelectorAll("[data-step]")];
    const tabs = [...walk.querySelectorAll(".walk__tab")];
    const prev = walk.querySelector("[data-prev]");
    const next = walk.querySelector("[data-next]");
    let at = 0;
    const show = (i, focus) => {
      at = Math.max(0, Math.min(i, steps.length - 1));
      steps.forEach((s, k) => { s.hidden = k !== at; });
      tabs.forEach((t, k) => (k === at ? t.setAttribute("aria-current", "step") : t.removeAttribute("aria-current")));
      prev.disabled = at === 0;
      next.textContent = at === steps.length - 1 ? "Start again" : "Next step";
      if (focus) tabs[at].focus({ preventScroll: true });
    };
    walk.classList.add("is-on");
    walk.querySelector(".walk__stage").setAttribute("aria-live", "polite");
    walk.addEventListener("click", (e) => {
      const go = e.target.closest("[data-go]");
      if (go) return show(Number(go.dataset.go), go.classList.contains("walk__spot"));
      if (e.target.closest("[data-prev]")) return show(at - 1);
      if (e.target.closest("[data-next]")) return show(at === steps.length - 1 ? 0 : at + 1);
    });
    show(0);
  });

  // Live prototype that follows the text. On small screens the buttons open it full screen.
  document.querySelectorAll("[data-live]").forEach((live) => {
    const frame = live.querySelector("[data-frame]");
    const wide = window.matchMedia("(min-width: 60em)");
    const buttons = [...live.querySelectorAll("[data-screen]")];
    let current = "";
    const open = (btn) => {
      const url = new URL(btn.dataset.src, location.href).href;
      if (url === current) return;
      current = url;
      // replace(): the Back button keeps leaving the page, not stepping through screens
      try { frame.contentWindow.location.replace(url); } catch { frame.src = url; }
      buttons.forEach((b) => (b === btn ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
    };
    buttons.forEach((b) => b.addEventListener("click", () => {
      if (!wide.matches) { window.open(b.dataset.src, "_blank", "noopener"); return; }
      current = "";
      open(b);
    }));
    const io = new IntersectionObserver((entries) => {
      if (!wide.matches) return;
      entries.forEach((en) => { if (en.isIntersecting) open(en.target.querySelector("[data-screen]")); });
    }, { rootMargin: "-45% 0px -45% 0px" });
    live.querySelectorAll(".live__section").forEach((s) => io.observe(s));
  });
})();
