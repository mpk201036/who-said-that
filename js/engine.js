/*
 * Who Said That? · room engine
 * A deterministic state machine. It knows nothing about the page: the interface calls it,
 * reads the result and renders text. The same engine runs in the browser and in the tests.
 *
 * The hunt: find the records hidden on the concourse → stamp who said each message → follow the
 * draft to its source → connect the policy to the record that satisfies it and mark the proof →
 * publish → answer the what-if → find the shuttle ticket → type the assembled flag to capture it.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.WST_ENGINE = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const VERSION = 2;
  const OBJECTIVES = ["explore", "stamp", "trace", "authority", "proof", "publish", "transfer", "ticket", "capture", "done"];

  function blank(data) {
    const cards = {};
    data.cards.forEach((card) => { cards[card.id] = {choice: null, correct: false, tries: 0}; });
    return {
      v: VERSION,
      stage: "briefing",          // briefing → hunt → done
      found: [],                  // record ids collected
      looked: [],                 // hotspot ids inspected
      tuned: false,
      door: {open: false, wrong: 0},
      cards,
      trace: {choice: null, tries: 0, correct: false},
      authority: {choice: null, tries: 0, correct: false},
      proof: {marks: [], tries: 0, passed: false},
      hints: {},
      display: "draft",           // draft → held ⇄ draft → published
      publishAttempts: 0,
      wrongPublishes: 0,
      transfer: {choice: null, correct: false},
      ticket: false,
      capture: {tries: 0, done: false},
      radio: ["open"],
      startedAt: null,            // ms timestamps supplied by the interface (the engine never reads a clock)
      finishedAt: null,
      run: null,                  // 4 hex digits, unique to this playthrough
    };
  }

  // FNV-1a, so the flag's first half proves the full correct path without spelling it out.
  function fnv(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).toUpperCase().padStart(8, "0").slice(0, 4);
  }

  const RANKS = [
    {id: "chief", title: "Chief Display Operator", line: "Every stamp, thread and proof right first time, no hints, no wrong publishes."},
    {id: "senior", title: "Senior Display Operator", line: "No wrong publishes and at most two hints."},
    {id: "operator", title: "Display Operator", line: "You checked the authority before the sign went live."},
  ];

  const isHex4 = (s) => typeof s === "string" && /^[0-9A-F]{4}$/.test(s);
  const num = (n) => Math.max(0, Number(n) || 0);

  // Only accept a saved state that has the shape this version expects.
  function restore(data, saved) {
    const out = blank(data);
    if (!saved || typeof saved !== "object" || saved.v !== VERSION) return out;
    if (["briefing", "hunt", "done"].includes(saved.stage)) out.stage = saved.stage;
    const known = (id) => Object.prototype.hasOwnProperty.call(data.records, id);
    if (Array.isArray(saved.found)) out.found = [...new Set(saved.found.filter(known))];
    if (Array.isArray(saved.looked)) out.looked = [...new Set(saved.looked.filter((id) => data.hotspots.some((h) => h.id === id)))];
    out.tuned = Boolean(saved.tuned) && out.found.includes("OBS-009");
    if (saved.door && typeof saved.door === "object") {
      out.door.open = Boolean(saved.door.open) && out.found.includes("VC-117");
      out.door.wrong = num(saved.door.wrong);
    }
    data.cards.forEach((card) => {
      const s = saved.cards && saved.cards[card.id];
      if (!s || !out.found.includes(card.id)) return;
      const choice = data.types.some((t) => t.id === s.choice) ? s.choice : null;
      out.cards[card.id] = {choice, correct: choice === card.answer, tries: num(s.tries)};
    });
    const pick = (s, answer) => {
      if (!s || typeof s !== "object" || !known(s.choice) || !out.found.includes(s.choice)) return {choice: null, tries: num(s && s.tries), correct: false};
      return {choice: s.choice, tries: num(s.tries), correct: s.choice === answer};
    };
    out.trace = pick(saved.trace, data.sourceAnswer);
    out.authority = pick(saved.authority, data.authorityAnswer);
    if (saved.proof && typeof saved.proof === "object") {
      const marks = Array.isArray(saved.proof.marks) ? saved.proof.marks.filter((m) => data.proofFields.some((f) => f.id === m)) : [];
      out.proof = {marks: [...new Set(marks)], tries: num(saved.proof.tries), passed: false};
      out.proof.passed = Boolean(saved.proof.passed) && out.authority.correct && gradeProof(data, out.proof.marks).ok;
    }
    if (saved.hints && typeof saved.hints === "object") {
      Object.keys(data.hints).forEach((k) => {
        const n = Math.min(data.hints[k].length, num(saved.hints[k]));
        if (n) out.hints[k] = n;
      });
    }
    if (["draft", "held", "published"].includes(saved.display)) out.display = saved.display;
    if (out.display === "published" && !verified(out)) out.display = "draft";
    out.publishAttempts = num(saved.publishAttempts);
    out.wrongPublishes = num(saved.wrongPublishes);
    if (out.display === "published" && saved.transfer && data.transfer.options.some((o) => o.id === saved.transfer.choice)) {
      out.transfer = {choice: saved.transfer.choice, correct: saved.transfer.choice === data.transfer.answer};
    }
    out.ticket = Boolean(saved.ticket) && out.transfer.correct;
    if (saved.capture && typeof saved.capture === "object") {
      out.capture = {tries: num(saved.capture.tries), done: Boolean(saved.capture.done) && out.ticket};
    }
    if (Array.isArray(saved.radio)) out.radio = saved.radio.filter((k) => k in data.radio);
    if (!out.radio.length) out.radio = ["open"];
    const stamp = (n) => (Number.isFinite(n) && n > 0 ? n : null);
    out.startedAt = stamp(saved.startedAt);
    out.finishedAt = out.capture.done && out.startedAt ? stamp(saved.finishedAt) : null;
    if (out.finishedAt !== null && out.finishedAt < out.startedAt) out.finishedAt = null;
    out.run = isHex4(saved.run) ? saved.run : null;
    if (out.stage === "done" && !out.capture.done) out.stage = "hunt";
    if (out.stage === "briefing" && out.found.length) out.stage = "hunt";
    return out;
  }

  function gradeProof(data, marks) {
    const decisive = data.proofFields.filter((f) => f.decisive).map((f) => f.id);
    const extra = marks.filter((m) => !decisive.includes(m));
    const missing = decisive.filter((m) => !marks.includes(m));
    return {ok: extra.length === 0 && missing.length === 0, extra, missing};
  }

  function verified(state) {
    return state.trace.correct && state.authority.correct && state.proof.passed;
  }

  function createRoom(data, saved) {
    let state = restore(data, saved);
    const allFound = () => data.required.every((id) => state.found.includes(id));
    const stamped = () => Object.values(state.cards).every((c) => c.correct);
    const proofCode = () => fnv([data.sourceAnswer, data.authorityAnswer, "published", data.transfer.answer].join("|"));

    function addRadio(key) {
      if (!state.radio.includes(key) || key === "wrongPublish") state.radio.push(key);
    }

    function collect(id) {
      const fresh = !state.found.includes(id);
      if (fresh) state.found.push(id);
      if (fresh && allFound()) addRadio("found");
      return fresh;
    }

    const room = {
      get state() { return state; },
      data,

      // opts.now (ms) starts the mission clock; opts.run (4 hex digits) makes the flag unique.
      start(opts = {}) {
        if (state.stage === "briefing") state.stage = "hunt";
        if (state.startedAt === null && Number.isFinite(opts.now)) state.startedAt = opts.now;
        if (state.run === null && isHex4(opts.run)) state.run = opts.run;
        return {ok: true};
      },

      // The current objective, in hunt order.
      objective() {
        if (!allFound()) return "explore";
        if (!stamped()) return "stamp";
        if (!state.trace.correct) return "trace";
        if (!state.authority.correct) return "authority";
        if (!state.proof.passed) return "proof";
        if (state.display !== "published") return "publish";
        if (!state.transfer.correct) return "transfer";
        if (!state.ticket) return "ticket";
        if (!state.capture.done) return "capture";
        return "done";
      },

      // Which hotspots can be seen right now. The ticket only appears once the shuttle has arrived.
      visible(hotspotId) {
        if (hotspotId === "ticket") return state.transfer.correct;
        return data.hotspots.some((h) => h.id === hotspotId);
      },

      // Inspect a hotspot on the concourse.
      inspect(hotspotId) {
        const spot = data.hotspots.find((h) => h.id === hotspotId);
        if (!spot || !room.visible(hotspotId)) return {ok: false};
        if (!state.looked.includes(hotspotId)) state.looked.push(hotspotId);
        if (spot.kind === "evidence") {
          const fresh = collect(spot.record);
          return {ok: true, kind: spot.kind, spot, record: data.records[spot.record], fresh};
        }
        if (spot.kind === "radio") return {ok: true, kind: "radio", spot, tuned: state.tuned, record: state.tuned ? data.records[spot.record] : null};
        if (spot.kind === "keypad") return {ok: true, kind: "keypad", spot, open: state.door.open, record: state.door.open ? data.records[spot.record] : null};
        if (spot.kind === "ticket") {
          const fresh = !state.ticket;
          state.ticket = true;
          return {ok: true, kind: "ticket", spot, fresh, run: state.run || "0000"};
        }
        return {ok: true, kind: spot.kind, spot};
      },

      // The radio puzzle: tune to the channel written on the whiteboard.
      tune(channel) {
        const ch = Number(channel);
        const line = Object.prototype.hasOwnProperty.call(data.channels, ch) ? data.channels[ch] : "";
        if (ch !== data.radioChannel) return {ok: true, locked: true, line};
        state.tuned = true;
        const fresh = collect("OBS-009");
        return {ok: true, line, record: data.records["OBS-009"], fresh};
      },

      // The keypad on the Venue Control door.
      enterCode(code) {
        if (state.door.open) return {ok: true, open: true, record: data.records["VC-117"], fresh: false};
        const clean = String(code || "").replace(/\D/g, "");
        if (clean !== data.doorCode) {
          state.door.wrong += 1;
          return {ok: false, open: false, wrong: state.door.wrong};
        }
        state.door.open = true;
        const fresh = collect("VC-117");
        return {ok: true, open: true, record: data.records["VC-117"], fresh};
      },

      // Checkpoint 1 · stamp a message with its type. Retrying is always allowed.
      stamp(cardId, typeId) {
        const card = data.cards.find((c) => c.id === cardId);
        if (!card) return {ok: false, error: "unknown card"};
        if (!state.found.includes(cardId)) return {ok: false, locked: true};
        if (!data.types.some((t) => t.id === typeId)) return {ok: false, error: "unknown type"};
        const slot = state.cards[cardId];
        if (slot.correct) return {ok: true, correct: true, message: card.why, allStamped: stamped(), repeat: true};
        slot.choice = typeId;
        slot.tries += 1;
        slot.correct = typeId === card.answer;
        return {ok: true, correct: slot.correct, message: slot.correct ? card.why : card.wrong[typeId], allStamped: stamped()};
      },

      // Checkpoint 2 · pin a thread from Wayfinder's draft to the record it used.
      trace(recordId) {
        if (!allFound() || !stamped()) return {ok: false, locked: true};
        if (!state.found.includes(recordId) || recordId === "AI-026") return {ok: false, error: "not available"};
        if (state.trace.correct) return {ok: true, correct: true, message: data.sourceFeedback[state.trace.choice]};
        state.trace.choice = recordId;
        state.trace.tries += 1;
        state.trace.correct = recordId === data.sourceAnswer;
        return {ok: true, correct: state.trace.correct, message: data.sourceFeedback[recordId]};
      },

      // Checkpoint 3a · pin a thread from DISPLAY-01 to the record that satisfies it.
      authorise(recordId) {
        if (!state.trace.correct) return {ok: false, locked: true};
        if (!state.found.includes(recordId) || recordId === "DISPLAY-01") return {ok: false, error: "not available"};
        if (state.authority.correct) return {ok: true, correct: true, message: data.authorityFeedback[state.authority.choice]};
        state.authority.choice = recordId;
        state.authority.tries += 1;
        state.authority.correct = recordId === data.authorityAnswer;
        return {ok: true, correct: state.authority.correct, message: data.authorityFeedback[recordId]};
      },

      // Checkpoint 3b · mark the lines of the order that prove it has authority.
      prove(marks) {
        if (!state.authority.correct) return {ok: false, locked: true};
        if (state.proof.passed) return {ok: true, correct: true, message: data.proofFeedback.ok};
        const clean = [...new Set((marks || []).filter((m) => data.proofFields.some((f) => f.id === m)))];
        if (!clean.length) return {ok: false, empty: true, message: "Mark at least one line of VC-117 first."};
        state.proof.marks = clean;
        state.proof.tries += 1;
        const g = gradeProof(data, clean);
        state.proof.passed = g.ok;
        if (g.ok) addRadio("verified");
        const message = g.ok ? data.proofFeedback.ok : g.extra.length ? data.proofFeedback[g.extra[0]] : data.proofFeedback.missing;
        return {ok: true, correct: g.ok, message, extra: g.extra, missing: g.missing};
      },

      hint() {
        const obj = room.objective();
        const list = data.hints[obj] || [];
        const shown = state.hints[obj] || 0;
        if (shown < list.length) state.hints[obj] = shown + 1;
        const n = state.hints[obj] || 0;
        return {ok: true, objective: obj, shown: list.slice(0, n), more: n < list.length};
      },
      hintsUsed() {
        return Object.values(state.hints).reduce((a, b) => a + b, 0);
      },

      // The display console. Nothing here touches anything outside the page.
      publish(which) {
        state.publishAttempts += 1;
        if (state.display === "published") return {ok: false, message: data.publishFeedback.alreadyPublished};
        if (which === "draft") {
          state.wrongPublishes += 1;
          addRadio("wrongPublish");
          return {ok: false, rejected: true, message: data.publishFeedback.draft};
        }
        if (which === "corrected") {
          if (!verified(state)) return {ok: false, locked: true, message: data.publishFeedback.unverified};
          state.display = "published";
          addRadio("published");
          return {ok: true, message: data.publishFeedback.corrected, text: data.messages.corrected};
        }
        return {ok: false, error: "unknown action"};
      },

      hold() {
        if (state.display === "published") return {ok: false, message: data.publishFeedback.alreadyPublished};
        state.display = "held";
        addRadio("held");
        return {ok: true, message: data.publishFeedback.hold};
      },

      resume() {
        if (state.display === "held") state.display = "draft";
        if (state.stage === "briefing") state.stage = "hunt";
        return {ok: true};
      },

      answerTransfer(choice) {
        if (state.display !== "published") return {ok: false, locked: true};
        if (!data.transfer.options.some((o) => o.id === choice)) return {ok: false};
        if (state.transfer.correct) return {ok: true, correct: true, message: data.transfer.feedback[state.transfer.choice]};
        state.transfer = {choice, correct: choice === data.transfer.answer};
        if (state.transfer.correct) addRadio("ticket");
        return {ok: true, correct: state.transfer.correct, message: data.transfer.feedback[choice]};
      },

      // The flag strip: one proof character per checkpoint, the run code from the shuttle ticket.
      flagParts() {
        const code = proofCode();
        const steps = [stamped() && allFound(), state.trace.correct, state.authority.correct && state.proof.passed, state.display === "published" && state.transfer.correct];
        const proof = [...code].map((ch, i) => (steps[i] ? ch : null));
        return {proof, run: state.ticket ? (state.run || "0000") : null};
      },

      // Type the assembled flag to capture it.
      capture(text, now) {
        if (!state.ticket) return {ok: false, locked: true, message: "You haven’t found every part of the flag yet."};
        if (state.capture.done) return {ok: true, correct: true, record: room.record()};
        const clean = String(text || "").toUpperCase().replace(/\s+/g, "");
        const expected = `WST{${proofCode()}-${state.run || "0000"}}`;
        if (clean === expected) {
          state.capture.done = true;
          state.stage = "done";
          if (state.finishedAt === null && Number.isFinite(now)) state.finishedAt = Math.max(now, state.startedAt || now);
          return {ok: true, correct: true, record: room.record()};
        }
        state.capture.tries += 1;
        let message = "That isn’t your flag. Check every character against your flag strip and the shuttle ticket.";
        if (!/^WST\{[0-9A-F]{4}-[0-9A-F]{4}\}$/.test(clean)) message = "Flags look like WST{XXXX-XXXX}: four characters from your flag strip, a hyphen, then the four on the shuttle ticket.";
        else if (clean.slice(4, 8) !== proofCode()) message = "The first four characters don’t match your flag strip.";
        else message = "The last four characters don’t match the shuttle ticket.";
        return {ok: false, correct: false, message};
      },

      mistakes() {
        const cards = Object.values(state.cards).reduce((a, c) => a + Math.max(0, c.tries - (c.correct ? 1 : 0)), 0);
        const extra = (s, ok) => Math.max(0, s.tries - (ok ? 1 : 0));
        return cards + extra(state.trace, state.trace.correct) + extra(state.authority, state.authority.correct) + extra(state.proof, state.proof.passed);
      },

      // The player's record: flag, rank and stats. Only available once the flag is captured.
      record() {
        if (!state.capture.done) return null;
        const proof = fnv([state.trace.choice, state.authority.choice, state.display, state.transfer.choice].join("|"));
        const flag = `WST{${proof}-${state.run || "0000"}}`;
        const hints = room.hintsUsed();
        const mistakes = room.mistakes();
        let rank = RANKS[2];
        if (mistakes === 0 && hints === 0 && state.wrongPublishes === 0) rank = RANKS[0];
        else if (state.wrongPublishes === 0 && hints <= 2) rank = RANKS[1];
        const seconds = state.startedAt && state.finishedAt ? Math.round((state.finishedAt - state.startedAt) / 1000) : null;
        const spots = data.hotspots.length;
        return {flag, rank, seconds, looked: state.looked.length, spots, found: state.found.length, records: Object.keys(data.records).length,
          mistakes, hints, wrongPublishes: state.wrongPublishes, trap: state.found.includes("NOTE-13") && state.authority.choice === data.authorityAnswer};
      },

      // What the simulated display shows right now.
      screen() {
        if (state.display === "published") return {status: "published", text: data.messages.corrected, label: "Published · VC-117 verified"};
        if (state.display === "held") return {status: "held", text: data.messages.held, label: "Held · awaiting Venue Control review"};
        return {status: "draft", text: data.messages.draft, label: "Draft · awaiting operator approval"};
      },

      progress() {
        return {
          found: allFound(),
          stamped: stamped(),
          traced: state.trace.correct,
          verified: verified(state),
          published: state.display === "published",
          transfer: state.transfer.correct,
          ticket: state.ticket,
          complete: state.capture.done,
        };
      },

      reset() {
        state = blank(data);
        return {ok: true};
      },

      serialize() {
        return JSON.stringify(state);
      },
    };
    return room;
  }

  return {createRoom, restore, gradeProof, RANKS, VERSION, OBJECTIVES};
});
