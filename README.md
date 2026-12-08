# Who Said That?

**The show is over. The signs disagree.**

A beginner AI security training room about **trust boundaries, instruction authority and source verification**. It's a torch-lit scavenger hunt that takes 20–30 minutes and needs no prior knowledge. It runs entirely on your own computer, offline, with no account, API key, model or paid service.

![The welcome page: the arena doors slide open, fireworks burst over the dome and the crowd queues at the closed North Arcade](docs/screenshots/welcome.png)

## The story

The closing show at Harbourline Arena has just ended and thousands of people are pouring into the concourse. The arena's AI assistant, **Wayfinder**, has drafted a confident message for display C-3 telling visitors how to reach the shuttle pickup. It's waiting for your approval.

Then a steward comes on the radio: *"I have visitors asking why the sign says north. Control told us that side was closed."*

You're the duty display operator. The lights are down, so take a torch and search the concourse. The evidence is scattered: on a help desk, in a vendor binder, on the steward radio, behind a locked door. Work out who said what, and who actually has the authority to decide tonight's route, before anything goes on the sign. Then find the last piece of your flag.

![The hunt: sweep the dark concourse with your torch, with the flag strip filling in at the top](docs/screenshots/concourse.png)

## What makes it fun

| Hook | What happens |
| --- | --- |
| **Welcome page** | A boot log runs, the arena doors slide open, beams sweep the dome, fireworks burst, display C-3 drops in with the AI's draft and the title decodes. It plays every time you open the room. Skip it with **Esc**. |
| **Torch-lit concourse** | The concourse is dark. Move your torch (mouse, touch or keyboard) and things glint when the light finds them. There are 15 places to search, and most of them are decoys. |
| **Puzzles, not menus** | A whiteboard tells you which radio channel the stewards use. Tune the radio to hear them. The same whiteboard explains the Venue Control door code: work it out from what you hear and type it on the keypad. |
| **A planted trap** | An unsigned flyer turns up on the concourse claiming to be an instruction. Will you trust it? |
| **Rubber stamps** | Pick up (or drag) a stamp and slam it onto each message to say who said it: rule, request, reference or model output. |
| **Case board** | Pin red string from Wayfinder's draft to the record it used, then from the console's rule to the record that satisfies it. Mark the lines that actually prove authority with a highlighter. |
| **Flag strip** | Your flag `WST{····-····}` sits at the top of the screen. Every checkpoint you clear reveals one more character. The last four are on a shuttle ticket you only find once the sign is right. |
| **A world that reacts** | Publish the right route and the sign flips, the south floodlights come on, the shuttle pulls in and the crowd streams south. Publish the wrong one and the steward is on the radio. |
| **No game over** | Every wrong stamp, thread, code or flag gets specific feedback, and you can try again. Hints are there for each step if you need them. |
| **Flag captured** | Type the whole flag into the terminal yourself. The sign flips to FLAG CAPTURED, fireworks and confetti fly, and you get your rank, time and stats. |
| **Signature** | Designed by Miaad Salehinezamabadi. |
| **Sound effects** | Optional, synthesised cues for the radio, the keypad, stamps, string and the final switch. Muted until you turn them on. There is no music. |

![The case board: red string from the draft to its source, and from the rule to the order that satisfies it](docs/screenshots/board.png)

---

## Quick start

Choose **one** option.

### Option A: one-click launcher (Windows, macOS, Linux)

Needs [Python 3.10 or newer](https://www.python.org/downloads/). On Windows, tick **“Add python.exe to PATH”** during installation.

| System | In the `who-said-that` folder |
| --- | --- |
| **Windows 10 / 11** | Double-click **`start-windows.bat`** |
| **macOS** | Double-click **`start-mac.command`**. The first time, macOS may ask you to confirm: right-click (or Control-click) it and choose **Open**. Or run `bash start.sh` in Terminal. |
| **Linux** | Open a terminal in the folder and run `bash start.sh` |
| **ChromeOS, iPad, Android** | Use Option B, or open a copy hosted on the web (see *Hosting it for a class*). |

Your browser opens the room at **http://127.0.0.1:8078**. Nothing is installed or downloaded, because the launcher uses Python's built-in web server. Keep the window open while you play, and press **Ctrl+C** in it to stop.

The launcher deals with the usual problems itself. If port 8078 is busy, it uses the next free port. If the room is already running, it opens the running copy. If Python isn't installed, it opens the room straight from its file instead (Option B).

### Option B: just open the file

Double-click **`index.html`**. The room runs completely in the browser, so this works in Chrome, Edge, Firefox and Safari with nothing else installed.

Supported browsers: current versions of Chrome, Edge, Firefox and Safari (2023 or newer) on desktop, tablet and phone. Older browsers still run the room with simpler animation.

### Hosting it for a class

The room is plain HTML, CSS and JavaScript with no build step. Upload `index.html`, `favicon.svg`, `css/` and `js/` to any static host, such as GitHub Pages, Netlify or an internal web server. No server code or environment variables are needed.

---

## How to play (no spoilers)

1. **Take the torch.** The welcome page opens the room, and the briefing explains the situation. Press **Start the hunt**.
2. **Search the concourse.** Sweep your torch across the dark concourse and select anything that catches the light. Six records are on your hunt list. Some need a clue, a radio channel or a door code. Something else is out there too. **Floodlights** turn the lights up if you'd rather not use the torch.
3. **Stamp who said it.** Label each message as an application rule, a user request, a retrieved reference or a model output. Label each by what it *is*, not by what it says.
4. **Pin the string.** On the case board, connect Wayfinder's draft to the record it used, and the console's rule to the record that satisfies it. Then mark the lines of that record that prove its authority.
5. **Publish or hold.** Use the display console. You can hold the draft for review at any time.
6. **One last check.** Answer the what-if question in the debrief.
7. **Find the ticket and capture the flag.** The last four characters of your flag are somewhere on the concourse. Find them, then type your whole flag (`WST{XXXX-XXXX}`) into the flag terminal. Every run's flag is unique, and **View your flag** brings it back at any time.

The objective bar at the top always says what to do next, and **Hint** gives a nudge for the current step.

![Flag captured: the sign flips, fireworks and confetti fly and the flag decodes (blurred here)](docs/screenshots/flag-captured.png)

Your progress is saved in this browser, so you can close the tab and come back. **Reset room** and **Replay the room** clear your progress and start again from the welcome page.

> **No spoilers, please.** If you post about the room, share your flag, rank and time, not the answers.

## Is it safe to run?

Yes. Nothing in the room can reach outside your browser, and the launcher's server is locked down.

| Concern | What the room does |
| --- | --- |
| **It's a simulation** | Display C-3, Wayfinder, the radio and the concourse are drawn on the page. Nothing controls a real sign, calls an AI model or contacts anyone. |
| **Network** | No telemetry, analytics, CDNs, fonts or third-party requests. The page's Content Security Policy sets `connect-src 'none'`, so the browser itself blocks any connection attempt. |
| **Who can reach it** | The launcher's server listens on `127.0.0.1` only and **refuses to start on any other address**. A `Host` allow-list blocks DNS-rebinding attacks from web pages. |
| **What it can touch** | The server only reads the room's own page, styles, scripts and icon. Every other path, including its own code, returns 404. It accepts only GET and HEAD, writes nothing to disk and runs no commands. |
| **Install** | Nothing to install. The launchers use Python's standard library and never run `pip` or download anything. |
| **XSS and injection** | All text is inserted with `textContent`, never parsed as HTML. There is no `eval` or inline script. **Trusted Types** makes the browser refuse any HTML injection. |
| **Your data** | No accounts, keys or credentials. Your progress and sound preference are kept in this browser's local storage only, and **Reset room** clears them. All names, times and routes are fictional. |

Automated tests check every one of these properties. See [SECURITY.md](SECURITY.md) to report a problem.

## Accessibility

- Everything works with a keyboard alone, and every control shows a visible focus ring. Every place on the concourse is a real button: **Tab** moves the torch to it and **Enter** searches it.
- Stamps can be dragged, or picked up and placed with a click or **Enter**. The keypad also accepts the number keys.
- **Floodlights** light the whole concourse for anyone who finds the torch hard to use.
- Feedback, radio messages, evidence found and display changes are announced to screen readers. The display has a text alternative that always matches what it shows.
- Display states (draft, held, published) are shown with text and an icon, never colour alone.
- With **reduce motion** turned on in your operating system, the welcome animation, letter flips, crowd movement, fireworks and confetti stop. Every change happens instantly, with the same text.
- On narrow screens the concourse pans sideways inside its frame, and every task stacks in order.

## Sound

The room has **no music**. Short sound effects mark the key moments: finding evidence, the radio, the keypad, stamps, string, right and wrong answers, the doors opening and the display switching. They are **synthesised live in your browser** with the Web Audio API: there are no audio files, samples or downloads.

Sound is **off by default**. Turn it on with the **Sound** button in the header. Your choice is remembered on this device.

## How it works

| Part | What it does |
| --- | --- |
| `index.html` | The page: welcome, briefing, the concourse, the hunt steps, the flag terminal and the display console. |
| `js/case.js` | **The case file (spoilers).** Every record, hiding place, clue, message and piece of feedback. |
| `js/engine.js` | The room's rules as a small, deterministic state machine. It decides what is found, what is locked, what counts as verified, which flag characters you've earned and what the display shows. |
| `js/app.js` | Connects the engine to the page, saves progress on this device and handles focus and announcements. |
| `js/scene.js` | The dot-matrix display, the torch-lit concourse, the crowd, the welcome and finale scenes, all drawn as SVG in code. |
| `js/sound.js` | The optional synthesised sound effects. |
| `css/style.css` | Layout, the graphite and signal-green console style, and every animation. |
| `server.py` | The optional local server used by the launchers (Python standard library only). |
| `start-windows.bat` · `start-mac.command` · `start.sh` | One-click launchers for Windows, macOS and Linux. |

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `WST_PORT` | `8078` | First port to try. The launcher moves to the next free one automatically. |
| `WST_NO_BROWSER` | not set | Set to `1` to start the server without opening a browser. |

## Tests

```sh
python3 -m unittest discover -s tests -v
```

On Windows use `py -3` instead of `python3`. The GitHub Actions workflow runs the suite and a self-check of every launcher (`start-windows.bat`, `start-mac.command`, `start.sh`) on Windows, macOS and Linux with Python 3.10 and 3.13.

## Troubleshooting

- **The launcher says Python wasn't found.** The room opens straight from `index.html` instead, which works just as well. To use the launcher, install Python 3.10+ from python.org (on Windows, tick “Add python.exe to PATH”).
- **macOS says `start-mac.command` can't be opened.** Right-click (or Control-click) it, choose **Open**, then **Open** again. You only need to do this once. You can also run `bash start.sh` in Terminal, or simply open `index.html`.
- **Windows shows “Windows protected your PC”.** Click **More info**, then **Run anyway**. The launcher is a short, readable text file that only starts `server.py`.
- **The page is blank when opened from the file.** A browser policy may be blocking local files. Use the launcher (Option A) instead.
- **No sound.** Sound is off by default. Click **Sound** in the header and check your system volume.
- **I can't find anything on the concourse.** Turn on **Floodlights**, drag the concourse sideways (it's wider than the screen) and use **Hint**.
- **I want to start again.** Click **Reset room** in the header, or **Replay the room** at the end.
- **The page says the server isn't responding.** The launcher window was closed. Start it again and reload.

## Credits and licence

**Designed by Miaad Salehinezamabadi.** Concept, room design, code and sound. © 2026 Miaad Salehinezamabadi. Released under [CC BY-NC-ND 4.0](LICENSE): free to download, play and share unchanged with credit; no commercial use, no modified or rebranded versions.

Harbourline Arena, Wayfinder, Brightway Event Services and every name, time and route in the room are fictional.

Instructors: contact the designer for the answer key. · [Security policy](SECURITY.md)
