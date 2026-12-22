// Opens an encrypted case study. The password never leaves the browser.
(() => {
  const form = document.querySelector("[data-lock]");
  const $ = (s) => form.querySelector(s);
  const input = $("input"), msg = $("[data-msg]"), go = $("[data-open]"), eye = $("[data-eye]");
  const STORE = "portfolio-key";
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  let file;
  const load = async () => {
    if (!file) {
      const res = await fetch(form.dataset.file);
      if (!res.ok) throw new Error("missing");
      file = new Uint8Array(await res.arrayBuffer());
    }
    return file;
  };
  const open = async (key) => {
    const d = await load();
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: d.slice(16, 28) }, key, d.slice(28));
    const html = JSON.parse(new TextDecoder().decode(plain))[form.dataset.lock];
    document.open(); document.write(html); document.close();
    if (location.hash) setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), 300);
  };
  const saved = () => { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } };

  eye.addEventListener("click", () => {
    const on = input.type === "password";
    input.type = on ? "text" : "password"; eye.textContent = on ? "Hide" : "Show"; eye.setAttribute("aria-pressed", on);
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); go.disabled = true; msg.textContent = "Opening…";
    try {
      const d = await load();
      const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(input.value.trim().normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
      const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: d.slice(0, 16), iterations: 600000 }, base, { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
      try { await crypto.subtle.decrypt({ name: "AES-GCM", iv: d.slice(16, 28) }, key, d.slice(28)); } catch { throw new Error("wrong"); }
      try { localStorage.setItem(STORE, JSON.stringify({ salt: b64(d.slice(0, 16)), key: b64(await crypto.subtle.exportKey("raw", key)) })); } catch { /* asks again next time */ }
      await open(key);
    } catch (err) {
      msg.textContent = err.message === "wrong" ? "That password isn't right. Check it and try again." : "This project can't be opened right now. Try again in a while.";
      go.disabled = false; input.focus();
    }
  });
  // Already unlocked in this browser
  (async () => {
    const s = saved();
    if (!s) return;
    const d = await load();
    if (s.salt !== b64(d.slice(0, 16))) { localStorage.removeItem(STORE); return; }
    await open(await crypto.subtle.importKey("raw", unb64(s.key), "AES-GCM", false, ["decrypt"]));
  })().catch(() => {});
})();
