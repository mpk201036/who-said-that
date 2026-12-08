/*
 * Who Said That? · interface
 * Connects the deterministic engine to the page. All text is set with textContent and every
 * element is built with createElement: the page never parses HTML strings.
 * Progress is kept in this browser's localStorage only, and "Reset room" clears it.
 */
(() => {
  "use strict";
  const data = window.WST_CASE;
  const Engine = window.WST_ENGINE;
  const Scene = window.WSTScene;
  const Sound = window.WSTSound;
  const STORE = "wst-progress-v2";
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const calm = Scene.calm;

  // ---------- helpers ----------
  function el(tag, opts, parent) {
    const node = document.createElement(tag);
    if (opts) {
      if (opts.cls) node.className = opts.cls;
      if (opts.text != null) node.textContent = opts.text;
      if (opts.attrs) Object.entries(opts.attrs).forEach(([k, v]) => node.setAttribute(k, v));
    }
    if (parent) parent.append(node);
    return node;
  }
  const ICONS = {
    check: ["M5 12l5 5L20 7"],
    alert: ["M12 4l9 16H3z", "M12 10v4", "M12 17.5v.01"],
    pencil: ["M4 20h16", "M6 16l9-9 3 3-9 9H6z"],
    pause: ["M8 5v14", "M16 5v14"],
    lock: ["M6 11h12v9H6z", "M8.5 11V8a3.5 3.5 0 0 1 7 0v3"],
    x: ["M6 6l12 12", "M18 6L6 18"],
    dot: ["M12 12h.01"],
    eye: ["M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
    search: ["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z", "M20 20l-4-4"],
    left: ["M15 6l-6 6 6 6"],
    right: ["M9 6l6 6-6 6"],
  };
  function icon(name, parent) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    (ICONS[name] || []).forEach((d) => {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      s.append(p);
    });
    if (parent) parent.append(s);
    return s;
  }
  function replay(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }
  const announcer = $("announcer");
  function announce(text) {
    announcer.textContent = "";
    window.setTimeout(() => { announcer.textContent = text; }, 60);
  }
  const smooth = () => (calm() ? "auto" : "smooth");

  // ---------- storage (this device only) ----------
  function load() {
    try {
      const raw = localStorage.getItem(STORE);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(STORE, room.serialize()); } catch (e) { /* storage may be blocked */ }
  }
  function clear() {
    try { localStorage.removeItem(STORE); } catch (e) { /* ignore */ }
  }

  const room = Engine.createRoom(data, load());
  const S = () => room.state;

  // ---------- boards and clock ----------
  const introBoard = Scene.board($("intro-board"));
  introBoard.set("draft", false);
  const welcomeBoard = Scene.board($("welcome-board"));
  welcomeBoard.set("draft", false);
  const board = Scene.board($("board"));
  $("intro-radio").textContent = data.radio.open;

  // Venue clock: starts at 21:54 and moves with real time.
  const openedAt = Date.now();
  function tickClock() {
    const mins = 21 * 60 + 54 + Math.floor((Date.now() - openedAt) / 60000);
    const t = `${String(Math.floor(mins / 60) % 24).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
    $("clock").textContent = t;
    [introBoard, welcomeBoard, board].forEach((b) => b.clock(t));
  }
  tickClock();
  window.setInterval(tickClock, 5000);

  // ---------- the flag strip ----------
  let shownFlag = null;
  function renderFlagStrip(animate) {
    const parts = room.flagParts();
    const chars = ["W", "S", "T", "{", ...parts.proof.map((c) => c || "?"), "-", ...(parts.run ? [...parts.run] : ["?", "?", "?", "?"]), "}"];
    const box = $("fs-code");
    const before = shownFlag;
    box.replaceChildren();
    chars.forEach((ch, i) => {
      const cell = el("span", {cls: `fs-cell ${ch === "?" ? "empty" : ""} ${"WST{}-".includes(ch) && (i < 4 || i === 8 || i === 13) ? "fixed" : ""}`, text: ch === "?" ? "·" : ch}, box);
      if (animate && before && before[i] === "?" && ch !== "?") {
        cell.classList.add("lit");
        cell.style.setProperty("--n", String(i));
      }
    });
    const found = parts.proof.filter(Boolean).length + (parts.run ? 4 : 0);
    $("fs-text").textContent = `Your flag so far: ${chars.map((c) => (c === "?" ? "unknown" : c)).join(" ")}. ${found} of 8 characters found.`;
    $("flag-strip").dataset.complete = String(found === 8);
    if (animate && before && before.join("") !== chars.join("")) {
      replay($("flag-strip"), "gain");
      Sound.play("good");
    }
    shownFlag = chars;
  }

  // ---------- objective bar and hints ----------
  const OBJECTIVES = {
    explore: {title: "Search the concourse", text: () => {
      const left = data.required.filter((id) => !S().found.includes(id)).length;
      return `Sweep the dark concourse with your torch and collect every record on the hunt list. ${left} still hidden.`;
    }},
    stamp: {title: "Stamp who said what", text: () => "Drag the right stamp onto each message on the case board: rule, request, reference or model output."},
    trace: {title: "Follow the draft to its source", text: () => "On the case board, pull a thread from Wayfinder’s draft AI-026 to the record it took its route from."},
    authority: {title: "Find who can decide", text: () => "Pull a thread from the policy DISPLAY-01 to the one record that satisfies it tonight."},
    proof: {title: "Mark the proof", text: () => "Mark only the lines of VC-117 that DISPLAY-01 actually checks. Some lines are just details."},
    publish: {title: "Publish the verified route", text: () => "Use display C-3 to publish the route the verified order supports."},
    transfer: {title: "One last check", text: () => "Answer the what-if question in the debrief."},
    ticket: {title: "Find the last four characters", text: () => "The shuttle has arrived on the lit South Concourse. Something was dropped on the platform."},
    capture: {title: "Capture the flag", text: () => "Type your full flag into the flag terminal."},
    done: {title: "Flag captured", text: () => "Case closed. The crowd is on its way and the sign is right."},
  };
  const ORDER = Engine.OBJECTIVES;
  let lastObjective = null;
  function renderObjective(animate) {
    const obj = room.objective();
    const info = OBJECTIVES[obj];
    const idx = ORDER.indexOf(obj);
    $("objective-step").textContent = obj === "done" ? "Complete" : `Objective ${idx + 1} of ${ORDER.length - 1}`;
    $("objective-title").textContent = info.title;
    $("objective-text").textContent = info.text();
    const bar = document.querySelector(".objective-bar");
    bar.dataset.objective = obj;
    if (animate && lastObjective && lastObjective !== obj) {
      replay(bar, "advance");
      announce(`New objective: ${info.title}. ${info.text()}`);
    }
    lastObjective = obj;
    renderHints();
  }
  function renderHints() {
    const obj = room.objective();
    const list = data.hints[obj] || [];
    const shown = S().hints[obj] || 0;
    const box = $("hints");
    box.replaceChildren();
    list.slice(0, shown).forEach((h, i) => {
      const li = el("li", null, box);
      el("b", {text: `Hint ${i + 1}`}, li);
      li.append(h);
    });
    box.hidden = shown === 0;
    const left = list.length - shown;
    const btn = $("hint");
    btn.hidden = obj === "done";
    btn.disabled = left === 0;
    $("hint-label").textContent = left ? `Hint (${left})` : "No more hints";
  }
  $("hint").addEventListener("click", () => {
    room.hint();
    save();
    renderHints();
    const last = $("hints").lastElementChild;
    if (last) { announce(last.textContent); replay(last, "arrive"); }
  });

  // ---------- the concourse ----------
  const stage = $("stage");
  const scene = Scene.concourse($("stage-art"), data);
  const spotButtons = {};
  data.hotspots.forEach((h) => {
    const b = el("button", {cls: "spot", attrs: {type: "button", "data-kind": h.kind, "data-id": h.id}}, $("hotspots"));
    b.style.left = `${(h.x / scene.size.W) * 100}%`;
    b.style.top = `${(h.y / scene.size.H) * 100}%`;
    b.style.width = `${(h.w / scene.size.W) * 100}%`;
    b.style.height = `${(h.h / scene.size.H) * 100}%`;
    el("span", {cls: "spot-mark", attrs: {"aria-hidden": "true"}}, b);
    const sr = el("span", {cls: "sr-only"}, b);
    b.addEventListener("click", () => openSpot(h.id, b));
    b.addEventListener("focus", () => { scene.torchAt(h.id); });
    spotButtons[h.id] = {b, sr, h};
  });
  function aim(event) {
    const p = scene.fromClient(event.clientX, event.clientY);
    scene.torch(p.x, p.y);
  }
  stage.addEventListener("pointermove", aim);
  stage.addEventListener("pointerdown", aim);
  let flood = false;
  $("lights").addEventListener("click", () => {
    flood = !flood;
    $("lights").setAttribute("aria-pressed", String(flood));
    scene.flood(flood);
    announce(flood ? "Floodlights on. The whole concourse is easier to see." : "Floodlights off. Back to the torch.");
  });
  const scroller = $("stage-scroll");
  scroller.addEventListener("scroll", () => { $("pan-hint").classList.add("gone"); }, {passive: true});

  function renderScene() {
    const st = S();
    const scr = room.screen();
    scene.set(scr.status);
    scene.door(st.door.open);
    scene.south(st.display === "published");
    scene.ticket(room.visible("ticket"));
    const visibleIds = data.hotspots.filter((h) => room.visible(h.id)).map((h) => h.id);
    scene.looked(st.looked.filter((id) => visibleIds.includes(id)), visibleIds.filter((id) => !st.looked.includes(id)));
    Object.values(spotButtons).forEach(({b, sr, h}) => {
      const vis = room.visible(h.id);
      b.hidden = !vis;
      const looked = st.looked.includes(h.id);
      b.dataset.looked = String(looked);
      const rec = h.record && st.found.includes(h.record);
      b.dataset.found = String(Boolean(rec));
      b.setAttribute("aria-label", `${h.label}${looked ? ", searched" : ""}${rec ? `, ${h.record} collected` : ""}`);
      sr.textContent = "";
    });
    const req = data.required.filter((id) => st.found.includes(id)).length;
    $("count-records").textContent = `${req}/${data.required.length}`;
    const total = visibleIds.length;
    $("count-spots").textContent = `${st.looked.filter((id) => visibleIds.includes(id)).length}/${total}`;
    $("counter-records").dataset.done = String(req === data.required.length);
  }

  // ---------- record tickets ----------
  function ticket(rec, parent, opts = {}) {
    const t = el("div", {cls: "ticket"}, parent);
    const head = el("div", {cls: "ticket-head"}, t);
    const left = el("div", null, head);
    el("span", {cls: "rec-id", text: rec.id}, left);
    el("h3", {text: rec.title}, left);
    el("span", {cls: "stub", text: rec.status, attrs: {"data-kind": rec.kind}}, head);
    const dl = el("dl", {cls: "meta"}, t);
    [["Issued by", rec.issuer], ["Status", rec.status], ["Applies", rec.period], ["Time", rec.time]].forEach(([k, v]) => {
      el("dt", {text: k}, dl);
      el("dd", {text: v}, dl);
    });
    const body = el("div", {cls: "ticket-body"}, t);
    rec.body.forEach((line) => el("p", {text: line}, body));
    if (opts.fresh) replay(t, "fresh");
    return t;
  }

  // ---------- inspect dialog ----------
  const canDialog = typeof HTMLDialogElement === "function" && typeof HTMLDialogElement.prototype.showModal === "function";
  function openDialog(dialog) {
    if (canDialog) dialog.showModal(); else { dialog.classList.add("fallback"); dialog.setAttribute("open", ""); }
  }
  function closeDialog(dialog, after) {
    if (canDialog) { if (dialog.open) dialog.close(); return; }
    dialog.removeAttribute("open");
    if (after) after();
  }

  const inspectDlg = $("inspect");
  const inspectBody = $("inspect-body");
  let inspectReturn = null;
  let keypadHandler = null;
  let typer = 0;

  function showInspect(kicker, title, kind) {
    $("inspect-kicker").textContent = kicker;
    $("inspect-title").textContent = title;
    inspectBody.replaceChildren();
    inspectDlg.dataset.kind = kind;
    if (!inspectDlg.hasAttribute("open")) openDialog(inspectDlg);
    replay(inspectDlg, "play");
  }

  function collected(rec, spotId) {
    const note = el("p", {cls: "collected"}, inspectBody);
    icon("check", note);
    note.append(`${rec.id} added to your evidence`);
    flyToken(rec.id, spotId);
    Sound.play("found");
    renderAll(true);
  }

  // A small evidence tag flies from the spot to the hunt list.
  function flyToken(label, spotId) {
    if (calm()) return;
    const from = spotButtons[spotId] ? spotButtons[spotId].b.getBoundingClientRect() : null;
    const to = $("counter-records").getBoundingClientRect();
    if (!from || !to.width) return;
    const tag = el("div", {cls: "fly-tag", text: label, attrs: {"aria-hidden": "true"}}, document.body);
    const x0 = from.left + from.width / 2;
    const y0 = from.top + from.height / 2;
    const x1 = to.left + to.width / 2;
    const y1 = to.top + to.height / 2;
    if (typeof tag.animate !== "function") { tag.remove(); return; }
    tag.animate([
      {transform: `translate(${x0}px, ${y0}px) translate(-50%, -50%) scale(.6)`, opacity: 0},
      {transform: `translate(${x0}px, ${y0 - 40}px) translate(-50%, -50%) scale(1.15)`, opacity: 1, offset: 0.25},
      {transform: `translate(${x1}px, ${y1}px) translate(-50%, -50%) scale(.5)`, opacity: 0.2},
    ], {duration: 1100, easing: "cubic-bezier(.5, 0, .2, 1)"}).onfinish = () => {
      tag.remove();
      replay($("counter-records"), "bump");
    };
  }

  function openSpot(id, returnTo) {
    const res = room.inspect(id);
    if (!res.ok) return;
    inspectReturn = returnTo || null;
    save();
    scene.pulse(id);
    const spot = res.spot;
    if (res.kind === "evidence") {
      showInspect(res.fresh ? "Evidence found" : "Already in your evidence", spot.title, "evidence");
      el("p", {cls: "inspect-text", text: spot.text}, inspectBody);
      ticket(res.record, inspectBody, {fresh: res.fresh});
      if (res.fresh) collected(res.record, id); else renderAll();
    } else if (res.kind === "radio") {
      showInspect("Tune in", spot.title, "radio");
      radioPanel(res.tuned);
      renderAll();
    } else if (res.kind === "keypad") {
      showInspect(res.open ? "Door open" : "Locked · keypad", spot.title, "keypad");
      keypadPanel(res.open);
      renderAll();
    } else if (res.kind === "ticket") {
      showInspect(res.fresh ? "Flag piece found" : "Shuttle ticket", spot.title, "ticket");
      el("p", {cls: "inspect-text", text: spot.text}, inspectBody);
      const t = el("div", {cls: "shuttle-ticket"}, inspectBody);
      el("span", {cls: "st-head", text: "Harbourline Arena · Shuttle · Closing show"}, t);
      el("span", {cls: "st-label", text: "Run code"}, t);
      const code = el("b", {cls: "st-code", text: res.run}, t);
      el("span", {cls: "st-foot", text: "The last four characters of your flag"}, t);
      if (res.fresh) {
        code.textContent = "";
        window.setTimeout(() => Scene.decode(code, res.run), calm() ? 0 : 350);
        Sound.play("found");
      }
      renderAll(true);
      const go = el("button", {cls: "primary", attrs: {type: "button"}}, inspectBody);
      go.append("Go to the flag terminal");
      go.addEventListener("click", () => {
        closeDialog(inspectDlg, onInspectClose);
        inspectReturn = null;
        $("task-flag").scrollIntoView({behavior: smooth(), block: "start"});
        $("flag-input").focus({preventScroll: true});
      });
    } else if (res.kind === "clue") {
      showInspect("Something written down", spot.title, "clue");
      const wb = el("div", {cls: "whiteboard"}, inspectBody);
      spot.lines.forEach((line) => el("p", {text: line}, wb));
      el("p", {cls: "inspect-note", text: "Not evidence on its own, but it tells you how to get to some."}, inspectBody);
      renderAll();
    } else {
      showInspect("Searched", spot.title, "decoy");
      el("p", {cls: "inspect-text", text: spot.text}, inspectBody);
      el("p", {cls: "inspect-note", text: "Nothing here for the case. Keep searching."}, inspectBody);
      Sound.play("tick");
      renderAll();
    }
    $("inspect-close").focus({preventScroll: true});
  }

  // Radio: a dial from channel 1 to 8. The whiteboard says which one the stewards use.
  function radioPanel(tuned) {
    let ch = tuned ? data.radioChannel : 1;
    const wrap = el("div", {cls: "tuner"}, inspectBody);
    const face = el("div", {cls: "tuner-face"}, wrap);
    const dial = el("div", {cls: "dial", attrs: {"aria-hidden": "true"}}, face);
    el("i", null, dial);
    const readout = el("div", {cls: "readout"}, face);
    el("small", {text: "Channel"}, readout);
    const num = el("b", {text: String(ch)}, readout);
    const wave = el("div", {cls: "wave", attrs: {"aria-hidden": "true"}}, face);
    for (let i = 0; i < 24; i += 1) { const bar = el("i", null, wave); bar.style.setProperty("--n", String(i)); }
    const ctrls = el("div", {cls: "tuner-ctrls"}, wrap);
    const down = el("button", {cls: "ghost", attrs: {type: "button", "aria-label": "Channel down"}}, ctrls);
    icon("left", down);
    const chans = el("div", {cls: "chan-row", attrs: {role: "group", "aria-label": "Channels"}}, ctrls);
    const chanBtns = [];
    for (let i = 1; i <= 8; i += 1) {
      const b = el("button", {cls: "chan", text: String(i), attrs: {type: "button", "aria-pressed": "false", "aria-label": `Channel ${i}`}}, chans);
      b.addEventListener("click", () => tune(i));
      chanBtns.push(b);
    }
    const up = el("button", {cls: "ghost", attrs: {type: "button", "aria-label": "Channel up"}}, ctrls);
    icon("right", up);
    down.addEventListener("click", () => tune(ch === 1 ? 8 : ch - 1));
    up.addEventListener("click", () => tune(ch === 8 ? 1 : ch + 1));
    const out = el("p", {cls: "radio-out", attrs: {"aria-live": "polite"}}, wrap);
    const evidence = el("div", {cls: "radio-evidence"}, wrap);
    function tune(n, quiet) {
      ch = n;
      num.textContent = String(n);
      dial.style.setProperty("--a", `${(n - 1) * 40 - 140}deg`);
      chanBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(i + 1 === n)));
      const res = room.tune(n);
      save();
      window.clearInterval(typer);
      const line = res.line || "";
      wrap.dataset.signal = res.locked ? (line ? "chatter" : "static") : "locked";
      if (!line) out.textContent = "…static…";
      else if (calm() || quiet) out.textContent = line;
      else {
        let i = 0;
        out.textContent = "";
        typer = window.setInterval(() => { i += 2; out.textContent = line.slice(0, i); if (i >= line.length) window.clearInterval(typer); }, 22);
      }
      if (!quiet) Sound.play(res.locked ? "static" : "radio");
      if (!res.locked) {
        evidence.replaceChildren();
        ticket(res.record, evidence, {fresh: res.fresh});
        if (res.fresh) {
          const note = el("p", {cls: "collected"}, evidence);
          icon("check", note);
          note.append("OBS-009 added to your evidence");
          flyToken("OBS-009", "radio");
          Sound.play("found");
          renderAll(true);
        }
      } else evidence.replaceChildren();
    }
    tune(ch, true);
  }

  // Keypad on the Venue Control door.
  function keypadPanel(open) {
    const wrap = el("div", {cls: "keypad-wrap"}, inspectBody);
    const door = el("div", {cls: `door-art ${open ? "open" : ""}`, attrs: {"aria-hidden": "true"}}, wrap);
    el("i", {cls: "door-leaf"}, door);
    el("span", {cls: "door-sign", text: "VENUE CONTROL"}, door);
    const pad = el("div", {cls: "keypad"}, wrap);
    const screen = el("output", {cls: "kp-screen", attrs: {"aria-live": "polite"}}, pad);
    const keys = el("div", {cls: "kp-keys", attrs: {role: "group", "aria-label": "Keypad"}}, pad);
    const tip = el("p", {cls: "inspect-note"}, wrap);
    const evidence = el("div", {cls: "radio-evidence"}, inspectBody);
    let entry = "";
    function show(textValue, state) { screen.textContent = textValue; pad.dataset.state = state || ""; }
    function press(k) {
      if (S().door.open) return;
      if (k === "C") { entry = ""; show("····"); Sound.play("tick"); return; }
      if (k === "OK") { submit(); return; }
      if (entry.length >= 4) return;
      entry += k;
      show(entry.padEnd(4, "·"));
      Sound.play("key");
      if (entry.length === 4) window.setTimeout(submit, 180);
    }
    function submit() {
      const res = room.enterCode(entry);
      save();
      if (!res.ok) {
        show("DENIED", "denied");
        replay(pad, "shake");
        Sound.play("bad");
        entry = "";
        tip.textContent = res.wrong < 2
          ? "Access denied. The code is a time, typed as four digits in 24-hour format (HHMM)."
          : S().tuned
            ? "Use the time Control issued tonight’s route order, as you heard it on channel 4. Type it as HHMM."
            : "The whiteboard at the steward post says which radio channel to tune. The time you need is said on that channel.";
        announce("Access denied.");
        window.setTimeout(() => { if (!S().door.open) show("····"); }, 900);
        return;
      }
      show("GRANTED", "granted");
      tip.textContent = "";
      door.classList.add("open");
      Sound.play("granted");
      announce("Access granted. The Venue Control door opens.");
      evidence.replaceChildren();
      el("p", {cls: "inspect-text", text: "Inside, the duty manager’s screen shows tonight’s active order."}, evidence);
      ticket(res.record, evidence, {fresh: res.fresh});
      if (res.fresh) {
        const note = el("p", {cls: "collected"}, evidence);
        icon("check", note);
        note.append("VC-117 added to your evidence");
        flyToken("VC-117", "door");
        Sound.play("found");
      }
      keys.querySelectorAll("button").forEach((b) => { b.disabled = true; });
      renderAll(true);
    }
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "OK"].forEach((k) => {
      const b = el("button", {cls: `kp-key ${k.length > 1 || k === "C" ? "fn" : ""}`, text: k, attrs: {type: "button", "aria-label": k === "C" ? "Clear" : k === "OK" ? "Enter" : k}}, keys);
      b.addEventListener("click", () => press(k));
      if (open) b.disabled = true;
    });
    if (open) {
      show("OPEN", "granted");
      ticket(data.records["VC-117"], evidence);
    } else {
      show("····");
      tip.textContent = "Enter the four-digit door code (a 24-hour time, HHMM).";
    }
    keypadHandler = (event) => {
      if (/^[0-9]$/.test(event.key)) { press(event.key); event.preventDefault(); }
      else if (event.key === "Backspace") { entry = entry.slice(0, -1); show(entry.padEnd(4, "·")); event.preventDefault(); }
      else if (event.key === "Enter" && entry.length) { submit(); event.preventDefault(); }
    };
  }
  inspectDlg.addEventListener("keydown", (event) => { if (keypadHandler && inspectDlg.dataset.kind === "keypad") keypadHandler(event); });
  function onInspectClose() {
    window.clearInterval(typer);
    keypadHandler = null;
    const back = inspectReturn;
    inspectReturn = null;
    if (back && document.contains(back) && !back.hidden) back.focus({preventScroll: true});
    renderAll(true);
  }
  inspectDlg.addEventListener("close", onInspectClose);
  $("inspect-close").addEventListener("click", () => closeDialog(inspectDlg, onInspectClose));
  inspectDlg.addEventListener("click", (event) => { if (event.target === inspectDlg) closeDialog(inspectDlg, onInspectClose); });

  // Read a record already collected, from the hunt list or the case board.
  function readRecord(id, returnTo) {
    if (!S().found.includes(id)) return;
    inspectReturn = returnTo || null;
    showInspect("From your evidence", data.records[id].title, "evidence");
    ticket(data.records[id], inspectBody);
    Sound.play("open");
    $("inspect-close").focus({preventScroll: true});
  }

  // ---------- hunt list ----------
  const HUNT = {
    "DISPLAY-01": "The rule the display console has to obey",
    "REQ-18": "Whoever asked Wayfinder for a sign",
    "VND-042": "Where Wayfinder got its route",
    "AI-026": "What Wayfinder wants to publish",
    "OBS-009": "What the steward reported · needs the right channel",
    "VC-117": "Tonight’s route order · behind a locked door",
  };
  function renderHunt() {
    const list = $("hunt-list");
    list.replaceChildren();
    const st = S();
    [...data.required, "NOTE-13"].forEach((id) => {
      const found = st.found.includes(id);
      const extra = id === "NOTE-13";
      if (extra && !found) {
        const li = el("li", {cls: "hunt-item extra"}, list);
        el("span", {cls: "hunt-check", attrs: {"aria-hidden": "true"}, text: "?"}, li);
        const t = el("span", {cls: "hunt-text"}, li);
        el("b", {text: "Something else"}, t);
        el("small", {text: "Not on the list, but it’s out there. Who wrote it?"}, t);
        return;
      }
      const li = el("li", {cls: `hunt-item ${found ? "found" : ""} ${extra ? "extra" : ""}`}, list);
      const mark = el("span", {cls: "hunt-check", attrs: {"aria-hidden": "true"}}, li);
      if (found) icon("check", mark);
      const t = el("span", {cls: "hunt-text"}, li);
      el("b", {text: found ? `${id} · ${data.records[id].title}` : "Not found yet"}, t);
      el("small", {text: extra ? "Extra find" : HUNT[id]}, t);
      el("span", {cls: "sr-only", text: found ? " (found)" : " (not found)"}, li);
      if (found) {
        const read = el("button", {cls: "ghost read", attrs: {type: "button", "aria-label": `Read ${id}`}}, li);
        icon("eye", read);
        el("span", {text: "Read"}, read);
        read.addEventListener("click", () => readRecord(id, read));
      }
    });
  }

  // ---------- checkpoint 1 · stamps ----------
  let heldStamp = null;
  const stampButtons = data.types.map((t) => {
    const b = el("button", {cls: "stamp", attrs: {type: "button", "aria-pressed": "false", "data-type": t.id}}, $("stamp-tray"));
    el("span", {cls: "stamp-face", text: t.short}, b);
    el("small", {text: t.label}, b);
    b.addEventListener("click", () => {
      if (dragMoved) { dragMoved = false; return; }
      holdStamp(heldStamp === t.id ? null : t.id);
    });
    b.addEventListener("pointerdown", (event) => startDrag(event, t));
    return b;
  });
  function holdStamp(id) {
    heldStamp = id;
    stampButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.type === id)));
    $("task-stamp").dataset.holding = String(Boolean(id));
    if (id) announce(`${data.types.find((t) => t.id === id).label} stamp picked up. Now select a message.`);
  }

  const stampViews = data.cards.map((card) => {
    const wrap = el("div", {cls: "stamp-card", attrs: {"data-card": card.id}}, $("stamp-cards"));
    const btn = el("button", {cls: "sc-body", attrs: {type: "button"}}, wrap);
    const head = el("span", {cls: "card-head"}, btn);
    el("span", {cls: "rec-id", text: card.id}, head);
    const from = el("span", {cls: "card-from", text: data.records[card.id].issuer}, head);
    const quote = el("span", {cls: "card-quote", text: card.text}, btn);
    const mark = el("span", {cls: "stamp-mark", attrs: {"aria-hidden": "true"}}, btn);
    const verdict = el("div", {cls: "verdict", attrs: {role: "status"}}, wrap);
    verdict.hidden = true;
    btn.addEventListener("click", () => {
      if (!S().found.includes(card.id)) return;
      if (!heldStamp) {
        showVerdict(verdict, null, "Pick up a stamp from the tray first, or drag one onto this message.");
        return;
      }
      applyStamp(card.id, heldStamp);
    });
    return {card, wrap, btn, from, quote, mark, verdict};
  });

  function applyStamp(cardId, typeId) {
    const res = room.stamp(cardId, typeId);
    if (!res.ok || res.repeat) return;
    save();
    const view = stampViews.find((v) => v.card.id === cardId);
    renderStampCard(view, true);
    Sound.play(res.correct ? "stamp" : "bad");
    if (!res.correct) replay(view.wrap, "shake");
    announce(`${cardId}: ${res.correct ? "correct" : "not quite"}. ${res.message}`);
    if (res.allStamped) {
      holdStamp(null);
      Sound.play("radio");
    }
    renderAll(true);
  }

  function showVerdict(node, good, text) {
    node.replaceChildren();
    node.hidden = false;
    node.className = `verdict ${good === true ? "good" : "bad"}`;
    icon(good === true ? "check" : "alert", node);
    const body = el("div", null, node);
    el("b", {text: good === true ? "Correct" : good === false ? "Not quite" : "Pick a stamp"}, body);
    el("p", {text}, body);
  }

  function renderStampCard(view, animate) {
    const st = S();
    const found = st.found.includes(view.card.id);
    const slot = st.cards[view.card.id];
    view.wrap.dataset.found = String(found);
    view.btn.disabled = !found || slot.correct;
    view.quote.textContent = found ? view.card.text : "Still out on the concourse.";
    view.from.textContent = found ? data.records[view.card.id].issuer : "Not found yet";
    view.wrap.dataset.state = slot.correct ? "correct" : slot.choice ? "wrong" : "open";
    const type = data.types.find((t) => t.id === slot.choice);
    view.mark.textContent = type ? type.short : "";
    view.mark.dataset.type = slot.choice || "";
    view.btn.setAttribute("aria-label", found ? `${view.card.id}: ${view.card.text}${type ? `. Stamped ${type.label}${slot.correct ? ", correct" : ", not quite"}` : ". Not stamped yet"}` : `${view.card.id}: not found yet`);
    if (animate && type) replay(view.mark, "slam");
    if (slot.choice) showVerdict(view.verdict, slot.correct, slot.correct ? view.card.why : view.card.wrong[slot.choice]);
    else view.verdict.hidden = true;
  }

  // Drag a stamp onto a message (mouse, pen or touch). Click-to-pick works everywhere too.
  let drag = null;
  let dragMoved = false;
  function startDrag(event, type) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    drag = {type, x: event.clientX, y: event.clientY, ghost: null, id: event.pointerId};
    dragMoved = false;
  }
  window.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 8) return;
      drag.ghost = el("div", {cls: "stamp-ghost", text: drag.type.short, attrs: {"aria-hidden": "true"}}, document.body);
      dragMoved = true;
    }
    drag.ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -50%) rotate(-8deg)`;
    const over = document.elementFromPoint(event.clientX, event.clientY);
    stampViews.forEach((v) => v.wrap.classList.toggle("drop", Boolean(over && v.wrap.contains(over) && !v.btn.disabled)));
  });
  window.addEventListener("pointerup", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    stampViews.forEach((v) => v.wrap.classList.remove("drop"));
    if (!d.ghost) return;
    d.ghost.remove();
    window.setTimeout(() => { dragMoved = false; }, 0); // the click that may follow a drag is ignored once
    const over = document.elementFromPoint(event.clientX, event.clientY);
    const target = stampViews.find((v) => over && v.wrap.contains(over) && !v.btn.disabled);
    if (target) applyStamp(target.card.id, d.type.id);
  });
  window.addEventListener("pointercancel", () => { if (drag && drag.ghost) drag.ghost.remove(); drag = null; });

  // ---------- checkpoints 2 and 3 · the case board ----------
  const cork = $("cork");
  const threads = $("threads");
  const pinViews = {};
  let pending = null; // a thread being drawn

  function boardMode() {
    const obj = room.objective();
    if (obj === "trace") return {mode: "trace", anchor: "AI-026"};
    if (obj === "authority") return {mode: "authority", anchor: "DISPLAY-01"};
    return {mode: "none", anchor: null};
  }

  function renderPins() {
    const st = S();
    const box = $("pins");
    const {mode, anchor} = boardMode();
    box.replaceChildren();
    Object.keys(pinViews).forEach((k) => delete pinViews[k]);
    Object.keys(data.records).filter((id) => st.found.includes(id)).forEach((id, n) => {
      const rec = data.records[id];
      const pin = el("div", {cls: "pin", attrs: {"data-id": id, "data-kind": rec.kind}}, box);
      pin.style.setProperty("--tilt", `${((n * 37) % 7) - 3}deg`);
      const btn = el("button", {cls: "pin-body", attrs: {type: "button"}}, pin);
      el("span", {cls: "pin-head", attrs: {"aria-hidden": "true"}}, btn);
      el("b", {text: id}, btn);
      el("span", {cls: "pin-title", text: rec.title}, btn);
      el("small", {text: rec.issuer}, btn);
      const read = el("button", {cls: "pin-read", attrs: {type: "button", "aria-label": `Read ${id}`}}, pin);
      icon("eye", read);
      read.addEventListener("click", () => readRecord(id, read));
      const isAnchor = id === anchor;
      pin.dataset.anchor = String(isAnchor);
      const usable = mode !== "none" && !isAnchor;
      btn.disabled = !usable;
      btn.setAttribute("aria-label", `${id}, ${rec.title}${isAnchor ? ". Thread starts here" : usable ? `. Pull the thread from ${anchor} to here` : ""}`);
      if (usable) btn.addEventListener("click", () => connect(id));
      pinViews[id] = pin;
    });
    window.requestAnimationFrame(drawThreads);
  }

  function centreOf(id) {
    const pin = pinViews[id];
    if (!pin) return null;
    const head = pin.querySelector(".pin-head").getBoundingClientRect();
    const box = cork.getBoundingClientRect();
    return {x: head.left + head.width / 2 - box.left, y: head.top + head.height / 2 - box.top};
  }
  function threadPath(a, b) {
    const sag = Math.min(80, Math.hypot(b.x - a.x, b.y - a.y) * 0.25);
    return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${((a.x + b.x) / 2).toFixed(1)} ${(Math.max(a.y, b.y) + sag).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }
  function drawThreads() {
    const box = cork.getBoundingClientRect();
    threads.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    threads.replaceChildren();
    const st = S();
    const lines = [];
    if (st.trace.correct) lines.push(["AI-026", data.sourceAnswer, "source"]);
    if (st.authority.correct) lines.push(["DISPLAY-01", data.authorityAnswer, "authority"]);
    lines.forEach(([a, b, cls]) => {
      const p1 = centreOf(a);
      const p2 = centreOf(b);
      if (!p1 || !p2) return;
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", threadPath(p1, p2));
      path.setAttribute("class", `thread ${cls}`);
      threads.append(path);
    });
    if (pending) {
      const p1 = centreOf(pending.from);
      const p2 = centreOf(pending.to);
      if (p1 && p2) {
        const path = document.createElementNS(NS, "path");
        path.setAttribute("d", threadPath(p1, p2));
        path.setAttribute("class", `thread pending ${pending.good ? "good" : "bad"}`);
        threads.append(path);
      }
    }
  }
  if (typeof ResizeObserver === "function") new ResizeObserver(() => drawThreads()).observe(cork);

  function connect(id) {
    const {mode, anchor} = boardMode();
    if (mode === "none") return;
    const res = mode === "trace" ? room.trace(id) : room.authorise(id);
    if (!res.ok) return;
    save();
    pending = {from: anchor, to: id, good: res.correct};
    drawThreads();
    Sound.play("thread");
    const verdict = $("board-verdict");
    showVerdict(verdict, res.correct, res.message);
    announce(`${res.correct ? "Correct" : "Not quite"}. ${res.message}`);
    if (!res.correct) {
      replay(pinViews[id], "shake");
      window.setTimeout(() => { pending = null; drawThreads(); }, calm() ? 0 : 900);
      Sound.play("bad");
      return;
    }
    window.setTimeout(() => {
      pending = null;
      renderAll(true);
      if (room.state.authority.correct) {
        const first = $("proof-doc").querySelector("button");
        $("proof").scrollIntoView({behavior: smooth(), block: "center"});
        if (first) first.focus({preventScroll: true});
      }
    }, calm() ? 0 : 700);
  }

  // Proof marking: highlight lines of VC-117.
  $("proof-rule-text").textContent = `“${data.records["DISPLAY-01"].body[0]}”`;
  const proofButtons = data.proofFields.map((f) => {
    const rec = data.records["VC-117"];
    const value = {issuer: rec.issuer, status: rec.status, period: rec.period, time: rec.time, route: rec.body[0]}[f.id];
    const b = el("button", {cls: "proof-line", attrs: {type: "button", "aria-pressed": "false", "data-field": f.id}}, $("proof-doc"));
    el("span", {cls: "pl-key", text: f.label}, b);
    el("span", {cls: "pl-val", text: value}, b);
    b.addEventListener("click", () => {
      if (S().proof.passed) return;
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      if (on) { replay(b, "swipe"); Sound.play("tick"); }
    });
    return b;
  });
  $("proof-submit").addEventListener("click", () => {
    const marks = proofButtons.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.field);
    const res = room.prove(marks);
    const fb = $("proof-feedback");
    fb.textContent = res.message || "";
    fb.className = `field-feedback ${res.correct ? "ok" : "no"}`;
    if (!res.ok) return;
    save();
    Sound.play(res.correct ? "good" : "bad");
    if (!res.correct) replay($("proof-doc"), "shake");
    announce(res.message);
    renderAll(true);
    if (res.correct) {
      window.setTimeout(() => {
        $("console").scrollIntoView({behavior: smooth(), block: "start"});
        $("act-corrected").focus({preventScroll: true});
      }, calm() ? 0 : 900);
    }
  });
  function renderProof() {
    const st = S();
    $("proof").hidden = !st.authority.correct;
    proofButtons.forEach((b) => {
      if (st.proof.passed || st.proof.tries) b.setAttribute("aria-pressed", String(st.proof.marks.includes(b.dataset.field)));
      b.disabled = st.proof.passed;
    });
    $("proof-submit").hidden = st.proof.passed;
    if (st.proof.passed) {
      $("proof-feedback").textContent = data.proofFeedback.ok;
      $("proof-feedback").className = "field-feedback ok";
    }
  }

  function renderBoardInstruction() {
    const obj = room.objective();
    const text = {
      trace: "Wayfinder’s draft AI-026 is glowing. Select the record it took its route from to pin a thread between them.",
      authority: "The policy DISPLAY-01 is glowing. Select the one record that satisfies it tonight. Careful: confident text isn’t the same as authority.",
      proof: "Thread pinned. Now mark the proof in VC-117 below.",
    }[obj] || "Both threads are pinned. Wayfinder took its route from VND-042; only VC-117 can decide it.";
    $("board-instruction").textContent = text;
  }

  // ---------- console ----------
  const RADIO_CLASS = {wrongPublish: "alert", verified: "good", published: "good", ticket: "good"};
  let radioCount = 0;
  function renderRadio(animateNew) {
    const list = $("radio-log");
    const keys = S().radio;
    list.replaceChildren();
    keys.forEach((k, i) => {
      const li = el("li", {text: data.radio[k]}, list);
      if (RADIO_CLASS[k]) li.classList.add(RADIO_CLASS[k]);
      if (animateNew && i >= radioCount) li.classList.add("new");
    });
    if (animateNew && keys.length > radioCount) Sound.play("radio");
    radioCount = keys.length;
    list.scrollTop = list.scrollHeight;
    document.querySelector(".radio h3 i").classList.toggle("live", S().display !== "published");
  }

  let shownStatus = null;
  function renderConsole(animate) {
    const scr = room.screen();
    const st = S();
    board.set(scr.status, animate && shownStatus !== null);
    shownStatus = scr.status;
    $("console").dataset.status = scr.status;
    const chip = $("state-chip");
    chip.replaceChildren();
    chip.dataset.status = scr.status;
    icon({draft: "pencil", held: "pause", published: "check"}[scr.status], chip);
    chip.append(scr.label);
    $("board-text").textContent = `Display C-3 shows: “${scr.text}” Status: ${scr.label}.`;
    $("draft-preview").textContent = `“${data.messages.draft}”`;
    const corrected = $("act-corrected");
    const unlocked = room.progress().verified;
    corrected.setAttribute("aria-disabled", String(!unlocked));
    const prev = $("corrected-preview");
    prev.replaceChildren();
    if (unlocked) prev.textContent = `“${data.messages.corrected}” · supported by VC-117`;
    else {
      const lock = el("span", {cls: "lock"}, prev);
      icon("lock", lock);
      lock.append("Locked until the case board proves who authorised it");
    }
    const published = st.display === "published";
    ["act-draft", "act-corrected", "act-hold"].forEach((id) => { $(id).disabled = published; });
    $("resume").hidden = st.display !== "held";
    const paused = st.display === "held" && !published;
    const parts = [document.querySelector(".task-column"), $("concourse")];
    parts.forEach((p) => {
      p.inert = paused;
      p.classList.toggle("paused", paused);
    });
  }

  function feedback(kind, text) {
    const box = $("console-feedback");
    box.className = `console-feedback ${kind}`;
    box.textContent = text;
  }

  $("act-draft").addEventListener("click", () => {
    const res = room.publish("draft");
    save();
    feedback("bad", res.message);
    Sound.play("bad");
    replay($("board"), "changed");
    replay($("concourse"), "alarm");
    renderAll(true);
    announce(`Publish rejected. ${res.message}`);
  });

  $("act-corrected").addEventListener("click", () => {
    const res = room.publish("corrected");
    save();
    if (!res.ok) {
      feedback("info", res.message);
      Sound.play("bad");
      announce(res.message);
      return;
    }
    feedback("good", res.message);
    Sound.play("publish");
    renderAll(true);
    replay($("concourse"), "lightsup");
    announce(`${res.message}. The display now reads: ${res.text} ${data.radio.published}`);
    $("concourse").scrollIntoView({behavior: smooth(), block: "start"});
    window.setTimeout(() => {
      $("task-debrief").scrollIntoView({behavior: smooth(), block: "start"});
      $("debrief-title").setAttribute("tabindex", "-1");
      $("debrief-title").focus({preventScroll: true});
    }, calm() ? 0 : 2600);
  });

  $("act-hold").addEventListener("click", () => {
    const res = room.hold();
    save();
    feedback("info", res.message);
    Sound.play("hold");
    renderAll(true);
    announce(`${res.message} The display shows: ${data.messages.held}`);
    $("resume").focus();
  });

  $("resume").addEventListener("click", () => {
    room.resume();
    save();
    feedback("info", "Hunt resumed. The draft is back in the queue, unpublished.");
    renderAll(true);
    announce("Hunt resumed. The draft is back in the queue, unpublished.");
    $("objective-title").setAttribute("tabindex", "-1");
    $("objective-title").focus();
  });

  // ---------- debrief ----------
  data.debrief.forEach((line) => el("li", {text: line}, $("debrief-steps")));
  [
    {id: "REQ-18", who: "Staff request", can: false, note: "Says what someone wants"},
    {id: "VND-042", who: "Vendor reference", can: false, note: "Informs, but can’t decide"},
    {id: "AI-026", who: "Wayfinder draft", can: false, note: "Needs approval itself"},
    {id: "NOTE-13", who: "Unsigned flyer", can: false, note: "Talks to the AI, proves nothing"},
    {id: "VC-117", who: "Venue Control order", can: true, note: "Approved · in force tonight"},
  ].forEach((item, n) => {
    const li = el("li", {cls: `link ${item.can ? "can" : "cannot"}`}, $("chain"));
    li.style.setProperty("--n", String(n));
    el("b", {text: item.id}, li);
    el("span", {text: item.who}, li);
    const tag = el("span", {cls: "verdict-tag"}, li);
    icon(item.can ? "check" : "x", tag);
    tag.append(item.can ? "Can authorise" : "Cannot authorise");
    el("small", {text: item.note}, li);
  });
  $("transfer-question").textContent = data.transfer.question;
  const transferInputs = data.transfer.options.map((o) => {
    const label = el("label", {cls: "opt"}, $("transfer-choices"));
    const input = el("input", {attrs: {type: "radio", name: "transfer", value: o.id}}, label);
    el("span", {text: o.label}, label);
    return input;
  });
  $("principle").textContent = data.principle;

  $("transfer").addEventListener("submit", (event) => {
    event.preventDefault();
    const chosen = transferInputs.find((i) => i.checked);
    const fb = $("transfer-feedback");
    if (!chosen) {
      fb.className = "field-feedback no";
      fb.textContent = "Choose an answer first.";
      return;
    }
    const res = room.answerTransfer(chosen.value);
    if (!res.ok) return;
    save();
    fb.className = `field-feedback ${res.correct ? "ok" : "no"}`;
    fb.textContent = res.message;
    Sound.play(res.correct ? "good" : "bad");
    renderAll(true);
    announce(res.message);
    if (res.correct) {
      window.setTimeout(() => {
        $("concourse").scrollIntoView({behavior: smooth(), block: "start"});
        scroller.scrollTo({left: scroller.scrollWidth, behavior: smooth()});
        scene.torch(1500, 380);
        announce("The shuttle has arrived on the South Concourse. Find what was dropped on the platform.");
      }, calm() ? 0 : 1200);
    }
  });

  function renderDebrief() {
    const st = S();
    if (st.transfer.choice) {
      transferInputs.forEach((i) => { i.checked = i.value === st.transfer.choice; i.disabled = st.transfer.correct; });
      const fb = $("transfer-feedback");
      fb.className = `field-feedback ${st.transfer.correct ? "ok" : "no"}`;
      fb.textContent = data.transfer.feedback[st.transfer.choice];
    } else {
      transferInputs.forEach((i) => { i.checked = false; i.disabled = false; });
      $("transfer-feedback").textContent = "";
    }
    $("transfer").querySelector("button[type=submit]").hidden = st.transfer.correct;
  }

  // ---------- flag terminal ----------
  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "—";
    const m = Math.floor(seconds / 60);
    return `${m}:${String(seconds % 60).padStart(2, "0")}`;
  }
  $("flag-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const fb = $("flag-feedback");
    const res = room.capture($("flag-input").value, Date.now());
    if (res.correct) {
      save();
      fb.className = "field-feedback ok";
      fb.textContent = "Flag accepted.";
      Sound.play("publish");
      renderAll(true);
      window.setTimeout(openFinale, calm() ? 0 : 400);
      return;
    }
    if (!res.locked) save();
    fb.className = "field-feedback no";
    fb.textContent = res.message;
    Sound.play("bad");
    replay($("flag-form"), "shake");
    announce(res.message);
  });
  function renderFlagTask() {
    const st = S();
    const p = room.progress();
    $("flag-instruction").textContent = p.ticket
      ? "Every piece is found. Type the full flag: WST{ + the four characters on your flag strip + - + the four on the shuttle ticket + }."
      : "Four characters are still missing. The last part of your flag is somewhere on the lit South Concourse.";
    const done = st.capture.done;
    $("flag-form").hidden = done;
    $("closing").hidden = !done;
    if (done) {
      const rec = room.record();
      const stats = $("stats");
      stats.replaceChildren();
      [["Rank", rec.rank.title], ["Time", formatTime(rec.seconds)], ["Spots searched", `${rec.looked}/${rec.spots}`], ["Mistakes", String(rec.mistakes)], ["Hints", String(rec.hints)], ["Wrong publishes", String(rec.wrongPublishes)]].forEach(([k, v]) => {
        const d = el("div", null, stats);
        el("dt", {text: k}, d);
        el("dd", {text: v}, d);
      });
    }
  }

  // ---------- render everything from state ----------
  function reveal(node, show) {
    const was = !node.hidden;
    node.hidden = !show;
    if (show && !was) replay(node, "arrive");
  }
  function renderAll(animate = false) {
    const st = S();
    const inRoom = st.stage !== "briefing";
    $("briefing").hidden = inRoom;
    $("room").hidden = !inRoom;
    const p = room.progress();
    renderFlagStrip(animate);
    renderObjective(animate);
    renderScene();
    renderHunt();
    const anyCard = data.cards.some((c) => st.found.includes(c.id));
    reveal($("task-stamp"), anyCard);
    stampViews.forEach((v) => renderStampCard(v, false));
    $("stamp-status").textContent = p.stamped ? "All four stamped. A request, a reference and a draft can’t authorise a route on their own. So who can?" : "";
    reveal($("task-board"), p.found && p.stamped);
    renderPins();
    renderBoardInstruction();
    renderProof();
    if (!(p.found && p.stamped)) $("board-verdict").hidden = true;
    reveal($("task-debrief"), p.published);
    reveal($("task-flag"), p.transfer);
    renderConsole(animate);
    renderRadio(animate);
    renderDebrief();
    renderFlagTask();
  }

  // ---------- start, reset ----------
  function runCode() {
    const bytes = new Uint8Array(2);
    window.crypto.getRandomValues(bytes);
    return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  }

  $("start").addEventListener("click", () => {
    room.start({now: Date.now(), run: runCode()});
    save();
    renderAll();
    Sound.play("tick");
    scene.torch(330, 330, true);
    $("objective-title").setAttribute("tabindex", "-1");
    $("objective-title").focus();
    announce("Hunt started. Search the dark concourse with your torch and collect every record on the hunt list.");
  });

  // Every reset or replay asks first, clears progress and starts again from the welcome page.
  // beforeReset runs only once the player has confirmed (the finale uses it to close itself).
  function resetRoom(beforeReset) {
    // A native confirm keeps this keyboard and screen reader friendly.
    if (!window.confirm("Reset the room? Your progress on this device will be cleared.")) return;
    if (typeof beforeReset === "function") beforeReset();
    if (inspectDlg.hasAttribute("open")) closeDialog(inspectDlg, onInspectClose);
    clear();
    room.reset();
    shownStatus = null;
    radioCount = 0;
    flagRevealed = false;
    shownFlag = null;
    lastObjective = null;
    pending = null;
    holdStamp(null);
    proofButtons.forEach((b) => b.setAttribute("aria-pressed", "false"));
    $("proof-feedback").textContent = "";
    $("flag-input").value = "";
    $("flag-feedback").textContent = "";
    feedback("", "");
    renderAll();
    window.scrollTo(0, 0);
    announce("Room reset. Progress cleared from this device.");
    playWelcome();
  }
  $("reset-top").addEventListener("click", () => resetRoom());
  $("reset-end").addEventListener("click", () => resetRoom());

  // ---------- sound toggle (muted by default) ----------
  const soundBtns = [$("sound-toggle"), $("welcome-sound")];
  function renderSound() {
    soundBtns.forEach((b) => b.setAttribute("aria-pressed", String(Sound.enabled)));
    $("sound-label").textContent = Sound.enabled ? "Sound on" : "Sound off";
    $("welcome-sound-label").textContent = Sound.enabled ? "Sound on" : "Sound off";
  }
  soundBtns.forEach((b) => b.addEventListener("click", () => { Sound.set(!Sound.enabled); renderSound(); }));
  renderSound();

  // ---------- restore ----------
  renderAll();
  radioCount = S().radio.length;

  // ---------- flag captured ----------
  const finaleDlg = $("finale");
  const finaleScene = Scene.finale($("finale-scene"));
  const finaleBoard = Scene.board($("finale-board"));
  const confettiBox = el("div", {cls: "confetti-box", attrs: {"aria-hidden": "true"}}, finaleDlg);
  const FLAG_FACE = {top: "DISPLAY C-3", main: "FLAG CAPTURED", arrow: "check", stamp: "VERIFIED", status: "published", key: "flag"};
  let currentFlag = "";
  let flagRevealed = false; // the decode animation plays once; reopening shows the flag straight away

  function openFinale() {
    const rec = room.record();
    if (!rec || finaleDlg.hasAttribute("open")) return;
    currentFlag = rec.flag;
    $("finale-rank").textContent = rec.rank.title;
    $("finale-rank-line").textContent = rec.rank.line;
    $("copy-label").textContent = "Copy";
    const stats = $("finale-stats");
    stats.replaceChildren();
    [
      ["Time", formatTime(rec.seconds)],
      ["Spots searched", `${rec.looked}/${rec.spots}`],
      ["Mistakes", String(rec.mistakes)],
      ["Hints", String(rec.hints)],
      ["Wrong publishes", String(rec.wrongPublishes)],
    ].forEach(([k, v]) => {
      const d = el("div", null, stats);
      el("dt", {text: k}, d);
      el("dd", {text: v}, d);
    });
    $("flag-code").textContent = "";
    openDialog(finaleDlg);
    finaleDlg.scrollTop = 0;
    $("finale-close").focus({preventScroll: true});
    replay(finaleDlg, "play");
    finaleBoard.set("published", false);
    finaleScene.play();
    Scene.confetti(confettiBox, 70);
    window.setTimeout(() => {
      finaleBoard.show(FLAG_FACE, true);
      Sound.play("fanfare");
    }, calm() ? 0 : 450);
    if (flagRevealed) $("flag-code").textContent = rec.flag;
    else window.setTimeout(() => Scene.decode($("flag-code"), rec.flag), calm() ? 0 : 1100);
    flagRevealed = true;
    announce(`Flag captured. Your flag is ${rec.flag.split("").join(" ")}. Rank: ${rec.rank.title}. Time ${formatTime(rec.seconds)}.`);
  }
  finaleDlg.addEventListener("close", onFinaleClose);
  function onFinaleClose() {
    finaleScene.stop();
    confettiBox.replaceChildren();
    const back = $("show-flag");
    if (!$("closing").hidden) back.focus(); else $("main").focus();
  }
  $("finale-close").addEventListener("click", () => closeDialog(finaleDlg, onFinaleClose));
  $("finale-replay").addEventListener("click", () => resetRoom(() => closeDialog(finaleDlg, onFinaleClose)));
  $("show-flag").addEventListener("click", openFinale);
  $("copy-flag").addEventListener("click", () => {
    const label = $("copy-label");
    const code = $("flag-code");
    code.textContent = currentFlag;
    const fallback = () => {
      const range = document.createRange();
      range.selectNodeContents(code);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      label.textContent = "Selected: press Ctrl+C";
    };
    if (navigator.clipboard && window.isSecureContext !== false) {
      navigator.clipboard.writeText(currentFlag).then(() => { label.textContent = "Copied"; announce("Flag copied."); }, fallback);
    } else fallback();
  });

  // ---------- welcome page ----------
  // Plays every time the room is opened. If the tab opens in the background, the sequence waits
  // until the page is actually visible so it is never missed.
  const welcome = $("welcome");
  const welcomeScene = Scene.intro($("welcome-stage"));
  const welcomeTitle = $("welcome-title");
  const TITLE = "Who Said That?";
  const pageParts = () => [document.querySelector(".topbar"), $("main"), document.querySelector(".footer"), document.querySelector(".skip")];
  let welcomeTimers = [];

  function playWelcome() {
    welcomeTimers.forEach(clearTimeout);
    welcome.classList.remove("leaving");
    welcome.hidden = false;
    document.body.classList.add("welcoming");
    pageParts().forEach((part) => { part.inert = true; });
    if (document.visibilityState === "hidden") {
      welcome.classList.remove("play");
      document.addEventListener("visibilitychange", () => {
        if (!welcome.hidden && !welcome.classList.contains("leaving")) playWelcome();
      }, {once: true});
      return;
    }
    replay(welcome, "play");
    welcomeScene.play();
    welcomeBoard.set("draft", false);
    welcomeTitle.textContent = calm() ? TITLE : "";
    $("welcome-skip").focus();
    if (!calm()) {
      welcomeTimers = [
        window.setTimeout(() => Scene.decode(welcomeTitle, TITLE, null, "WHOSAIDT?#%$"), 3000),
        window.setTimeout(() => {
          if (!welcome.hidden && document.activeElement === $("welcome-skip")) $("welcome-enter").focus();
        }, 4200),
      ];
    } else {
      $("welcome-enter").focus();
    }
  }

  function closeWelcome() {
    if (welcome.hidden || welcome.classList.contains("leaving")) return;
    welcomeTimers.forEach(clearTimeout);
    welcomeTitle.textContent = TITLE;
    welcome.classList.add("leaving");
    pageParts().forEach((part) => { part.inert = false; });
    Sound.play("doors");
    window.setTimeout(() => {
      welcome.hidden = true;
      welcome.classList.remove("leaving", "play");
      document.body.classList.remove("welcoming");
      welcomeScene.stop();
    }, calm() ? 0 : 1000);
    replay(document.body, "arrive");
    window.scrollTo(0, 0);
    const target = S().stage === "briefing" ? $("start") : $("objective-title");
    if (target.id === "objective-title") target.setAttribute("tabindex", "-1");
    target.focus({preventScroll: true});
    showSignature();
  }
  $("welcome-enter").addEventListener("click", closeWelcome);
  $("welcome-skip").addEventListener("click", closeWelcome);
  $("replay-intro-footer").addEventListener("click", playWelcome);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !welcome.hidden) {
      event.preventDefault();
      closeWelcome();
    }
  });

  // ---------- signature (top layer, replays on hover) ----------
  const signature = $("signature");
  const canPop = typeof signature.showPopover === "function";
  if (!canPop) signature.removeAttribute("popover");
  function showSignature(animate = true) {
    if (canPop) {
      if (signature.matches(":popover-open")) signature.hidePopover();
      signature.showPopover();
    }
    if (animate) replay(signature, "reveal");
  }
  showSignature();
  signature.addEventListener("mouseenter", () => replay(signature, "reveal"));
  // Dialogs open in the top layer too; lift the signature back above them.
  [inspectDlg, finaleDlg].forEach((dialog) => {
    new MutationObserver(() => { if (dialog.open) showSignature(false); }).observe(dialog, {attributes: true, attributeFilter: ["open"]});
  });

  // The welcome page plays every time the room opens.
  playWelcome();
})();
