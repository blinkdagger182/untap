(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (id) => document.getElementById(id);

  // Android isn't on Google Play yet, so Android phones see that instead of an App Store link.
  if (/Android/i.test(navigator.userAgent)) {
    document.querySelectorAll('a[data-store="ios"]').forEach((a) => { a.textContent = "Coming to Android soon"; a.removeAttribute("href"); });
    document.querySelectorAll("[data-note]").forEach((n) => { n.textContent = "Out now on iPhone."; });
  }

  // The last line of the headline types itself. It waits while the headline is off screen or paused.
  const LINES = ["your next game.", "Commander night.", "Pokémon league.", "a Lorcana draft.", "One Piece night."];
  const typed = $("typed"), line = $("type");
  if (!reduce && typed) {
    let seen = true, wake = [];
    const ready = () => seen && !document.hidden && !document.documentElement.classList.contains("held");
    const check = () => { if (ready()) wake.splice(0).forEach((go) => go()); };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; check(); }).observe(line);
    document.addEventListener("visibilitychange", check);
    new MutationObserver(check).observe(document.documentElement, { attributeFilter: ["class"] });
    const beat = async (ms) => { await wait(ms); if (!ready()) await new Promise((go) => wake.push(go)); };
    (async () => {
      for (let i = 0; ; i = (i + 1) % LINES.length) {
        await beat(2200);
        line.classList.add("busy");
        while (typed.textContent) { typed.textContent = typed.textContent.slice(0, -1); await beat(24); }
        const next = LINES[(i + 1) % LINES.length];
        await beat(180);
        for (let n = 1; n <= next.length; n++) { typed.textContent = next.slice(0, n); await beat(52); }
        line.classList.remove("busy");
      }
    })();
  }
})();
