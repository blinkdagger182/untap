// Live window and phone for "How it works" and live phones for the Features tabs.
// Each scene is a short script. All of them wait on the player's own clock, so leaving the screen,
// pressing pause or switching tab freezes a scene mid-step and it carries on from there.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width:860px)");
  const $ = (id) => document.getElementById(id);
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };

  const P = {
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', down: '<path d="M6 9l6 6 6-6"/>', pin: '<circle cx="12" cy="7" r="4"/><path d="M12 11v9M8 21h8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 5a3.5 3.5 0 010 6.5M18 14.500c2.500.800 3.5 2.700 3.5 5.500"/>',
    near: '<path d="M20 4L3.5 11l7 2.500L13 20.500z"/>', smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 1.800 2.400 2.600 4 2.600s3-.8 4-2.600M9 9.500v.1M15 9.500v.1"/>',
    seat: '<path d="M7 3v10h10V3M5 13h14v4H5zM7 17v4M17 17v4"/>', chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>',
    flag: '<path d="M12 5v14M5 12h14"/>', star: '<path fill="currentColor" d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>', play: '<path fill="currentColor" d="M8 5v14l11-7z"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;
  const A = "assets/";
  const NAV = `<div class="nav"><img src="${A}icon.webp" alt="">Untap</div>`;
  const face = (n) => `<img src="${A}face-${n}.webp" alt="">`;

  // ---------- Player ----------
  const running = new Set();
  let last = 0, looping = false, held = false;
  const frame = (now) => {
    const dt = Math.min(now - last, 60); last = now;
    running.forEach((p) => p.step(dt));
    if (running.size) requestAnimationFrame(frame); else looping = false;
  };

  class Player {
    constructor(slot, scenes, opts = {}) {
      Object.assign(this, { scenes, opts, seen: false, wakes: [], t: 0, i: -1 });
      this.ph = el(`<div class="ph"><div class="scr"><div class="sb"><span>9:41</span><svg viewBox="0 0 52 13" fill="currentColor"><path d="M0 9h3v4H0zM4.500 6.5h3V13h-3zM9 3.5h3V13H9zM13.5 0h3v13h-3z"/><rect x="24" y="1" width="23" height="11" rx="3.5" fill="none" stroke="currentColor" opacity=".45"/><rect x="26" y="3" width="17" height="7" rx="1.800"/><path d="M49 4.500c1.500.4 1.500 3.600 0 4z" opacity=".5"/></svg></div><i class="tap"></i></div></div>`);
      this.scr = this.ph.querySelector(".scr"); this.finger = this.ph.querySelector(".tap");
      this.root = opts.root || this.ph;
      // On the stage the finger moves over the whole scene, not only the phone.
      this.layer = opts.root || this.scr;
      if (opts.root) { this.finger.innerHTML = "<b>Sofia</b>"; opts.root.append(this.finger); }
      slot.append(this.ph);
      new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.sync(); }, { threshold: .2 }).observe(opts.root || this.ph);
      this.sync();
    }
    sync() {
      const go = this.seen && !held && !reduce.matches;
      this.root.classList.toggle("idle", !go);
      if (!go) return running.delete(this);
      running.add(this);
      if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(frame); }
    }
    step(dt) {
      this.t += dt;
      const due = this.wakes.filter((w) => w.at <= this.t);
      if (due.length) { this.wakes = this.wakes.filter((w) => w.at > this.t); due.forEach((w) => w.go()); }
      this.opts.progress?.(this.i, Math.min(1, this.t / this.scenes[this.i].ms));
    }
    // A scene that gets replaced simply never wakes up again.
    wait(ms) { return reduce.matches ? Promise.resolve() : new Promise((go) => this.wakes.push({ at: this.t + ms, go })); }

    async play(i) {
      const run = this.run = {};
      this.wakes = []; this.t = 0; this.i = i;
      this.finger.classList.remove("show", "drag", "down");
      this.scr.querySelectorAll(".toast,.bit").forEach((n) => n.remove());
      this.opts.scene?.(i);
      await this.scenes[i].go(this);
      if (reduce.matches || this.run !== run) return;
      await this.wait(Math.max(0, this.scenes[i].ms - this.t));
      const next = this.opts.loop ? i : (i + 1) % this.scenes.length, btn = this.opts.button?.(next);
      if (btn) { await this.tap(btn); if (this.run !== run) return; }
      this.play(next);
    }
    show(html, how = "fade", cls = "") {
      const old = [...this.scr.querySelectorAll(".view")];
      const v = el(`<div class="view ${how} ${cls}">${html}</div>`);
      this.scr.append(v);
      this.scr.classList.toggle("dark", cls === "host");
      const drop = () => old.forEach((o) => o.remove());
      reduce.matches || !old.length ? drop() : v.addEventListener("animationend", (e) => { if (e.target === v) drop(); });
      return this.v = v;
    }
    q(s) { return this.v.querySelector(s); }
    at(node, dx = 0, dy = 0) {
      const s = this.layer.getBoundingClientRect(), r = node.getBoundingClientRect(), k = s.width / this.layer.offsetWidth || 1;
      return [(r.left + r.width / 2 - s.left) / k + dx, (r.top + r.height / 2 - s.top) / k + dy];
    }
    move([x, y]) { this.finger.style.transform = `translate(${x}px,${y}px)`; }
    async reach(node, dx) {
      if (!this.placed) { this.placed = true; this.finger.style.transition = "none"; this.move([this.layer.offsetWidth * .62, this.layer.offsetHeight - 30]); this.finger.offsetWidth; this.finger.style.transition = ""; }
      this.finger.classList.add("show"); this.move(this.at(node, dx)); await this.wait(660);
    }
    async tap(node) {
      if (reduce.matches) return;
      await this.reach(node);
      this.finger.classList.remove("down"); this.finger.offsetWidth;
      this.finger.classList.add("down"); node.classList.add("b", "press"); await this.wait(170);
      node.classList.remove("press"); await this.wait(110);
    }
    async type(node, text, ms = 46) {
      node.classList.add("typing"); node.textContent = ""; this.rest();
      if (reduce.matches) node.textContent = text;
      else for (const ch of text) { node.textContent += ch; await this.wait(ch === " " ? ms * 1.6 : ms); }
      await this.wait(260); node.classList.remove("typing");
    }
    done(n) { this.opts.done?.(n); }
    clock(t) { this.scr.querySelector(".sb span").textContent = t; }
    rest() { this.finger.classList.remove("show"); }
    party() {
      if (reduce.matches) return;
      for (let n = 0; n < 22; n++) {
        const a = n / 22 * 6.283, d = 80 + (n * 37) % 90;
        const b = el(`<i class="bit" style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d + 90}px;--r:${n * 67}deg;background:${["#167A1B", "#33FA3B", "#E06A35", "#FFD23F"][n % 4]}"></i>`);
        b.onanimationend = () => b.remove(); this.scr.append(b);
      }
    }
  }

  // ---------- App screens ----------
  const pod = (g, name, when, left) => `<div class="pod"><img src="${A}g-${g}.webp" alt=""><div><b>${name}</b><small>${when}</small><small class="left">${left}</small></div><span class="b">Join</span></div>`;
  const join = (p, n, left) => {
    const c = p.v.querySelectorAll(".pod")[n];
    c.classList.add("go"); c.lastChild.innerHTML = ic("check") + "Going"; c.querySelector(".left").textContent = left;
    p.q(".ban em")?.classList.add("on");
  };
  const chat = (p, title, when, g = "mtg") => p.show(`<div class="chd"><img src="${A}g-${g}.webp" alt=""><div><b>${title}</b><small>${when}</small></div></div><div class="msgs"><p class="day">Today</p></div><div class="box"><div data-ph="Message"></div><i class="b">${ic("up")}</i></div>`, "push");
  const said = async (p, who, text, think) => {
    const box = p.q(".msgs"), name = who[0].toUpperCase() + who.slice(1);
    const m = el(`<div class="m">${face(who)}<div><small>${name}</small><p>${think ? '<span class="dots"><i></i><i></i><i></i></span>' : text}</p></div></div>`);
    box.append(m);
    if (think) { await p.wait(think); m.querySelector("p").textContent = text; }
  };
  const send = async (p, text) => {
    const f = p.q(".box div"), b = p.q(".box i");
    await p.tap(f); b.classList.add("can"); await p.type(f, text); await p.tap(b);
    f.textContent = ""; b.classList.remove("can");
    const m = el('<div class="m me"><p></p></div>'); m.firstChild.textContent = text; p.q(".msgs").append(m);
  };
  const pass = (hint) => `<div class="pass"><div><div class="top2"><small style="position:static;letter-spacing:.12em;font-size:11px">TABLE PASS</small><span class="st">Going</span><img class="lg" src="${A}g-mtg.webp" alt=""><img class="cd" src="${A}card-mtg.webp" alt=""><b>Commander<br>(EDH) pod</b><small>Tonight · 8:00 PM · Kuala Lumpur</small><div class="who">${face("sofia")}${face("aiman")}${face("mei")}${face("arjun")}<span>You + 3</span></div></div><div class="code"></div><p class="hint">${hint}</p></div>
    <div class="bk"><h4>Going · 4</h4>${[["sofia", "You"], ["aiman", "Aiman"], ["mei", "Mei"], ["arjun", "Arjun"]].map(([f, n], i) => `<div class="row">${face(f)}${n}<span${i < 3 ? ' class="ok"' : ""}>${i < 3 ? "✓ Checked in" : "On the way"}</span></div>`).join("")}</div></div>`;
  const search = (p) => p.show(`<div class="radar"><i></i><i></i><i></i><img class="k" src="${A}icon.webp" alt=""></div><p class="big" style="font-size:20px">Finding your table</p><div class="chips soft" style="justify-content:center;margin:14px 0 20px"><span>Commander (EDH)</span><span>${ic("clock")}Tonight</span><span>${ic("near")}10 km</span><span>${ic("smile")}Casual</span></div>`, "fade");
  const spot = (p, who, x, y) => { const f = el(`<img class="fc" src="${A}face-${who}.webp" alt="" style="left:${x}px;top:${y}px">`); p.q(".radar").append(f); };
  const match = async (p) => {
    p.show(`<span class="found">MATCH FOUND</span><div class="ring"><svg viewBox="0 0 112 112"><circle cx="56" cy="56" r="52.500"/></svg><b>10:00</b><small>to accept</small></div>
      <div class="card"><b>Precon Commander Pod</b><p>${ic("clock")}Today, 8:00 PM</p><p>${ic("pin")}The Card Hub · 3.2 km</p><p>${ic("people")}<span class="n">2 of 4 going</span></p></div>
      <h4>Highlights</h4><div class="chips soft"><span>Your format</span><span>Casual table</span><span>Close by</span><span>Free</span><span>Host 4.8</span></div><div class="fill b" style="margin-top:auto">Accept and hold my seat</div>`);
    for (const s of ["9:59", "9:58"]) { await p.wait(800); p.q(".ring b").textContent = s; }
    await p.tap(p.q(".fill"));
  };
  const host = (name, how) => p_ => p_.show(`<div class="nav"><i>${ic("x")}</i>Create Event<i class="b ok">${ic("check")}</i></div><div class="cover"><img src="${A}cover-newset.webp" alt=""></div>
    <div class="g"><div><span class="f nm" data-ph="Event Name">${name}</span></div></div>
    <div class="g"><div>Start<span class="v"><u>Fri</u><u>8:00 PM</u></span></div><div>End<span class="v"><u>11:00 PM</u></span></div></div>
    <div class="g pl"><div>City<span class="v">Kuala Lumpur</span></div><div>${ic("pin")}<span class="f lo" data-ph="Search a place, or type a name" style="font-weight:500"></span></div></div>
    <div class="g cp"><div>${ic("people")}Capacity<span class="v b">4 players</span></div></div><div class="g tall"><div class="v" style="margin:0">Add Description</div></div>`, how, "host");
  const place = async (p, typed, name, sub) => {
    const f = p.q(".lo"); await p.tap(f.parentNode); await p.type(f, typed, 60);
    const r = el(`<div class="res b"><span>${name}<small>${sub}</small></span></div>`); p.q(".pl").append(r); await p.wait(450);
    await p.tap(r); f.textContent = name; r.remove(); f.parentNode.classList.add("res", "got");
  };
  const toast = (p, text) => p.scr.append(el(`<div class="toast">${ic("check")}<span>${text}</span></div>`));

  // ---------- How it works ----------
  // Sofia asks, the steps tick in one by one, and the phone does each step. Only one thing moves at a time.
  const tonight = "Tonight · 8:00 PM";
  const STORY = [
    { name: "Join", icon: "seat", ms: 7600, time: "6:12 PM", ask: "Anyone playing Commander tonight?", steps: [["Find", "pods near you"], ["Join", "Commander (EDH) pod"]], end: "Seat saved.",
      async go(p) {
        p.show(`${NAV}<p class="big">Tonight near you</p><div class="city">${ic("pin")}Kuala Lumpur${ic("down")}</div>${pod("mtg", "Commander (EDH) pod", "8:00 PM · 1.2 km", "2 seats left")}${pod("pokemon", "Pokémon league", "7:30 PM · 1.6 km", "6 seats left")}${pod("lorcana", "Lorcana draft", "8:00 PM · 2.9 km", "5 seats left")}`);
        await p.wait(2300); p.done(0); await p.wait(900);
        await p.tap(p.q(".pod span")); join(p, 0, "1 seat left"); await p.wait(700); p.done(1); p.rest();
      } },
    { name: "Chat", icon: "chat", ms: 8800, time: "6:20 PM", ask: "Where are we sitting?", steps: [["Open", "the pod's chat"], ["Reply", "to Aiman"]], end: "Everyone knows the plan.",
      async go(p) {
        chat(p, "Commander (EDH) pod", tonight + " · 4 going"); await p.wait(1500);
        await said(p, "aiman", "Table by the window, I'll be there at 7:45", 900); p.done(0); await p.wait(1000);
        await send(p, "See you there!"); await p.wait(500); p.done(1); p.rest();
      } },
    { name: "Arrive", icon: "near", ms: 7000, time: "7:52 PM", ask: "I'm outside.", steps: [["Open", "your table pass"], ["Check in", "when you arrive"]], end: "You're checked in.",
      async go(p) {
        p.show(`${NAV}<p class="big">You're all set!</p><div class="passw">${pass("Checks you in when you arrive")}</div>`, "push");
        await p.wait(2000); p.done(0); await p.wait(1600);
        const s = p.q(".st"), h = p.q(".pass .hint"); s.textContent = "✓ Checked in"; s.classList.add("ok"); h.textContent = "You're checked in"; h.classList.add("ok");
        await p.wait(700); p.done(1);
      } },
    { name: "Host", icon: "flag", ms: 11500, time: "9:05 PM", ask: "My turn to host.", steps: [["Name", "Friday Commander"], ["Place", "Mid Valley Megamall"]], end: "Your table is open.",
      async go(p) {
        host("", "up")(p); await p.wait(1400);
        const n = p.q(".nm"); await p.tap(n.parentNode); await p.type(n, "Friday Commander"); p.done(0); await p.wait(500);
        await place(p, "Mid Valley", "Mid Valley Megamall", "Lingkaran Syed Putra, Kuala Lumpur"); await p.wait(400);
        const ok = p.q(".ok"); ok.classList.add("can"); await p.tap(ok); p.done(1); p.rest();
      } },
  ];

  // ---------- Features ----------
  const FEATS = [
    { ms: 7200, say: "Three pods near you. Seats go down as people join, then you take the last one.", async go(p) {
      p.show(`${NAV}<p class="big">Tonight near you</p><div class="city">${ic("pin")}Kuala Lumpur${ic("down")}</div>${pod("onepiece", "One Piece night", "7:00 PM · 0.8 km", "4 seats left")}${pod("pokemon", "Pokémon league", "7:30 PM · 1.6 km", "6 seats left")}${pod("mtg", "Commander (EDH) pod", "8:00 PM · 1.2 km", "3 seats left")}${pod("lorcana", "Lorcana draft", "8:00 PM · 2.9 km", "5 seats left")}`);
      const L = [...p.v.querySelectorAll(".left")];
      const drop = async (n, k) => { await p.wait(560); L[n].classList.remove("hot"); L[n].offsetWidth; L[n].textContent = k + (k > 1 ? " seats left" : " seat left"); L[n].classList.add("hot"); };
      await drop(2, 2); await drop(0, 3); await drop(1, 5); await drop(2, 1); await p.wait(250);
      await p.tap(p.v.querySelectorAll(".pod span")[2]); join(p, 2, "Table full. You're in"); p.party(); p.rest();
    } },
    { ms: 7600, say: "Quick Join searches nearby tables, finds a match and holds a seat.", async go(p) {
      search(p); await p.wait(600); spot(p, "sofia", 60, 60); await p.wait(500); spot(p, "aiman", 214, 96); await p.wait(500); spot(p, "arjun", 84, 236); await p.wait(700);
      await match(p); p.rest();
      p.show(`<div class="center"><i class="yes">${ic("check")}</i><p class="big">You're in.</p><p class="sub">Precon Commander Pod<br>Today, 8:00 PM · The Card Hub</p></div>`); p.party();
    } },
    { ms: 9800, say: "A pod's group chat: someone needs a deck, someone else has a spare.", async go(p) {
      chat(p, "Precon Commander Pod", "Today, 8:00 PM · 4 going"); await p.wait(500);
      await said(p, "mei", "First time playing Commander. Anyone got a spare precon?", 800); await p.wait(500);
      await said(p, "arjun", "I'll bring two, take your pick", 900); await p.wait(300);
      await send(p, "Bracket 2 for everyone?"); await p.wait(400); await said(p, "mei", "Perfect, thank you!", 700); p.rest();
    } },
    { ms: 8200, say: "Creating an event: search for the venue, set the number of seats, done.", async go(p) {
      host("Lorcana draft", "fade")(p); await p.wait(500);
      await place(p, "Card H", "The Card Hub", "Kuala Lumpur"); const c = p.q(".cp .v");
      for (const n of [6, 8]) { await p.tap(c); c.textContent = n + " players"; }
      const ok = p.q(".ok"); ok.classList.add("can"); await p.tap(ok); p.rest(); toast(p, "Session created! Invite players from the event page.");
    } },
    { ms: 6400, say: "The table pass changes from Going to Checked in when you arrive.", async go(p) {
      p.show(`${NAV}<div class="note">${ic("near")}<span><b>Auto check-in is on</b><small>Just show up. When you're at The Card Hub, we'll check you in.</small></span></div><div class="passw">${pass("Checks you in when you arrive")}</div>`);
      await p.wait(2500); const s = p.q(".st"), h = p.q(".pass .hint"); s.textContent = "✓ Checked in"; s.classList.add("ok"); h.textContent = "Have a good game"; h.classList.add("ok");
      p.q(".note").innerHTML = ic("check") + "<span><b>You're checked in</b><small>Checked in automatically at 7:52 PM. Have a good game.</small></span>"; p.party();
    } },
  ];

  // Slide a sideways-scrolling row so its current button is in view, without moving the page.
  const centre = (row, b) => { if (narrow.matches) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2; };
  // Build a phone only when its section is close, so the images don't slow the first screen.
  const near = (node, fn) => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); fn(); } }, { rootMargin: "700px" }); o.observe(node); };
  const players = [];

  const stage = $("stage"), row = $("chaps");
  if (stage && row) {
    const say = $("say");
    let lis = [], now = 0, hp;
    const btns = STORY.map((s, i) => {
      const b = el(`<button type="button"><i>${ic(s.icon)}</i>${s.name}</button>`);
      b.onclick = () => hp?.play(i); row.append(b); return b;
    });
    const opts = {
      root: stage,
      button: (i) => btns[i],
      scene(i) {
        const s = STORY[i]; now = i;
        btns.forEach((b, n) => { b.classList.toggle("on", n === i); b.style.setProperty("--p", 0); n === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); });
        say.innerHTML = `<div class="bar"><img src="${A}icon.webp" alt=""><b>Sofia's game night</b><time>${s.time}</time></div>
          <div class="in"><p class="ask">${s.ask}</p>
          <ul class="log">${s.steps.map(([a, b]) => `<li><i>${ic("check")}</i><b>${a}</b><span>${b}</span></li>`).join("")}<li class="end"><b>${s.end}</b></li></ul></div>`;
        lis = [...say.querySelectorAll("li")];
        hp?.clock(s.time.slice(0, -3));
        const run = hp?.run;
        hp ? hp.wait(700).then(() => { if (hp.run === run && !lis[0].className) lis[0].className = "now"; }) : (lis[0].className = "now");
      },
      done(n) {
        lis[n].className = "ok";
        lis[n + 1].className = lis[n + 2] ? "now" : "ok end";
      },
      progress: (i, k) => btns[i].style.setProperty("--p", k),
    };
    opts.scene(0);
    near(stage, () => { hp = new Player($("phone"), STORY, opts); players.push(hp); hp.play(now); });

    const hold = $("hold");
    hold.onclick = () => { held = !held; hold.setAttribute("aria-pressed", held); hold.setAttribute("aria-label", held ? "Play animations" : "Pause animations"); document.documentElement.classList.toggle("held", held); players.forEach((p) => p.sync()); };
  }

  const tabs = [...document.querySelectorAll("[role=tab]")], panel = $("panel");
  if (panel) {
    let fp, cur = 0;
    const pick = (i, focus) => {
      cur = i;
      tabs.forEach((t, n) => { t.setAttribute("aria-selected", n === i); t.tabIndex = n === i ? 0 : -1; });
      panel.setAttribute("aria-labelledby", tabs[i].id);
      $("tabsay").textContent = tabs[i].querySelector("span").textContent;
      $("tabalt").textContent = FEATS[i].say;
      centre(tabs[i].parentNode, tabs[i]);
      if (focus) tabs[i].focus({ preventScroll: true });
      fp?.play(i);
    };
    tabs.forEach((t, i) => {
      t.onclick = () => pick(i);
      t.onkeydown = (e) => {
        const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true); }
      };
    });
    pick(0);
    near(panel, () => { fp = new Player($("fphone"), FEATS, { loop: true }); players.push(fp); fp.play(cur); });
  }
  reduce.addEventListener?.("change", () => players.forEach((p) => { p.sync(); p.play(p.i); }));
})();
