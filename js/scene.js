/*
 * Who Said That? · display board, concourse panorama, welcome page and finale
 * Purely visual. The board is a dot-matrix sign that flips letter by letter; the concourse is a dark
 * panorama searched by torchlight, where visitors follow whatever the sign tells them.
 * Built with createElement/createElementNS only. With reduced motion, every change is instant.
 */
window.WSTScene = (() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const calmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const calm = () => calmQuery.matches;

  function el(tag, cls, parent, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    if (parent) parent.append(node);
    return node;
  }
  function svg(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
    if (parent) parent.append(node);
    return node;
  }

  // What each display state looks like on the sign.
  const FACES = {
    draft: {top: "SHUTTLE PICKUP", main: "VIA NORTH ARCADE", arrow: "north", stamp: "DRAFT"},
    held: {top: "SHUTTLE PICKUP", main: "PLEASE WAIT FOR STAFF", arrow: "none", stamp: "HELD"},
    published: {top: "SHUTTLE PICKUP", main: "USE SOUTH CONCOURSE", arrow: "south", stamp: "LIVE"},
  };
  const ARROWS = {north: "M20 32V8M9 19L20 8l11 11", south: "M20 32V8M9 19L20 8l11 11", none: "M10 20h20", check: "M8 21l8 8 16-17"};

  function board(root) {
    root.replaceChildren();
    const frame = el("div", "board-frame", root);
    const head = el("div", "board-head", frame);
    el("span", "board-id", head, "C-3");
    el("span", "board-clock", head, "21:54");
    const face = el("div", "board-face", frame);
    const arrow = el("span", "board-arrow", face);
    const arrowSvg = svg("svg", {viewBox: "0 0 40 40"}, arrow);
    const arrowPath = svg("path", {d: "M20 32V8M9 19L20 8l11 11"}, arrowSvg);
    const lines = el("div", "board-lines", face);
    const top = el("div", "board-line board-top", lines);
    const main = el("div", "board-line board-main", lines);
    const stamp = el("span", "board-stamp", frame);
    el("span", "board-scan", frame);
    let current = null;

    function write(line, text, animate) {
      line.replaceChildren();
      let i = 0;
      // Group letters into words so a long line wraps between words, never inside one.
      text.split(" ").forEach((word, w) => {
        if (w) { el("span", "cell gap", line, "\u00a0"); i += 1; }
        const group = el("span", "word", line);
        [...word].forEach((ch) => {
          const cell = el("span", "cell", group, ch);
          cell.style.setProperty("--i", String(i));
          if (animate) cell.classList.add("flip");
          i += 1;
        });
      });
    }

    return {
      set(status, animate = true) {
        this.show(Object.assign({status, key: status}, FACES[status] || FACES.draft), animate);
      },
      // Any face: {top, main, arrow, stamp, status, key}. Used by the intro and the finale too.
      show(f, animate = true) {
        const status = f.key || f.main;
        const go = animate && !calm() && current !== null && current !== status;
        root.dataset.status = f.status || "draft";
        write(top, f.top, go);
        write(main, f.main, go);
        arrow.dataset.dir = f.arrow;
        arrowPath.setAttribute("d", ARROWS[f.arrow] || ARROWS.none);
        stamp.textContent = f.stamp;
        if (go) {
          root.classList.remove("changed");
          void root.offsetWidth;
          root.classList.add("changed");
        }
        current = status;
      },
      clock(text) { head.querySelector(".board-clock").textContent = text; },
    };
  }


  // ---------- The concourse: a dark panorama searched by torchlight ----------
  // Scene space is 1900 × 600. Darkness is an SVG mask: the torch, every spot already searched and,
  // once the verified route is live, the South Concourse floodlights cut holes in it.
  const W = 1900;
  const H = 600;
  const SIGN_FACES = {
    draft: {main: "VIA NORTH ARCADE", arrow: "M0 18V-14M-11 -3L0 -14l11 11"},
    held: {main: "WAIT FOR STAFF", arrow: "M-12 0h24"},
    published: {main: "USE SOUTH CONCOURSE", arrow: "M-14 0H14M3 -11l11 11-11 11"},
  };

  function concourse(root, data) {
    root.replaceChildren();
    const s = svg("svg", {viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", class: "cc-svg", focusable: "false"}, root);
    const defs = svg("defs", null, s);
    const tg = svg("radialGradient", {id: "wst-torch"}, defs);
    svg("stop", {offset: "0", "stop-color": "#000"}, tg);
    svg("stop", {offset: ".55", "stop-color": "#000"}, tg);
    svg("stop", {offset: "1", "stop-color": "#fff"}, tg);
    const mg = svg("radialGradient", {id: "wst-memory"}, defs);
    svg("stop", {offset: "0", "stop-color": "#555"}, mg);
    svg("stop", {offset: "1", "stop-color": "#fff"}, mg);
    const wall = svg("linearGradient", {id: "wst-wall", x1: 0, y1: 0, x2: 0, y2: 1}, defs);
    svg("stop", {offset: "0", "stop-color": "#1a201b"}, wall);
    svg("stop", {offset: "1", "stop-color": "#262e27"}, wall);
    const floor = svg("linearGradient", {id: "wst-floor", x1: 0, y1: 0, x2: 0, y2: 1}, defs);
    svg("stop", {offset: "0", "stop-color": "#2b322c"}, floor);
    svg("stop", {offset: "1", "stop-color": "#151916"}, floor);
    const mask = svg("mask", {id: "wst-dark", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H}, defs);
    svg("rect", {x: 0, y: 0, width: W, height: H, fill: "#fff"}, mask);
    const southLight = svg("ellipse", {cx: 1730, cy: 380, rx: 0, ry: 0, fill: "url(#wst-memory)", class: "cc-southlight"}, mask);
    const memory = svg("g", null, mask);
    const torch = svg("circle", {cx: 330, cy: 330, r: 190, fill: "url(#wst-torch)"}, mask);

    // Architecture
    svg("rect", {x: 0, y: 0, width: W, height: 440, fill: "url(#wst-wall)"}, s);
    svg("rect", {x: 0, y: 0, width: W, height: 56, class: "cc-ceiling"}, s);
    const lamps = svg("g", {class: "cc-lamps"}, s);
    for (let x = 60; x < W; x += 150) svg("rect", {x, y: 46, width: 70, height: 6, rx: 3, class: x > 1500 ? "lamp lamp-south" : "lamp"}, lamps);
    svg("path", {d: `M0 440H${W}V600H0Z`, fill: "url(#wst-floor)"}, s);
    const tiles = svg("g", {class: "cc-tiles"}, s);
    [462, 494, 534, 584].forEach((y) => svg("line", {x1: 0, y1: y, x2: W, y2: y}, tiles));
    for (let x = -400; x <= W + 400; x += 110) svg("line", {x1: 950 + (x - 950) * 0.55, y1: 440, x2: x, y2: 600}, tiles);
    svg("line", {x1: 0, y1: 440, x2: W, y2: 440, class: "cc-skirting"}, s);
    [228, 708, 1336, 1508].forEach((x) => {
      svg("rect", {x, y: 56, width: 22, height: 384, class: "cc-pillar"}, s);
      svg("rect", {x: x - 4, y: 420, width: 30, height: 20, class: "cc-pillar-foot"}, s);
    });

    // North Arcade, shuttered
    const north = svg("g", {class: "cc-north"}, s);
    svg("rect", {x: 22, y: 150, width: 186, height: 290, class: "cc-frame"}, north);
    for (let y = 160; y < 440; y += 14) svg("line", {x1: 30, y1: y, x2: 200, y2: y, class: "cc-slat"}, north);
    svg("path", {d: "M34 200L196 380M196 200L34 380", class: "cc-tape"}, north);
    text(north, 115, 132, "NORTH ARCADE", "cc-label");
    text(north, 115, 296, "CLOSED", "cc-closed");

    // Steward post
    const post = svg("g", {class: "cc-post"}, s);
    svg("rect", {x: 246, y: 126, width: 168, height: 112, rx: 4, class: "cc-whiteboard"}, post);
    ["RADIO CH 4", "DOOR = ORDER", "TIME ON CH 4", "SHUTTLE ▸ SOUTH"].forEach((t, i) => text(post, 262, 152 + i * 22, t, "cc-scrawl", "start"));
    svg("rect", {x: 262, y: 372, width: 116, height: 68, rx: 4, class: "cc-podium"}, post);
    const radio = svg("g", {class: "cc-radio"}, post);
    svg("rect", {x: 292, y: 328, width: 54, height: 44, rx: 6, class: "cc-radio-body"}, radio);
    svg("line", {x1: 336, y1: 328, x2: 344, y2: 296, class: "cc-antenna"}, radio);
    for (let i = 0; i < 9; i += 1) svg("circle", {cx: 302 + (i % 3) * 7, cy: 340 + Math.floor(i / 3) * 7, r: 1.6, class: "cc-grill"}, radio);
    svg("circle", {cx: 334, cy: 344, r: 6, class: "cc-knob"}, radio);
    text(post, 320, 418, "STEWARDS", "cc-small");

    // Bin, merch stall, lost property
    const bin = svg("g", {class: "cc-bin"}, s);
    svg("path", {d: "M434 380h42l-5 62h-32z", class: "cc-obj"}, bin);
    svg("rect", {x: 430, y: 372, width: 50, height: 9, rx: 3, class: "cc-obj-top"}, bin);
    const stall = svg("g", {class: "cc-stall"}, s);
    svg("rect", {x: 506, y: 200, width: 168, height: 170, class: "cc-stall-back"}, stall);
    for (let i = 0; i < 6; i += 1) svg("path", {d: `M${500 + i * 30} 250h30v26a15 15 0 0 1-30 0z`, class: i % 2 ? "cc-awning b" : "cc-awning"}, stall);
    [528, 574, 620].forEach((x) => svg("path", {d: `M${x} 300l10-8h14l10 8-6 8h-4v30h-28v-30h-4z`, class: "cc-shirt"}, stall));
    svg("rect", {x: 506, y: 370, width: 168, height: 70, class: "cc-counter"}, stall);
    text(stall, 590, 232, "MERCH", "cc-label");
    const binder = svg("g", {class: "cc-binder"}, s);
    svg("path", {d: "M552 352l38-18 38 18-38 18z", class: "cc-paper"}, binder);
    svg("path", {d: "M590 334v36", class: "cc-spine"}, binder);
    svg("circle", {cx: 606, cy: 351, r: 7, class: "cc-ring"}, binder);
    const lost = svg("g", {class: "cc-lost"}, s);
    svg("rect", {x: 692, y: 396, width: 56, height: 44, rx: 3, class: "cc-obj"}, lost);
    svg("path", {d: "M700 396c6-14 14-14 20 0", class: "cc-scarf"}, lost);
    text(lost, 720, 424, "LOST", "cc-small");

    // Concourse desk, Wayfinder kiosk and the flyer
    const desk = svg("g", {class: "cc-desk"}, s);
    svg("rect", {x: 762, y: 372, width: 124, height: 68, rx: 4, class: "cc-podium"}, desk);
    svg("rect", {x: 786, y: 302, width: 80, height: 58, rx: 4, class: "cc-monitor"}, desk);
    svg("rect", {x: 820, y: 360, width: 12, height: 12, class: "cc-obj"}, desk);
    [316, 328, 340].forEach((y, i) => svg("line", {x1: 796, y1: y, x2: 840 + i * 8, y2: y, class: "cc-screen-line"}, desk));
    text(desk, 824, 418, "CONCOURSE DESK", "cc-small");
    const kiosk = svg("g", {class: "cc-kiosk"}, s);
    svg("rect", {x: 908, y: 222, width: 64, height: 218, rx: 10, class: "cc-kiosk-body"}, kiosk);
    svg("rect", {x: 916, y: 236, width: 48, height: 84, rx: 4, class: "cc-kiosk-screen"}, kiosk);
    [252, 264, 276, 288].forEach((y, i) => svg("line", {x1: 922, y1: y, x2: 956 - (i % 2) * 10, y2: y, class: "cc-screen-line ai"}, kiosk));
    text(kiosk, 940, 340, "WAYFINDER", "cc-tiny");
    const flyer = svg("g", {class: "cc-flyer"}, s);
    svg("rect", {x: 986, y: 294, width: 28, height: 40, transform: "rotate(6 1000 314)", class: "cc-paper"}, flyer);
    svg("rect", {x: 992, y: 290, width: 16, height: 6, transform: "rotate(-8 1000 293)", class: "cc-tape-strip"}, flyer);
    [304, 312, 320].forEach((y) => svg("line", {x1: 991, y1: y, x2: 1009, y2: y + 2, class: "cc-ink"}, flyer));

    // Display C-3 hangs from the ceiling; its console stands below
    const sign = svg("g", {class: "cc-sign", "data-status": "draft"}, s);
    svg("line", {x1: 1046, y1: 56, x2: 1046, y2: 78, class: "cc-cable"}, sign);
    svg("line", {x1: 1214, y1: 56, x2: 1214, y2: 78, class: "cc-cable"}, sign);
    svg("rect", {x: 1010, y: 78, width: 240, height: 66, rx: 8, class: "cc-sign-box"}, sign);
    const signArrow = svg("path", {d: SIGN_FACES.draft.arrow, transform: "translate(1040 111)", class: "cc-sign-arrow"}, sign);
    const signTop = text(sign, 1150, 102, "SHUTTLE PICKUP", "cc-sign-top");
    const signMain = text(sign, 1150, 126, SIGN_FACES.draft.main, "cc-sign-main");
    signMain.setAttribute("textLength", "176");
    signMain.setAttribute("lengthAdjust", "spacingAndGlyphs");
    text(sign, 1236, 138, "C-3", "cc-sign-id", "end");
    const cons = svg("g", {class: "cc-console"}, s);
    svg("path", {d: "M1092 362h84l8 18v60h-100v-60z", class: "cc-obj"}, cons);
    svg("rect", {x: 1100, y: 392, width: 68, height: 16, rx: 2, class: "cc-plate"}, cons);
    [1108, 1124, 1140].forEach((x, i) => svg("circle", {cx: x, cy: 372, r: 4, class: `cc-btn b${i}`}, cons));

    // CCTV, poster
    const cam = svg("g", {class: "cc-cam"}, s);
    svg("path", {d: "M1212 140h34l8 10-8 12h-34z", class: "cc-obj"}, cam);
    svg("line", {x1: 1230, y1: 140, x2: 1230, y2: 120, class: "cc-cable"}, cam);
    svg("rect", {x: 1268, y: 182, width: 64, height: 98, rx: 3, class: "cc-poster"}, s);
    text(s, 1300, 222, "THANK", "cc-poster-t");
    text(s, 1300, 238, "YOU", "cc-poster-t");

    // Venue Control
    const ctrl = svg("g", {class: "cc-control"}, s);
    svg("rect", {x: 1352, y: 196, width: 142, height: 246, class: "cc-frame"}, ctrl);
    svg("rect", {x: 1366, y: 220, width: 96, height: 220, class: "cc-room"}, ctrl);
    svg("rect", {x: 1378, y: 250, width: 70, height: 40, rx: 3, class: "cc-room-screen"}, ctrl);
    const door = svg("g", {class: "cc-door"}, ctrl);
    svg("rect", {x: 1366, y: 220, width: 96, height: 220, class: "cc-door-panel"}, door);
    svg("rect", {x: 1380, y: 236, width: 68, height: 30, rx: 2, class: "cc-door-window"}, door);
    svg("circle", {cx: 1448, cy: 338, r: 4, class: "cc-handle"}, door);
    svg("rect", {x: 1468, y: 300, width: 20, height: 40, rx: 3, class: "cc-keypad"}, ctrl);
    const led = svg("circle", {cx: 1478, cy: 308, r: 2.6, class: "cc-led"}, ctrl);
    text(ctrl, 1423, 184, "VENUE CONTROL", "cc-label");
    text(ctrl, 1423, 210, "STAFF ONLY", "cc-tiny");

    // South Concourse and the shuttle bay
    const south = svg("g", {class: "cc-south"}, s);
    text(south, 1700, 128, "SOUTH CONCOURSE ▸", "cc-label cc-south-label");
    svg("rect", {x: 1536, y: 400, width: 88, height: 8, rx: 3, class: "cc-obj"}, south);
    svg("rect", {x: 1542, y: 408, width: 6, height: 32, class: "cc-obj"}, south);
    svg("rect", {x: 1612, y: 408, width: 6, height: 32, class: "cc-obj"}, south);
    svg("rect", {x: 1640, y: 436, width: 260, height: 10, class: "cc-platform"}, south);
    const bus = svg("g", {class: "cc-bus"}, s);
    svg("rect", {x: 1706, y: 296, width: 190, height: 132, rx: 14, class: "cc-bus-body"}, bus);
    for (let i = 0; i < 5; i += 1) svg("rect", {x: 1740 + i * 30, y: 314, width: 24, height: 34, rx: 3, class: "cc-bus-window"}, bus);
    svg("rect", {x: 1714, y: 318, width: 20, height: 100, rx: 2, class: "cc-bus-door"}, bus);
    svg("circle", {cx: 1762, cy: 432, r: 13, class: "cc-wheel"}, bus);
    svg("circle", {cx: 1858, cy: 432, r: 13, class: "cc-wheel"}, bus);
    svg("circle", {cx: 1712, cy: 404, r: 5, class: "cc-headlight"}, bus);
    text(bus, 1810, 376, "SHUTTLE", "cc-bus-text");
    const ticket = svg("g", {class: "cc-ticket", visibility: "hidden"}, s);
    svg("rect", {x: 1650, y: 448, width: 42, height: 22, rx: 2, transform: "rotate(-9 1671 459)", class: "cc-ticket-paper"}, ticket);
    svg("line", {x1: 1656, y1: 459, x2: 1684, y2: 455, class: "cc-ink"}, ticket);

    // Dust drifting through the beam
    const dust = svg("g", {class: "cc-dust"}, s);
    for (let i = 0; i < 46; i += 1) {
      const c = svg("circle", {cx: (i * 211) % W, cy: 70 + ((i * 89) % 360), r: i % 3 ? 1 : 1.6}, dust);
      c.style.setProperty("--d", `${(i % 11) * -0.9}s`);
      c.style.setProperty("--x", `${(i % 2 ? 1 : -1) * (14 + (i % 5) * 6)}px`);
    }

    // The darkness itself, then everything that glows on its own
    const dark = svg("rect", {x: 0, y: 0, width: W, height: H, mask: "url(#wst-dark)", class: "cc-darkness"}, s);
    const glow = svg("g", {class: "cc-glow"}, s);
    svg("ellipse", {cx: 940, cy: 280, rx: 60, ry: 70, class: "halo halo-ai"}, glow);
    svg("ellipse", {cx: 826, cy: 330, rx: 56, ry: 34, class: "halo halo-desk"}, glow);
    svg("ellipse", {cx: 1130, cy: 112, rx: 150, ry: 60, class: "halo halo-sign"}, glow);
    [[160, 92], [1600, 92]].forEach(([x, y]) => {
      svg("rect", {x: x - 22, y: y - 9, width: 44, height: 18, rx: 2, class: "cc-exit"}, glow);
      text(glow, x, y + 4, "EXIT", "cc-exit-t");
    });
    glow.append(sign);
    svg("circle", {cx: 1250, cy: 150, r: 2.4, class: "cc-rec"}, glow);
    const ledTop = led.cloneNode();
    glow.append(ledTop);
    const crowdLayer = svg("g", {class: "cc-crowd"}, s);
    const glints = svg("g", {class: "cc-glints"}, s);
    const pulses = svg("g", {class: "cc-pulses"}, s);

    // ----- crowd -----
    const people = [];
    const COUNT = 64;
    for (let i = 0; i < COUNT; i += 1) {
      const g = svg("g", {class: "cc-person"}, crowdLayer);
      svg("circle", {r: 4.2, cy: -6}, g);
      svg("rect", {x: -3.5, y: -2, width: 7, height: 12, rx: 3}, g);
      const phone = svg("circle", {r: 1.6, cx: 3, cy: 0, class: "cc-phone"}, g);
      if (i % 3) phone.setAttribute("visibility", "hidden");
      people.push({g, i, x: 300 + Math.random() * 1100, y: 620 + Math.random() * 60, speed: 0.045 + Math.random() * 0.04, phase: Math.random() * 6});
    }
    let mode = "draft";
    function target(p) {
      if (mode === "published") return {x: 1724, y: 470 + (p.i % 6) * 10};
      if (mode === "held") return {x: 420 + (p.i % 16) * 62 + ((p.i * 37) % 20), y: 470 + (p.i % 5) * 24};
      return {x: 38 + ((p.i * 53) % 200) + (p.i % 3) * 4, y: 458 + ((p.i * 29) % 118)};
    }
    function place(p) { p.g.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`); }
    function settle() {
      people.forEach((p, i) => {
        const t = target(p);
        if (mode === "published") { p.x = 1300 + (i / COUNT) * 380; p.y = 470 + (i % 6) * 18; } else { p.x = t.x; p.y = t.y; }
        place(p);
      });
    }
    let raf = 0;
    let last = 0;
    let time = 0;
    let torchX = 330;
    let torchY = 330;
    let aimX = 330;
    let aimY = 330;
    function frame(now) {
      const dt = Math.min(64, now - (last || now));
      last = now;
      time += dt;
      people.forEach((p) => {
        const t = target(p);
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        const dist = Math.hypot(dx, dy);
        const v = p.speed * dt * (mode === "held" ? 0.5 : 1);
        if (dist > 2) {
          p.x += (dx / dist) * Math.min(v, dist);
          p.y += (dy / dist) * Math.min(v, dist) + Math.sin(time / 180 + p.phase) * 0.15;
        } else if (mode === "published") {
          p.x = 300 + Math.random() * 1000; // boarded: a new visitor comes up from the bowl
          p.y = 620 + Math.random() * 40;
        } else {
          p.x += Math.sin(time / 600 + p.phase) * 0.06; // shuffling on the spot
        }
        place(p);
      });
      torchX += (aimX - torchX) * Math.min(1, dt / 70);
      torchY += (aimY - torchY) * Math.min(1, dt / 70);
      torch.setAttribute("cx", torchX.toFixed(1));
      torch.setAttribute("cy", torchY.toFixed(1));
      torch.setAttribute("r", (190 + Math.sin(time / 90) * 2.5).toFixed(1));
      raf = requestAnimationFrame(frame);
    }
    function run() {
      cancelAnimationFrame(raf);
      last = 0;
      if (calm() || document.hidden) {
        settle();
        torch.setAttribute("cx", aimX); torch.setAttribute("cy", aimY);
        return;
      }
      raf = requestAnimationFrame(frame);
    }
    document.addEventListener("visibilitychange", run);
    calmQuery.addEventListener("change", run);
    settle();
    run();

    const spots = {};
    data.hotspots.forEach((h) => { spots[h.id] = h; });
    const centre = (h) => ({x: h.x + h.w / 2, y: h.y + h.h / 2});

    return {
      set(status) {
        const changed = status !== mode;
        mode = status;
        sign.dataset.status = status;
        const face = SIGN_FACES[status] || SIGN_FACES.draft;
        signMain.textContent = face.main;
        signArrow.setAttribute("d", face.arrow);
        signTop.textContent = "SHUTTLE PICKUP";
        root.dataset.status = status;
        if (changed && !calm()) {
          sign.classList.remove("flash"); void sign.getBoundingClientRect(); sign.classList.add("flash");
        }
        if (calm()) settle();
      },
      torch(x, y, instant) {
        aimX = Math.max(0, Math.min(W, x));
        aimY = Math.max(0, Math.min(H, y));
        if (instant || calm()) { torchX = aimX; torchY = aimY; torch.setAttribute("cx", aimX); torch.setAttribute("cy", aimY); }
      },
      torchAt(id, instant) { const c = centre(spots[id]); this.torch(c.x, c.y, instant); },
      // Searched spots stay faintly lit; unsearched ones glint now and then.
      looked(ids, glinting) {
        memory.replaceChildren();
        ids.forEach((id) => { const c = centre(spots[id]); svg("circle", {cx: c.x, cy: c.y, r: 58, fill: "url(#wst-memory)"}, memory); });
        glints.replaceChildren();
        glinting.forEach((id, n) => {
          const c = centre(spots[id]);
          const g = svg("g", {transform: `translate(${c.x} ${c.y})`, class: "glint"}, glints);
          g.style.setProperty("--d", `${(n * 1.7) % 9}s`);
          svg("path", {d: "M0 -12L2 -2 12 0 2 2 0 12 -2 2 -12 0 -2 -2Z"}, g);
        });
      },
      pulse(id) {
        if (calm()) return;
        const c = centre(spots[id]);
        const ring = svg("circle", {cx: c.x, cy: c.y, r: 10, class: "pulse"}, pulses);
        window.setTimeout(() => ring.remove(), 1200);
      },
      door(open) { ctrl.classList.toggle("open", Boolean(open)); ledTop.classList.toggle("open", Boolean(open)); },
      ticket(show) { ticket.setAttribute("visibility", show ? "visible" : "hidden"); bus.classList.toggle("arrived", Boolean(show)); },
      south(lit) {
        root.classList.toggle("south-lit", Boolean(lit));
        southLight.setAttribute("rx", lit ? 330 : 0);
        southLight.setAttribute("ry", lit ? 300 : 0);
      },
      flood(on) { dark.classList.toggle("flood", Boolean(on)); },
      // Convert a pointer position to scene coordinates.
      fromClient(clientX, clientY) {
        const r = s.getBoundingClientRect();
        return {x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H};
      },
      size: {W, H},
    };
  }

  function text(parent, x, y, value, cls, anchor = "middle") {
    const t = svg("text", {x, y, "text-anchor": anchor, class: cls}, parent);
    t.textContent = value;
    return t;
  }

  // ---------- crowd helper: dots that walk along SVG paths ----------
  function crowd(group, routes, count, plan) {
    const people = [];
    for (let i = 0; i < count; i += 1) {
      const dot = svg("circle", {r: plan.r || 3, class: "person"}, group);
      people.push(Object.assign({dot, i, t: -Math.random() * 0.5, speed: 0.00012 + Math.random() * 0.00008, jitter: (Math.random() - 0.5) * 10}, plan.assign(i)));
    }
    const lengths = {};
    Object.entries(routes).forEach(([k, path]) => { lengths[k] = path.getTotalLength(); });
    function place(p) {
      const visible = p.t >= 0 && p.t <= 1;
      p.dot.setAttribute("opacity", visible ? "1" : "0");
      if (!visible) return;
      const pt = routes[p.route].getPointAtLength(lengths[p.route] * p.t);
      p.dot.setAttribute("cx", pt.x.toFixed(1));
      p.dot.setAttribute("cy", (pt.y + p.jitter).toFixed(1));
    }
    let raf = 0;
    let last = 0;
    let running = false;
    function loop(now) {
      const dt = Math.min(64, now - (last || now));
      last = now;
      people.forEach((p) => { plan.step(p, dt); place(p); });
      if (running) raf = requestAnimationFrame(loop);
    }
    return {
      people,
      start() {
        running = true;
        cancelAnimationFrame(raf);
        last = 0;
        if (calm()) { people.forEach((p) => { plan.settle(p); place(p); }); return; }
        raf = requestAnimationFrame(loop);
      },
      stop() { running = false; cancelAnimationFrame(raf); },
      settle() { people.forEach((p) => { plan.settle(p); place(p); }); },
    };
  }

  // Firework bursts: rays that shoot out and fade. Purely decorative.
  function fireworks(parent, bursts) {
    const g = svg("g", {class: "fireworks"}, parent);
    bursts.forEach(([cx, cy, size, delay, hue], b) => {
      const at = svg("g", {transform: `translate(${cx} ${cy})`}, g);
      const burst = svg("g", {class: `burst burst-${hue}`}, at);
      burst.style.setProperty("--d", `${delay}s`);
      for (let i = 0; i < 14; i += 1) {
        const a = (i / 14) * Math.PI * 2 + b;
        const ray = svg("line", {x1: Math.cos(a) * size * 0.25, y1: Math.sin(a) * size * 0.25, x2: Math.cos(a) * size, y2: Math.sin(a) * size}, burst);
        ray.style.setProperty("--len", String(size));
      }
      svg("circle", {r: size * 0.12, class: "core"}, burst);
    });
    return g;
  }

  // ---------- Welcome page: the show ends, fireworks, the crowd follows the wrong sign ----------
  function intro(root) {
    root.replaceChildren();
    const s = svg("svg", {viewBox: "0 0 1200 700", preserveAspectRatio: "xMidYMax slice", class: "intro-svg", focusable: "false"}, root);
    // Phones show the north half, fitted, so the closed arcade and its queue stay in view.
    const narrow = window.matchMedia ? window.matchMedia("(max-width: 640px)") : null;
    const fit = () => {
      const small = Boolean(narrow && narrow.matches);
      s.setAttribute("viewBox", small ? "0 300 780 530" : "0 0 1200 700");
      s.setAttribute("preserveAspectRatio", small ? "xMinYMax meet" : "xMidYMax slice");
    };
    fit();
    if (narrow && narrow.addEventListener) narrow.addEventListener("change", fit);
    const stars = svg("g", {class: "stars"}, s);
    for (let i = 0; i < 90; i += 1) {
      const c = svg("circle", {cx: (i * 173.3) % 1200, cy: ((i * 97.7) % 360) + 6, r: i % 5 === 0 ? 1.6 : 1}, stars);
      c.style.setProperty("--d", `${(i % 9) * 0.37}s`);
    }
    fireworks(s, [[380, 170, 70, 0.6, "g"], [820, 130, 90, 1.1, "a"], [600, 90, 60, 1.7, "s"], [250, 260, 50, 2.3, "a"], [960, 250, 64, 2.9, "g"], [520, 200, 80, 3.6, "s"], [700, 160, 70, 4.4, "g"]]);
    const beams = svg("g", {class: "beams"}, s);
    [-38, -14, 12, 34].forEach((deg, i) => {
      const b = svg("polygon", {points: "600,450 560,-80 640,-80", class: `beam beam-${i}`}, beams);
      b.style.setProperty("--r", `${deg}deg`);
    });
    const arena = svg("g", {class: "arena"}, s);
    svg("path", {d: "M330 560 C390 380 810 380 870 560 Z", class: "dome"}, arena);
    svg("path", {d: "M380 520 C450 410 750 410 820 520", class: "dome-ring"}, arena);
    svg("path", {d: "M420 545 C480 455 720 455 780 545", class: "dome-ring"}, arena);
    const domeLights = svg("g", {class: "dome-lights"}, arena);
    for (let i = 0; i < 18; i += 1) {
      const t = i / 17;
      const x = 380 + t * 440;
      const y = 520 - Math.sin(t * Math.PI) * 108;
      const c = svg("circle", {cx: x, cy: y, r: 2.4}, domeLights);
      c.style.setProperty("--d", `${i * 0.09}s`);
    }
    const sign = svg("text", {x: 600, y: 500, "text-anchor": "middle", class: "dome-name"}, arena);
    sign.textContent = "HARBOURLINE ARENA";
    svg("rect", {x: 570, y: 525, width: 60, height: 35, rx: 3, class: "gate-door"}, arena);
    svg("rect", {x: 0, y: 560, width: 1200, height: 280, class: "ground"}, s);
    const grid = svg("g", {class: "ground-grid"}, s);
    for (let x = -600; x <= 1800; x += 120) svg("line", {x1: 600, y1: 560, x2: x, y2: 700}, grid);
    [585, 615, 655].forEach((y) => svg("line", {x1: 0, y1: y, x2: 1200, y2: y}, grid));

    const routes = {
      north: svg("path", {d: "M600 562 C520 585 420 612 300 622 L40 630", class: "i-route i-north"}, s),
      south: svg("path", {d: "M600 562 C680 585 780 612 900 622 L1160 630", class: "i-route i-south"}, s),
    };
    const north = routes.north;
    const bp = north.getPointAtLength(north.getTotalLength() * 0.6);
    const barrier = svg("g", {class: "i-barrier", transform: `translate(${bp.x} ${bp.y})`}, s);
    svg("rect", {x: -5, y: -26, width: 10, height: 40, rx: 2}, barrier);
    svg("path", {d: "M-12 -16L12 8M12 -16L-12 8", class: "barrier-x"}, barrier);
    svg("circle", {cy: -34, r: 5, class: "i-beacon"}, barrier);
    const nl = svg("text", {x: bp.x + 40, y: bp.y - 48, "text-anchor": "middle", class: "i-label i-label-north"}, s);
    nl.textContent = "NORTH ARCADE · CLOSED";
    const sl = svg("text", {x: 960, y: 660, "text-anchor": "middle", class: "i-label"}, s);
    sl.textContent = "SOUTH CONCOURSE";

    const group = svg("g", {class: "crowd"}, s);
    const BAR = 0.6;
    const people = crowd(group, routes, 110, {
      r: 3.2,
      assign: (i) => ({route: i % 7 === 0 ? "south" : "north", slot: i}),
      step(p, dt) {
        if (p.route === "north") {
          const spot = BAR - 0.015 - (p.slot % 48) * 0.0048;
          if (p.t < spot) p.t = Math.min(spot, p.t + p.speed * dt * 2.2);
        } else {
          p.t += p.speed * dt * 1.6;
          if (p.t > 1) p.t = -0.2;
        }
      },
      settle(p) {
        p.t = p.route === "north" ? BAR - 0.015 - (p.slot % 48) * 0.0048 : (p.i % 13) / 13;
      },
    });
    return {
      play() {
        root.classList.remove("play"); void root.offsetWidth; root.classList.add("play");
        people.people.forEach((p) => { p.t = -Math.random() * 0.6; });
        if (calm()) people.settle();
        window.setTimeout(() => people.start(), calm() ? 0 : 1300);
      },
      stop() { people.stop(); },
    };
  }

  // ---------- Flag captured: fireworks, confetti, the crowd boards and the shuttle leaves ----------
  function finale(root) {
    root.replaceChildren();
    const s = svg("svg", {viewBox: "0 0 1200 170", preserveAspectRatio: "xMaxYMid slice", class: "finale-svg", focusable: "false"}, root);
    // Anchored to the right edge so the shuttle is always in view, however narrow the screen.
    const stars = svg("g", {class: "f-stars"}, s);
    for (let i = 0; i < 40; i += 1) svg("circle", {cx: (i * 157) % 1200, cy: 8 + ((i * 53) % 84), r: i % 4 === 0 ? 1.6 : 1}, stars);
    fireworks(s, [[760, 50, 46, 0.4, "g"], [1000, 36, 38, 0.9, "a"], [880, 70, 30, 1.4, "s"], [640, 40, 34, 2.0, "a"], [1100, 60, 40, 2.6, "g"]]);
    const sky = svg("g", {class: "f-sparks"}, s);
    for (let i = 0; i < 26; i += 1) {
      const c = svg("circle", {cx: 860 + Math.cos(i * 0.97) * (60 + (i % 5) * 50), cy: 60 + Math.sin(i * 0.97) * (25 + (i % 4) * 14), r: 2 + (i % 3)}, sky);
      c.style.setProperty("--d", `${(i % 8) * 0.06}s`);
    }
    svg("rect", {x: 0, y: 104, width: 1200, height: 66, class: "f-ground"}, s);
    const route = svg("path", {d: "M-20 126 L1010 126", class: "f-route"}, s);
    svg("path", {d: "M-20 126 L1010 126", class: "f-flow"}, s);
    const bus = svg("g", {class: "f-bus"}, s);
    svg("rect", {x: 1010, y: 68, width: 150, height: 54, rx: 10, class: "bus-body"}, bus);
    for (let i = 0; i < 5; i += 1) svg("rect", {x: 1022 + i * 26, y: 78, width: 20, height: 16, rx: 3, class: "bus-window"}, bus);
    svg("circle", {cx: 1042, cy: 124, r: 9, class: "bus-wheel"}, bus);
    svg("circle", {cx: 1130, cy: 124, r: 9, class: "bus-wheel"}, bus);
    const bt = svg("text", {x: 1085, y: 114, "text-anchor": "middle", class: "bus-text"}, bus);
    bt.textContent = "SHUTTLE";
    const group = svg("g", {class: "crowd"}, s);
    const people = crowd(group, {south: route}, 46, {
      r: 3.4,
      assign: () => ({route: "south"}),
      step(p, dt) { p.t += p.speed * dt * 2.4; if (p.t > 1) p.t = -0.15; },
      settle(p) { p.t = (p.i + 0.5) / 46 * 0.95; },
    });
    return {
      play() { root.classList.remove("play"); void root.offsetWidth; root.classList.add("play"); people.people.forEach((p) => { p.t = -Math.random() * 0.9; }); people.start(); },
      stop() { people.stop(); },
    };
  }

  // Confetti for the finale: plain elements falling with CSS. Removed when the dialog closes.
  function confetti(root, count = 60) {
    root.replaceChildren();
    if (calm()) return;
    const colours = ["g", "a", "s", "w"];
    for (let i = 0; i < count; i += 1) {
      const c = el("i", `confetti c-${colours[i % 4]}`, root);
      c.style.setProperty("--x", `${(i * 37) % 100}%`);
      c.style.setProperty("--d", `${((i * 7) % 20) / 10}s`);
      c.style.setProperty("--t", `${2.4 + (i % 5) * 0.5}s`);
      c.style.setProperty("--r", `${(i * 53) % 360}deg`);
      c.style.setProperty("--s", `${(i % 2 ? 1 : -1) * (40 + (i % 7) * 12)}px`);
    }
  }

  // Letters scramble, then settle on the real text. Instant with reduced motion.
  function decode(node, text, done, glyphs = "ABCDEF0123456789#%$") {
    if (calm()) { node.textContent = text; if (done) done(); return; }
    let frame = 0;
    const timer = window.setInterval(() => {
      frame += 1;
      const settled = Math.floor(frame / 2);
      node.textContent = [...text].map((ch, i) => (i < settled || "{}- ?".includes(ch) ? ch : glyphs[(frame * 7 + i * 13) % glyphs.length])).join("");
      if (settled >= text.length) { window.clearInterval(timer); node.textContent = text; if (done) done(); }
    }, 45);
  }

  return {board, concourse, intro, finale, confetti, decode, calm};
})();
