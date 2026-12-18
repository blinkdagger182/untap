(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ORDER = ["discover", "pod", "chat", "inbox"];

  // Store buttons: Android isn't on Google Play yet, so on Android phones lead with that note.
  if (/Android/i.test(navigator.userAgent)) {
    document.querySelectorAll('a[data-store="ios"].pillbtn').forEach((a) => { a.textContent = "Coming soon"; a.removeAttribute("href"); });
  }

  function pos(el, scr) {
    let x = el.offsetWidth / 2, y = el.offsetHeight / 2;
    while (el && el !== scr) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
    return [x, y];
  }

  class Phone {
    constructor(dev) {
      this.dev = dev; this.scr = dev.querySelector(".scr");
      this.views = Object.fromEntries([...dev.querySelectorAll(".view")].map((v) => [v.dataset.v, v]));
      this.tapEl = dev.querySelector(".tap"); this.toastEl = dev.querySelector(".toast");
      this.order = dev.dataset.order ? dev.dataset.order.split(",") : ORDER;
      this.cur = this.order[+dev.dataset.start || 0]; this.token = 0;
    }
    show(name) {
      if (name === this.cur) return;
      const old = this.views[this.cur], nv = this.views[name];
      old.classList.remove("on"); old.classList.add("out");
      setTimeout(() => old.classList.remove("out"), 600);
      this.reset(nv); nv.classList.add("on"); this.cur = name;
    }
    reset(v) {
      v.classList.remove("joined", "pressed", "accepted", "lit");
      v.querySelectorAll(".chat .in").forEach((b) => b.classList.remove("in"));
    }
    async tap(sel, t) {
      const el = this.views[this.cur].querySelector(sel);
      if (!el) return;
      const [x, y] = pos(el, this.scr);
      this.tapEl.style.left = x + "px"; this.tapEl.style.top = y + "px";
      this.tapEl.classList.add("show"); await wait(650); if (t !== this.token) return;
      this.tapEl.classList.add("press"); await wait(220);
      this.tapEl.classList.remove("press"); setTimeout(() => this.tapEl.classList.remove("show"), 250);
    }
    async chat(t) {
      const items = [...this.views.chat.querySelectorAll(".chat .who, .chat .bub")];
      items.forEach((b) => b.classList.remove("in"));
      for (const b of items) { if (t !== this.token) return; b.classList.add("in"); await wait(b.classList.contains("who") ? 90 : 420); }
    }
    // Plays one screen's moment: tap the event, join, chat fills, accept the invite.
    async play(name, t = this.token) {
      const v = this.views[name];
      if (name === "discover") { await wait(1100); await this.tap(".evc", t); v.classList.add("pressed"); await wait(260); }
      if (name === "pod") {
        await wait(900); await this.tap(".jc", t); if (t !== this.token) return;
        v.classList.add("joined"); this.toastEl.classList.add("show"); await wait(1700); this.toastEl.classList.remove("show"); await wait(300);
      }
      if (name === "chat") { await wait(500); await this.chat(t); await wait(1300); }
      if (name === "inbox") { await wait(1000); await this.tap(".inv .join", t); v.classList.add("accepted"); await wait(1300); }
      if (name === "profile") { await wait(500); v.classList.add("lit"); await wait(1500); await this.tap(".proom", t); await wait(1600); }
    }
    async loop() {
      const t = ++this.token;
      while (t === this.token) {
        await this.play(this.cur, t);
        if (t !== this.token) return;
        this.show(this.order[(this.order.indexOf(this.cur) + 1) % this.order.length]);
        await wait(500);
      }
    }
    stop() { this.token++; this.tapEl.classList.remove("show"); }
  }

  // Hero phones loop while on screen.
  const hero = [...document.querySelectorAll(".hero .dev")].map((d) => new Phone(d));
  hero.forEach((p) => { const v = p.views[p.cur]; if (v.dataset.v === "chat") v.querySelectorAll(".chat .who,.chat .bub").forEach((b) => b.classList.add("in")); });
  if (!reduce && hero.length) {
    const stage = document.getElementById("stage");
    let inView = false;
    const sync = () => hero.forEach((p) => {
      const want = inView && !document.hidden;
      if (want && !p.running) { p.running = true; p.loop(); }
      if (!want && p.running) { p.running = false; p.stop(); }
    });
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }).observe(stage);
    document.addEventListener("visibilitychange", sync);

    // Tilt the phones toward the pointer, and turn them a little as the hero scrolls away.
    const base = hero.map((p) => { const s = getComputedStyle(p.dev); return [parseFloat(s.getPropertyValue("--ry")), parseFloat(s.getPropertyValue("--rx"))]; });
    let mx = 0, my = 0, raf = 0;
    const apply = () => {
      raf = 0; const sc = Math.min(scrollY / 600, 1);
      hero.forEach((p, i) => {
        p.dev.style.setProperty("--ry", base[i][0] + mx * 10 - sc * 14 * (i ? -1 : 1) + "deg");
        p.dev.style.setProperty("--rx", base[i][1] - my * 8 + sc * 8 + "deg");
        p.dev.style.setProperty("--y", sc * (i ? 60 : 30) + "px");
      });
    };
    const req = () => raf || (raf = requestAnimationFrame(apply));
    addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; req(); }, { passive: true });
    addEventListener("scroll", req, { passive: true });
  } else {
    hero.forEach((p) => p.views.pod.classList.add("joined"));
  }

  // How it works: the sticky phone follows the step in view.
  const soloDev = document.querySelector(".dev.solo");
  if (soloDev) {
    const solo = new Phone(soloDev);
    const steps = [...document.querySelectorAll(".step")];
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        steps.forEach((s) => s.classList.toggle("act", s === e.target));
        const name = e.target.dataset.show; const t = ++solo.token;
        solo.show(name);
        if (!reduce) setTimeout(() => t === solo.token && solo.play(name, t), 250);
        else if (name === "chat") solo.views.chat.querySelectorAll(".chat .who,.chat .bub").forEach((b) => b.classList.add("in"));
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach((s) => io.observe(s));
  }

  // Fade sections in as they arrive.
  if (!reduce) {
    const rv = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), rv.unobserve(e.target))), { rootMargin: "0px 0px -10% 0px" });
    document.querySelectorAll(".shead, .feat, .final, .marquee").forEach((el) => { el.classList.add("rv"); rv.observe(el); });
  }
})();
// Open the FAQ answer a link points at (e.g. support.html#delete-account).
if (location.hash) { const d = document.querySelector(location.hash); if (d && d.tagName === "DETAILS") d.open = true; }
