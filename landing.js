(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (id) => document.getElementById(id);

  // Android isn't on Google Play yet, so Android phones see that instead of an App Store link.
  if (/Android/i.test(navigator.userAgent)) {
    document.querySelectorAll('a[data-store="ios"]').forEach((a) => { a.textContent = "Coming to Android soon"; a.removeAttribute("href"); });
    document.querySelectorAll("[data-note]").forEach((n) => { n.textContent = "Out now on iPhone."; });
  }

  // The last line of the headline types itself.
  const LINES = ["your next game.", "Commander.", "Pokémon league.", "a Lorcana draft.", "One Piece night."];
  const typed = $("typed");
  if (!reduce && typed) (async () => {
    for (let i = 0; ; i = (i + 1) % LINES.length) {
      await wait(2600);
      while (typed.textContent) { typed.textContent = typed.textContent.slice(0, -1); await wait(28); }
      const next = LINES[(i + 1) % LINES.length];
      for (let n = 1; n <= next.length; n++) { typed.textContent = next.slice(0, n); await wait(58); }
    }
  })();

  // Walkthrough film: one button to start, and a step for each chapter.
  const CHAPS = [[3, "Find"], [9, "Join"], [16, "Chat"], [23, "Arrive"], [28, "Quick Join"], [39, "Host"], [49, "Profile"]];
  const film = $("film"), play = $("play"), chaps = $("chaps");
  if (film && chaps) {
    if (matchMedia("(max-width:860px)").matches) film.poster = "assets/how-poster-tall.jpg";
    const start = (t) => {
      const jump = () => { if (t != null) film.currentTime = t; };
      film.readyState ? jump() : film.addEventListener("loadedmetadata", jump, { once: true });
      film.play().catch(() => {});
    };
    const btns = CHAPS.map(([t, name]) => {
      const b = document.createElement("button"), s = document.createElement("time");
      b.type = "button"; s.textContent = "0:" + String(t).padStart(2, "0");
      b.append(s, name); b.onclick = () => start(t); chaps.append(b); return b;
    });
    play.onclick = () => { start(film.ended ? 0 : null); film.focus(); };
    film.onplay = () => { play.hidden = true; };
    film.onended = () => { play.hidden = false; play.lastChild.textContent = "Watch again"; };
    film.ontimeupdate = () => {
      const i = CHAPS.findLastIndex(([t]) => film.currentTime >= t - 0.05);
      btns.forEach((b, n) => b.classList.toggle("on", n === i));
    };
  }

  // Feature tabs.
  const tabs = [...document.querySelectorAll("[role=tab]")];
  const pick = (i, focus) => {
    tabs.forEach((t, n) => {
      t.setAttribute("aria-selected", n === i); t.tabIndex = n === i ? 0 : -1;
      $(t.getAttribute("aria-controls")).classList.toggle("on", n === i);
    });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.onclick = () => pick(i);
    t.onkeydown = (e) => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true); }
    };
  });
})();
