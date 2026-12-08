# Security policy

Who Said That? is a training room that runs entirely on your own computer. It doesn't contain a vulnerable target. Wayfinder, the display and the radio are a scripted simulation on the page.

Anything that lets the room harm the person running it is a bug, and we want to hear about it. For example:

- reaching the local server from another computer, or from a web page on another origin,
- the server returning any file other than the room's own page, styles, scripts and icon,
- the room reading or writing files, running commands, or making any network request,
- script injection (XSS) through any text in the room or its saved progress.

## Reporting

Please use GitHub's **private vulnerability reporting** (the *Security* tab, then *Report a vulnerability*) rather than a public issue. Include the steps to reproduce, your operating system and browser, and whether you opened `index.html` directly or used a launcher.

## Design summary

- **Opened directly:** the page's Content Security Policy blocks every network connection (`connect-src 'none'`). It allows only its own scripts and styles, uses Trusted Types, and has no inline script.
- **Launcher:** `server.py` uses only Python's standard library. It listens on `127.0.0.1` and refuses any other address. It serves only `index.html`, `favicon.svg`, `css/` and `js/`, read-only. It accepts only GET and HEAD, uses a `Host` allow-list against DNS rebinding, and sends the CSP, `nosniff`, `DENY` framing and `same-origin` headers.
- **Install:** the launchers install and download nothing. There are no dependencies.
- **Data:** your progress and sound choice are saved in your browser's local storage on this device only. **Reset room** clears them.
- **Code:** all text is inserted with `textContent`, never parsed as HTML. There's no `eval`, `fetch` or external URL.

`tests/test_room.py` checks each of these properties on Windows, macOS and Linux.
