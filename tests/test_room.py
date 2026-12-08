"""Safety and packaging checks for Who Said That?

Standard library only. Run from the room's folder:
    python -m unittest discover -s tests -v
"""

import json
import os
import re
import socket
import subprocess
import sys
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import server  # noqa: E402

SHIPPED = ["index.html", "favicon.svg", "css/style.css", "js/case.js", "js/engine.js", "js/scene.js", "js/sound.js", "js/app.js"]
SCRIPTS = [f for f in SHIPPED if f.endswith(".js")]


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


class StaticFiles(unittest.TestCase):
    def test_every_shipped_file_exists(self):
        for rel in SHIPPED + ["server.py", "start.sh", "start-mac.command", "start-windows.bat", "README.md", "LICENSE", "SECURITY.md"]:
            self.assertTrue((ROOT / rel).is_file(), rel)

    def test_page_only_references_local_files(self):
        html = read("index.html")
        refs = re.findall(r'(?:src|href)="([^"#]+)"', html)
        self.assertGreaterEqual(len(refs), 7)
        for ref in refs:
            self.assertNotRegex(ref, r"^(?:[a-z]+:|//)", ref)
            self.assertTrue((ROOT / ref).is_file(), ref)

    def test_page_has_a_strict_content_security_policy(self):
        html = read("index.html")
        csp = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', html).group(1)
        for rule in ["default-src 'self'", "script-src 'self'", "connect-src 'none'", "object-src 'none'",
                     "frame-src 'none'", "form-action 'none'", "base-uri 'none'", "trusted-types 'none'"]:
            self.assertIn(rule, csp)
        self.assertNotRegex(html, r"<script(?![^>]*\bsrc=)[^>]*>", "inline script")
        self.assertNotRegex(html, r'\son[a-z]+="', "inline event handler")

    def test_scripts_make_no_network_calls_and_never_parse_html(self):
        banned = [r"\bfetch\s*\(", r"XMLHttpRequest", r"WebSocket", r"EventSource", r"sendBeacon", r"\beval\s*\(",
                  r"new Function", r"innerHTML", r"outerHTML", r"insertAdjacentHTML", r"document\.write",
                  r"https?://(?!www\.w3\.org/2000/svg)", r"\bimport\s*\("]
        for rel in SCRIPTS:
            src = read(rel)
            for pattern in banned:
                self.assertIsNone(re.search(pattern, src), f"{rel} matches {pattern}")

    def test_styles_and_icon_load_nothing_external(self):
        self.assertNotRegex(read("css/style.css"), r"url\(|@import|https?:")
        self.assertNotRegex(read("favicon.svg"), r"https?://(?!www\.w3\.org/2000/svg)")

    def test_display_is_labelled_as_a_simulation(self):
        self.assertIn(">Simulation<", read("index.html"))

    def test_storage_stays_on_the_device(self):
        src = "".join(read(r) for r in SCRIPTS)
        # The only storage keys are the two constants below; every localStorage call goes through them.
        keys = set(re.findall(r'(?:STORE|KEY) = "(wst-[a-z0-9-]+)"', src))
        self.assertEqual(keys, {"wst-progress-v2", "wst-sound"})
        self.assertEqual(set(re.findall(r"localStorage\.\w+\((\w+)", src)), {"STORE", "KEY"})
        self.assertNotIn("sessionStorage", src)
        self.assertNotIn("document.cookie", src)
        self.assertNotIn("indexedDB", src)

    def test_sound_is_muted_by_default(self):
        self.assertRegex(read("js/sound.js"), r'enabled = localStorage\.getItem\(KEY\) === "on"')
        self.assertIn('aria-pressed="false"', read("index.html"))

    def test_launchers_install_and_download_nothing(self):
        for rel in ["start.sh", "start-mac.command", "start-windows.bat"]:
            text = read(rel)
            for word in ["pip", "curl", "wget", "Invoke-WebRequest", "venv", "sudo"]:
                self.assertNotIn(word, text, f"{rel} mentions {word}")
            self.assertIn("server.py" if rel != "start-mac.command" else "start.sh", text)

    @unittest.skipIf(os.name == "nt", "Windows has no executable bit")
    def test_mac_and_linux_launchers_are_executable(self):
        for rel in ["start.sh", "start-mac.command"]:
            self.assertTrue(os.access(ROOT / rel, os.X_OK), rel)

    def test_console_messages_are_plain_ascii(self):
        # Any Windows console code page can print them.
        for line in read("server.py").splitlines():
            if "print(" in line:
                self.assertTrue(line.isascii(), line)

    def test_page_works_without_dialog_support(self):
        app = read("js/app.js")
        self.assertIn("canDialog", app)

    def test_windows_launcher_uses_crlf(self):
        raw = (ROOT / "start-windows.bat").read_bytes()
        self.assertEqual(raw.count(b"\n"), raw.count(b"\r\n"))

    def test_server_uses_only_the_standard_library(self):
        tree = read("server.py")
        imports = set(re.findall(r"^(?:from|import) ([a-z_\.]+)", tree, re.M))
        allowed = {"hashlib", "json", "os", "sys", "webbrowser", "http", "http.server", "pathlib", "threading",
                   "urllib.parse", "urllib.request", "socket", "socketserver"}
        self.assertTrue(imports <= allowed, imports - allowed)
        for bad in ["subprocess", "os.system", "eval(", "exec(", "unlink", "rmtree", "write_text", "write_bytes", "mkdir", "shutil"]:
            self.assertNotIn(bad, tree, bad)


class Paths(unittest.TestCase):
    def test_allowed_paths(self):
        for path in ["/", "/index.html", "/favicon.svg", "/css/style.css", "/js/app.js", "/js/case.js?x=1"]:
            self.assertIsNotNone(server.public_path(path), path)

    def test_everything_else_is_refused(self):
        for path in ["/README.md", "/server.py", "/start.sh", "/LICENSE", "/tests/test_room.py", "/.git/config",
                     "/../server.py", "/css/../server.py", "/%2e%2e/server.py", "/css/%2e%2e/server.py",
                     "/css/..%2fserver.py", "/js/..%5cserver.py", "/css\\..\\server.py", "/%00index.html",
                     "/css/", "/js", "/docs/screenshots/room-desktop.png", "/%ff", "//etc/passwd", "/.hidden"]:
            self.assertIsNone(server.public_path(path), path)


class LiveServer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = server.make_server(0)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()

    def request(self, method, path, host=None):
        conn = HTTPConnection("127.0.0.1", self.port, timeout=5)
        conn.putrequest(method, path, skip_host=True)
        conn.putheader("Host", host or f"127.0.0.1:{self.port}")
        conn.endheaders()
        res = conn.getresponse()
        body = res.read()
        conn.close()
        return res, body

    def test_binds_to_loopback_only(self):
        self.assertEqual(self.httpd.server_address[0], "127.0.0.1")

    def test_serves_the_room_with_security_headers(self):
        res, body = self.request("GET", "/")
        self.assertEqual(res.status, 200)
        self.assertIn(b"Who Said That?", body)
        self.assertEqual(res.getheader("Content-Type"), "text/html; charset=utf-8")
        self.assertIn("connect-src 'none'", res.getheader("Content-Security-Policy"))
        self.assertIn("frame-ancestors 'none'", res.getheader("Content-Security-Policy"))
        self.assertEqual(res.getheader("X-Content-Type-Options"), "nosniff")
        self.assertEqual(res.getheader("X-Frame-Options"), "DENY")
        self.assertEqual(res.getheader("Referrer-Policy"), "no-referrer")
        self.assertEqual(res.getheader("Cross-Origin-Opener-Policy"), "same-origin")
        self.assertEqual(res.getheader("Server"), "WhoSaidThat")

    def test_assets_have_correct_types(self):
        for path, kind in [("/js/app.js", "text/javascript"), ("/css/style.css", "text/css"), ("/favicon.svg", "image/svg+xml")]:
            res, _ = self.request("GET", path)
            self.assertEqual(res.status, 200, path)
            self.assertTrue(res.getheader("Content-Type").startswith(kind), path)

    def test_private_and_traversal_paths_are_404(self):
        for path in ["/server.py", "/README.md", "/tests/test_room.py", "/../server.py", "/%2e%2e/%2e%2e/etc/passwd", "/.git/HEAD"]:
            res, body = self.request("GET", path)
            self.assertEqual(res.status, 404, path)
            self.assertNotIn(b"import", body)

    def test_only_get_and_head_are_allowed(self):
        for method in ["POST", "PUT", "DELETE", "PATCH", "OPTIONS"]:
            res, _ = self.request(method, "/")
            self.assertEqual(res.status, 405, method)
        res, body = self.request("HEAD", "/")
        self.assertEqual(res.status, 200)
        self.assertEqual(body, b"")

    def test_unknown_host_is_refused(self):
        for host in ["evil.example", f"evil.example:{self.port}", "127.0.0.1", f"192.168.0.10:{self.port}"]:
            res, _ = self.request("GET", "/", host=host)
            self.assertEqual(res.status, 421, host)
        res, _ = self.request("GET", "/", host=f"localhost:{self.port}")
        self.assertEqual(res.status, 200)

    def test_health_identifies_this_build(self):
        res, body = self.request("GET", "/health")
        data = json.loads(body)
        self.assertEqual(data, {"room": "who-said-that", "build": server.BUILD})
        self.assertEqual(server.running_room(self.port), "same")


class Launch(unittest.TestCase):
    def run_server(self, env):
        full = dict(os.environ, **env)
        return subprocess.run([sys.executable, str(ROOT / "server.py")], cwd=ROOT, env=full,
                              capture_output=True, text=True, timeout=30)

    def test_startup_skips_reverse_dns(self):
        # A reverse lookup of 127.0.0.1 can stall for 30+ seconds on some networks.
        import socket
        sys.path.insert(0, str(ROOT))
        sys.dont_write_bytecode = True
        try:
            import server
            original = socket.getfqdn
            socket.getfqdn = lambda *a: (_ for _ in ()).throw(AssertionError("reverse DNS lookup"))
            try:
                srv = server.make_server(free_port())
                srv.server_close()
            finally:
                socket.getfqdn = original
        finally:
            sys.path.remove(str(ROOT))

    def test_refuses_any_address_but_loopback(self):
        result = self.run_server({"WST_HOST": "0.0.0.0", "WST_NO_BROWSER": "1"})
        self.assertEqual(result.returncode, 2)
        self.assertIn("Refusing to listen", result.stdout)

    def test_self_check_starts_serves_and_stops(self):
        result = self.run_server({"WST_SMOKE": "1", "WST_PORT": str(free_port())})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("Self-check passed.", result.stdout)

    def test_moves_to_the_next_port_when_busy(self):
        port = free_port()
        blocker = socket.socket()
        blocker.bind(("127.0.0.1", port))
        blocker.listen(1)
        try:
            result = self.run_server({"WST_SMOKE": "1", "WST_PORT": str(port)})
        finally:
            blocker.close()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("was busy", result.stdout)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


if __name__ == "__main__":
    unittest.main()
