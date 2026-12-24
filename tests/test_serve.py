"""python3 -m unittest tests/test_serve.py: a stub `claude` and a fake Ollama; no network and no login needed."""
import http.client, http.server, json, os, shutil, signal, socket, subprocess, sys, tempfile, textwrap, threading, time, unittest, urllib.parse
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.dont_write_bytecode = True
import serve


def never(*a, **k): raise AssertionError("a test may not start a real program")


serve.subprocess = type("NoPrograms", (), {"Popen": never})   # in this process; Case.serve guards the server's
GUARD = """
import signal; signal.signal(signal.SIGINT, signal.default_int_handler)   # a shell's "&" would make it ignored
real = serve.subprocess.Popen
def guarded(cmd, *a, **k):
    if not cmd[0].startswith(%r):
        import os; print("Traceback: a test tried to start the real", cmd[0], file=sys.stderr, flush=True); os._exit(9)
    return real(cmd, *a, **k)
serve.subprocess.Popen = guarded
"""

STUB = """\
#!%s
import json, os, sys, time
here = os.path.dirname(os.path.abspath(__file__))
def mode(): return open(here + "/mode").read()
def log(**k):
    with open(here + "/log", "a") as f: f.write(json.dumps(dict(k, pid=os.getpid())) + "\\n")
def say(**k): print(json.dumps(k), flush=True)
spare = "--input-format" in sys.argv
log(argv=sys.argv[1:], spare=spare, env=[k for k in os.environ if k.startswith("CLAUDE")])
raw = sys.stdin.readline() if spare else sys.stdin.read()
if not raw: sys.exit()
ask = json.loads(raw)["message"]["content"] if spare else raw
log(ask=ask, spare=spare, model=sys.argv[sys.argv.index("--model") + 1], thinks="MAX_THINKING_TOKENS" not in os.environ)
m = mode()
if "Say OK" in ask and m not in ("login", "limit", "hang"): m = "ok"
def end(text, status=None): say(type="result", is_error=status is not None, api_error_status=status, result=text); sys.exit()
def delta(t): say(type="stream_event", event={"type": "content_block_delta", "delta": {"type": "text_delta", "text": t}})
say(type="system", subtype="init")
if m == "login": end("Failed to authenticate. API Error: 401 OAuth access token has expired.", 401)
if m == "limit": say(type="assistant", error="rate_limit"); end("You've hit your session limit", 429)
if m == "hang": time.sleep(60)
if m == "garbage": print("not json"); sys.exit(1)
if m == "badspare" and spare: sys.exit(1)
if "JSON schema" in ask:
    n = open(here + "/log").read().count("JSON schema")
    end("Sure: {broken" if m == "badjson" or m == "badonce" and n < 2 else 'Here: {"better": "ok", "g0": true} there')
delta("Hello ")
if m == "midfail": end("API Error: 500", 500)
time.sleep(0.3)
delta("there."); end("Hello there.")
"""


class FakeOllama(http.server.BaseHTTPRequestHandler):
    tags, script, asked, cut, busy, most = ["gemma3:4b"], "ok", [], 0, 0, 0

    def log_message(self, *a): pass

    def do_GET(self):
        self.send_response(200); self.end_headers()
        self.wfile.write(json.dumps({"models": [{"name": n} for n in self.tags]}).encode())

    def do_POST(self):
        F, ask = FakeOllama, json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        F.asked.append(ask)
        F.busy += 1; F.most = max(F.most, F.busy)
        try:
            if F.script == "500":
                self.send_response(500); self.end_headers(); return self.wfile.write(b'{"error":"boom"}')
            self.send_response(200); self.end_headers()
            words = ['{"better":', ' "ok"', "}"] if ask.get("format") else ["Hi ", "from ", "Ollama."]
            if ask.get("format") and (F.script == "badjson" or F.script == "badonce" and len(F.asked) < 2):
                words = words[:1]
            for i, w in enumerate(words):
                self.wfile.write(json.dumps({"message": {"content": w}, "done": False}).encode() + b"\n")
                if F.script == "midfail":
                    return
                time.sleep(0.5 if F.script == "slow" else 0.05)
            self.wfile.write(b'{"message":{"content":""},"done":true}\n')
        except OSError:
            F.cut += 1
        finally:
            F.busy -= 1


def alive(pid):
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def until(ok, secs=5):
    end = time.time() + secs
    while time.time() < end:
        if ok():
            return True
        time.sleep(0.05)
    return False


USER = [{"role": "system", "content": "Be a waiter."}, {"role": "user", "content": "--help me"}]
FIX = {"messages": USER, "format": {"type": "object", "properties": {"better": {"type": "string"}}, "required": ["better"]}, "temperature": 0}
JUDGE = {"messages": USER, "format": {"type": "object", "properties": {"g0": {"type": "boolean"}}, "required": ["g0"]}, "temperature": 0}


class Case(unittest.TestCase):
    """Each test has its own server process, unless it starts none."""
    engine = None

    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.dir, True)
        self.write("claude", STUB % sys.executable)
        self.write("ollama", "#!/bin/sh\nexit 1\n")   # never the real one
        self.write("log", "")
        self.mode("ok")
        F = FakeOllama
        F.tags, F.script, F.asked, F.cut, F.busy, F.most = ["gemma3:4b"], "ok", [], 0, 0, 0
        self.fake = http.server.ThreadingHTTPServer(("127.0.0.1", 0), F)
        threading.Thread(target=self.fake.serve_forever, args=(0.05,), daemon=True).start()
        self.addCleanup(self.stop_fake)

    def stop_fake(self):
        if self.fake:
            self.fake.shutdown(); self.fake.server_close(); self.fake = None

    def write(self, name, text):
        path = os.path.join(self.dir, name)
        with open(path, "w") as f:
            f.write(text)
        os.chmod(path, 0o755)

    def mode(self, m): self.write("mode", m)

    def log(self):
        with open(os.path.join(self.dir, "log")) as f:
            return [json.loads(l) for l in f]

    def serve(self, patch="", **env):
        """patch: Python run in the server first, to shorten its waits."""
        env = {"PATH": self.dir + ":/usr/bin:/bin", "HOME": self.dir, "CLAUDE_CODE_X": "1", "PYTHONDONTWRITEBYTECODE": "1",
               "SHADOW_OLLAMA_URL": f"http://127.0.0.1:{self.fake.server_address[1]}", **env}
        code = f"import sys; sys.path.insert(0, {ROOT!r}); import serve; sys.argv = ['serve.py', '0']\n{GUARD % self.dir}\n{textwrap.dedent(patch)}\nserve.main()"
        self.server = subprocess.Popen([sys.executable, "-c", code], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        self.addCleanup(self.stop_server)
        self.port = int(self.server.stdout.readline().rsplit(":", 1)[1])

    def stop_server(self, sig=signal.SIGTERM):
        if self.server:
            self.server.send_signal(sig)
            err = self.server.communicate(timeout=10)[1]
            self.server = None
            self.assertNotIn("Traceback", err)

    def open(self, method, path="/api/talk", body=None, **headers):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=20)
        self.addCleanup(c.close)
        head = {"Content-Type": "application/json"} if body is not None else {}
        head.update({k.replace("_", "-"): v for k, v in headers.items()})
        c.request(method, path, body if body is None or isinstance(body, bytes) else json.dumps(body), head)
        return c.getresponse()

    def get(self): return json.load(self.open("GET"))

    def post(self, **body):
        r = self.open("POST", body={"messages": USER, **body})
        return r.status, json.load(r)

    def stream(self, **body):
        """[(seconds, line)]"""
        t, r = time.time(), self.open("POST", body={"messages": USER, "stream": True, **body})
        self.assertEqual((r.status, r.getheader("Content-Type")), (200, "application/x-ndjson"))
        return [(time.time() - t, json.loads(l)) for l in r]


class Claude(Case):
    def test_json_answer(self):
        self.serve()
        self.assertEqual(self.get(), {"engine": "claude", "model": "Claude"})
        self.assertEqual(self.post(), (200, {"engine": "claude", "text": "Hello there."}))
        self.assertEqual(json.loads(self.post(**FIX)[1]["text"])["better"], "ok")
        self.assertFalse(FakeOllama.asked)

    def test_stream(self):
        self.serve(); self.get()
        got = self.stream()
        self.assertEqual([l for _, l in got], [{"delta": "Hello "}, {"delta": "there."}, {"done": True, "engine": "claude", "text": "Hello there."}])
        self.assertGreater(got[1][0] - got[0][0], 0.2, "sent as it comes, not at the end")

    def test_stream_with_format_is_plain_json(self):
        self.serve(); self.get()
        self.assertEqual(self.post(stream=True, **FIX)[1]["engine"], "claude")

    def test_command_line_has_nothing_from_the_page_and_no_tools(self):
        self.serve(); self.get(); self.post(); self.post(careful=True, **FIX)
        starts = [l for l in self.log() if "argv" in l]
        for l in starts:
            a = l["argv"]
            self.assertEqual((a[a.index("--tools") + 1], a[a.index("--setting-sources") + 1]), ("", ""))
            self.assertLessEqual({"--strict-mcp-config", "--no-session-persistence", "--disable-slash-commands"}, set(a))
            self.assertNotIn("waiter", " ".join(a)); self.assertNotIn("--help me", a)
            self.assertNotIn("CLAUDE_CODE_X", l["env"])

    def test_always_sonnet_without_thinking(self):
        self.serve(); self.get(); self.post(); self.post(**JUDGE); self.post(careful=True, **FIX)
        self.assertEqual({(l["model"], l["thinks"]) for l in self.log() if "ask" in l}, {("sonnet", False)})

    def test_the_guard_against_real_programs(self):
        self.serve("serve.find_exe = lambda *a: '/opt/homebrew/bin/claude'")
        with self.assertRaises((OSError, http.client.HTTPException)): self.get()
        self.assertIn("tried to start the real", self.server.communicate(timeout=5)[1]); self.server = None

    def test_spares_answer_one_question_each_and_do_not_mix(self):
        self.serve(); self.get()
        self.assertTrue(until(lambda: sum("argv" in l and l["spare"] for l in self.log()) == 2))
        def ask(i): self.post(messages=[{"role": "user", "content": f"secret{i}"}])
        ts = [threading.Thread(target=ask, args=(i,)) for i in range(6)]
        [t.start() for t in ts]; [t.join() for t in ts]
        asks = [l for l in self.log() if "secret" in l.get("ask", "")]
        self.assertEqual(len({l["pid"] for l in asks}), 6)
        self.assertTrue(all(l["ask"].count("secret") == 1 for l in asks))
        self.assertGreaterEqual(sum(l["spare"] for l in asks), 2)

    def test_bad_spares_fall_back_to_a_fresh_process(self):
        self.mode("badspare"); self.serve(); self.get()
        for _ in range(3):
            self.assertEqual(self.post(), (200, {"engine": "claude", "text": "Hello there."}))
        n = sum("argv" in l and l["spare"] for l in self.log())
        self.post(); time.sleep(0.3)
        self.assertEqual(sum("argv" in l and l["spare"] for l in self.log()), n, "spares are given up after two failures")

    def test_idle_spares_end(self):
        self.serve("serve.IDLE = 0.5"); self.get()
        self.assertTrue(until(lambda: sum("argv" in l and l["spare"] for l in self.log()) == 2))
        self.assertTrue(until(lambda: not any(alive(l["pid"]) for l in self.log())))

    def test_nothing_left_after_stop(self):
        for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP, signal.SIGKILL):
            with self.subTest(sig):
                self.write("log", ""); self.mode("ok"); self.serve(); self.get()
                self.assertTrue(until(lambda: sum("argv" in l and l["spare"] for l in self.log()) == 2))
                self.stop_server(sig)
                self.assertTrue(until(lambda: not any(alive(l["pid"]) for l in self.log())))

    def test_running_question_ends_when_the_page_leaves(self):
        self.serve(); self.get(); self.mode("hang")
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        c.request("POST", "/api/talk", json.dumps({"messages": USER, "stream": True}), {"Content-Type": "application/json"})
        self.assertTrue(until(lambda: any("help me" in l.get("ask", "") for l in self.log())))
        pid = [l["pid"] for l in self.log() if "help me" in l.get("ask", "")][0]
        self.assertTrue(alive(pid))
        c.close()
        self.assertTrue(until(lambda: not alive(pid)))
        self.assertFalse(FakeOllama.asked)

    def test_bad_json_is_asked_again_once_then_ollama(self):
        self.serve(); self.get(); self.mode("badonce")
        self.assertEqual(self.post(**FIX)[1]["engine"], "claude")
        self.mode("badjson")
        self.assertEqual(self.post(**FIX)[1]["engine"], "ollama")
        self.mode("ok")
        self.assertEqual(self.post()[1]["engine"], "claude")


class ClaudeDown(Case):
    def test_reasons_and_fast_second_check(self):
        for m in ("login", "limit"):
            with self.subTest(m):
                self.mode(m); self.serve()
                self.assertEqual(self.get(), {"engine": "ollama", "model": "gemma3:4b", "error": None, "claude": m})
                n = len(self.log()); t = time.time(); self.get(); self.get()
                self.assertLess(time.time() - t, 1); self.assertEqual(len(self.log()), n)
                self.stop_server()

    def test_missing_and_off(self):
        self.serve("find = serve.find_exe; serve.find_exe = lambda n, *p: None if n == 'claude' else find(n, *p)")
        self.assertEqual(self.get()["claude"], "missing"); self.stop_server()
        self.serve(SHADOW_TALK_ENGINE="ollama")
        self.assertEqual(self.get()["claude"], "off"); self.post()
        self.assertFalse(self.log())

    def test_login_works_again_without_restart(self):
        self.mode("login"); self.serve("serve.RECHECK['login'] = 0.5"); self.get()
        self.assertEqual(self.post()[1]["engine"], "ollama")
        self.mode("ok"); time.sleep(0.6)
        self.assertEqual(self.post()[1]["engine"], "ollama")   # this one starts the check
        self.assertTrue(until(lambda: self.post()[1]["engine"] == "claude"))

    def test_slow_check_does_not_hold_the_page(self):
        self.mode("login"); self.serve("serve.RECHECK['login'] = 0.2"); self.get(); time.sleep(0.3)
        self.mode("hang"); t = time.time()
        self.assertEqual(self.get()["claude"], "login"); self.assertLess(time.time() - t, 4)
        t = time.time(); self.get(); self.assertLess(time.time() - t, 1)

    def test_failing_question_uses_ollama_in_the_same_request(self):
        for m, why in (("login", "login"), ("limit", "limit"), ("garbage", "failed")):
            with self.subTest(m):
                self.mode("ok"); self.serve(); self.get(); self.mode(m)
                lines = [l for _, l in self.stream()]
                self.assertEqual(lines[-1], {"done": True, "engine": "ollama", "text": "Hi from Ollama."})
                self.assertEqual("".join(l["delta"] for l in lines[:-1]), "Hi from Ollama.")
                self.assertEqual(self.get()["claude"], why); self.stop_server()

    def test_timeout_uses_ollama(self):
        self.serve("serve.FIRST = 1"); self.get(); self.mode("hang")
        self.assertEqual(self.post()[1]["engine"], "ollama")
        self.assertEqual(self.get()["claude"], "timeout")

    def test_failure_after_text_does_not_switch(self):
        self.serve(); self.get(); self.mode("midfail")
        self.assertEqual([l for _, l in self.stream()], [{"delta": "Hello "}, {"error": "API Error: 500"}])
        self.assertFalse(FakeOllama.asked)

    def test_failed_correction_keeps_claude_for_replies(self):
        self.serve(); self.get(); self.mode("limit")
        self.assertEqual(self.post(careful=True, **FIX)[1]["engine"], "ollama")
        self.mode("ok")
        self.assertEqual(self.post()[1]["engine"], "claude")


class Ollama(Case):
    def start(self, patch=""): self.serve(patch, SHADOW_TALK_ENGINE="ollama")

    def test_json_and_stream(self):
        self.start()
        self.assertEqual(self.post(temperature=0.2), (200, {"engine": "ollama", "text": "Hi from Ollama."}))
        self.assertEqual(FakeOllama.asked[0]["options"]["temperature"], 0.2)
        FakeOllama.script = "slow"; got = self.stream()
        self.assertEqual([l.get("delta") for _, l in got], ["Hi ", "from ", "Ollama.", None])
        self.assertGreater(got[-1][0] - got[0][0], 0.8)

    def test_bad_json(self):
        self.start(); FakeOllama.script = "badonce"
        self.assertEqual(json.loads(self.post(**FIX)[1]["text"]), {"better": "ok"})
        self.assertGreater(FakeOllama.asked[1]["options"]["temperature"], 0)
        FakeOllama.script, FakeOllama.asked[:] = "badjson", []
        self.assertEqual(self.post(**FIX), (502, {"error": "bad-json"})); self.assertEqual(len(FakeOllama.asked), 2)

    def test_errors(self):
        self.start(); FakeOllama.script = "500"
        self.assertEqual(self.post(), (502, {"error": '{"error":"boom"}'})); self.assertEqual(self.post(stream=True)[0], 502)
        FakeOllama.script = "midfail"
        self.assertIn("error", self.stream()[-1][1]); self.assertEqual(self.post()[0], 502)
        FakeOllama.tags = []
        self.assertEqual(self.post(), (503, {"error": "no-model"})); self.assertEqual(self.post(stream=True), (503, {"error": "no-model"}))
        self.stop_fake()
        self.assertEqual(self.post(), (503, {"error": "not-started"}))
        t = time.time(); self.assertEqual(self.get()["error"], "not-started"); self.assertLess(time.time() - t, 0.2)

    def test_reply_goes_first_and_interrupts_a_correction(self):
        self.start(); FakeOllama.script = "slow"; done = []
        def go(name, **b): self.assertEqual(self.post(**b)[0], 200); done.append(name)
        ts = []
        for name, b in (("fix", {**FIX, "careful": True}), ("judge", FIX), ("reply", {})):
            ts.append(threading.Thread(target=go, args=(name,), kwargs=b)); ts[-1].start(); time.sleep(0.2)
        [t.join() for t in ts]
        self.assertEqual(done, ["reply", "judge", "fix"])

    def test_page_leaves(self):
        self.start(); FakeOllama.script = "slow"
        r = self.open("POST", body={"messages": USER, "stream": True}); r.readline(); r.close()
        self.assertTrue(until(lambda: FakeOllama.cut == 1))
        self.assertEqual(self.post()[0], 200)   # the queue is free again


class Safety(Case):
    def setUp(self):
        super().setUp(); self.serve(SHADOW_TALK_ENGINE="ollama")

    def test_only_this_page(self):
        ok = {"messages": USER}
        for h in ({"Host": "evil.com"}, {"Origin": "http://evil.com"}, {"Origin": "null"}, {"Content_Type": "text/plain"}):
            self.assertEqual(self.open("POST", body=ok, **h).status, 403, h)
        self.assertEqual(self.open("GET", Host="evil.com").status, 403)
        self.assertEqual(self.open("POST", body=ok, Origin=f"http://localhost:{self.port}").status, 200)
        self.assertEqual(self.open("POST", body=b"x", Content_Length="200000").status, 403)
        self.assertEqual(self.open("POST", body=b"x", Content_Length="-1").status, 403)

    def test_bad_requests(self):
        for b in (b"{", b"[]", b"5", {"messages": []}, {"messages": [{"role": "tool", "content": "x"}]}, {"messages": ["x"]}, {}):
            self.assertEqual(self.open("POST", body=b).status, 400, b)

    def test_files(self):
        for p in ("/", "/index.html", "/talk.js", "/talk.css", "/index.html?v=ID"):
            self.assertEqual(self.open("GET", p).status, 200, p)
        for p in ("/.git/config", "/.git/HEAD", "/.GIT/HEAD", "/%2egit/HEAD", "/x/../.git/HEAD", "/..%2f..%2fetc/passwd", "/tests/", "/tests/test_serve.py", "/Tests/a.js",
                  "/tools/shadow-align", "/serve.py", "/README.md", "/.gitignore", "/timing/", "/extension/manifest.json"):
            for m in ("GET", "HEAD"):
                self.assertEqual(self.open(m, p).status, 404, p)

    def test_loopback_only(self):
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("192.0.2.1", 9)); mine = s.getsockname()[0]   # sends nothing: only picks this Mac's own address
        except OSError:
            self.skipTest("no network address")
        finally:
            s.close()
        with self.assertRaises(OSError):
            socket.create_connection((mine, self.port), 1)


class Backup(Case):
    """In a temporary folder. PAGE is what a page sends."""
    ME, OTHER = "a1b2c3d4e5", "ffffffff00"

    def setUp(self):
        super().setUp()
        self.folder = os.path.join(self.dir, "saved")
        self.start()

    def start(self, patch=""): self.serve(patch, SHADOW_TALK_ENGINE="ollama", SHADOW_BACKUP_DIR=self.folder)

    n = 0

    def page(self, fix="x", id=ME, **more):
        Backup.n += 1
        return {"id": id, "rev": f"rev{Backup.n:08d}", "label": "Safari", "at": int(time.time() * 1000), "sum": {"fix": len(fix)}, "data": {"studio:talkfix": fix, "studio2:abc_-DEF": "{}"}, **more}

    def send(self, body, method="PUT", **h):
        r = self.open(method, "/api/backup", body, **h)
        return r.status, json.load(r)

    def ok(self, body):
        code, j = self.send(body)
        self.assertEqual((code, j["ok"]), (200, True))
        return j

    def browsers(self): return json.load(self.open("GET", "/api/backup"))["browsers"]

    def fix(self, id=ME, copy="current"): return json.load(self.open("GET", f"/api/backup?id={id}&copy={copy}"))["data"]["studio:talkfix"]

    def files(self, id=ME): return sorted(os.listdir(os.path.join(self.folder, id)))

    def age(self, days):
        """Makes the current version older."""
        f = os.path.join(self.folder, self.ME, "current.json")
        with open(f) as a:
            head, rest = a.read().split("\n", 1)
        m = json.loads(head.rstrip(",") + "}"); m["at"] -= days * 86_400_000; m["client"] -= days * 86_400_000
        with open(f, "w") as a:
            a.write(json.dumps(m)[:-1] + ",\n" + rest)

    def test_round_trip_and_modes(self):
        self.assertEqual(self.browsers(), [])
        text = "Nghe 😀 “được”\n\ud83d"   # half an emoji can be in a saved value
        j = self.ok(self.page(text)); self.ok(self.page("b", self.OTHER, label="Chrome"))
        self.assertEqual(self.fix(), text); self.assertEqual(self.fix(self.OTHER), "b")
        l = self.browsers()
        self.assertEqual([(b["id"], b["label"], b["copies"]) for b in l], [(self.OTHER, "Chrome", []), (self.ME, "Safari", [])])
        self.assertEqual((l[1]["at"], l[1]["sum"]), (j["at"], {"fix": len(text)}))
        self.assertEqual(os.stat(self.folder).st_mode & 0o777, 0o700)
        for d, _, names in os.walk(self.folder):
            self.assertEqual(os.stat(d).st_mode & 0o777, 0o700)
            for n in names: self.assertEqual(os.stat(os.path.join(d, n)).st_mode & 0o777, 0o600, n)
        with open(os.path.join(self.folder, self.ME, "current.json")) as f: self.assertEqual(json.load(f)["app"], "shadow-studio")
        self.stop_server(); self.start(); self.assertEqual(self.fix(), text)

    def test_only_this_page(self):
        self.ok(self.page()); mine = {"Origin": f"http://localhost:{self.port}", "Sec_Fetch_Site": "same-origin"}
        for h in ({"Host": "evil.com"}, {"Host": f"evil.com:{self.port}"}, {"Origin": "http://evil.com"}, {"Origin": "null"}, {"Origin": "http://localhost:1"}, {"Sec_Fetch_Site": "cross-site"}, {"Sec_Fetch_Site": "same-site"}):
            for path in ("/api/backup", f"/api/backup?id={self.ME}"):
                r = self.open("GET", path, **h); self.assertEqual((r.status, r.read()), (403, b'{"error": "forbidden"}'), h)
            for m in ("PUT", "POST"): self.assertEqual(self.send(self.page("evil"), m, **h)[0], 403, h)
        for t in ("text/plain", "application/x-www-form-urlencoded"): self.assertEqual(self.send(self.page("evil"), "POST", Content_Type=t)[0], 403)
        self.assertEqual(self.fix(), "x")
        r = self.open("GET", "/api/backup", **mine); self.assertEqual(r.status, 200); self.assertIsNone(r.getheader("Access-Control-Allow-Origin"))
        self.assertEqual(self.send(self.page("y"), "POST", **mine)[0], 200)
        self.assertEqual(self.open("OPTIONS", "/api/backup", Origin="http://evil.com").status, 501)

    def test_bad_requests_change_nothing(self):
        self.ok(self.page()); good = self.page("new")
        for b in (b"{", b"[]", b"5", b"", b"\xff", b"[" * 50_000, {}, {**good, "data": {}}, {**good, "data": []}, {**good, "data": {"studio:a": 5}}, {**good, "data": {"token": "x"}}, {**good, "data": {"studio:../x": "1"}},
                  {**good, "rev": "../../x"}, {**good, "rev": None}, {**good, "at": "1"}, {**good, "at": True}, {**good, "base": "x", "keys": {"studio:a": [0, 0]}}):
            self.assertEqual(self.send(b)[0], 400, b if len(b) < 99 else "deep")
        self.assertEqual((self.fix(), self.files()), ("x", ["current.json"]))
        self.assertEqual(self.open("PUT", "/api/talk", {}).status, 404)

    def test_size(self):
        c = socket.create_connection(("127.0.0.1", self.port), 5); self.addCleanup(c.close)
        c.sendall(f"PUT /api/backup HTTP/1.1\r\nHost: localhost:{self.port}\r\nContent-Type: application/json\r\nContent-Length: {serve.MAX_BACKUP + 1}\r\n\r\n".encode())
        self.assertIn(b" 413 ", c.recv(200))
        self.ok(json.dumps(self.page("ế" * 4_000_000), ensure_ascii=False).encode()); self.assertEqual(len(self.fix()), 4_000_000)

    def test_path_tricks(self):
        self.ok(self.page()); secret = os.path.join(self.dir, "secret.json"); shutil.copy(os.path.join(self.folder, self.ME, "current.json"), secret)
        for id in ("..", "../saved", "../../etc", "/etc/passwd", "a1b2c3d4e5/", "a1b2c3d4e5/../x", "a1b2c3d4e5\n", "A1B2C3D4E5", "a" * 33, "short", "", "a1b2c3d4\0", "é" * 8, "١" * 8, 5, None, ["a1b2c3d4e5"], ".lock"):
            self.assertEqual(self.send(self.page("evil", id))[0], 400, id)
            if isinstance(id, str) and id: self.assertEqual(self.open("GET", "/api/backup?id=" + urllib.parse.quote(id)).status, 400, id)
        for copy in ("../../secret", "..%2f..%2fsecret", "/etc/passwd", "current.json", "x", "0000000000000-day%2f..", "0000000000000-day%0a"):
            self.assertEqual(self.open("GET", f"/api/backup?id={self.ME}&copy={copy}").status, 400, copy)
        self.assertEqual(self.open("GET", f"/api/backup?id={self.OTHER}").status, 404)
        self.assertEqual(self.open("GET", f"/api/backup?id={self.ME}&copy=0000000000000-day").status, 404)
        self.assertEqual(sorted(os.listdir(self.folder)), [".lock", self.ME])

    def test_not_inside_the_app(self):
        for folder in (ROOT, os.path.join(ROOT, "saved")):
            with self.assertRaises(serve.Refused): serve.Backups(folder)
        self.assertTrue(os.path.commonpath([os.path.expanduser(serve.backup_folder(8940)), ROOT]) != ROOT)
        self.assertNotEqual(serve.backup_folder(8940), serve.backup_folder(8951), "a test server has its own")

    def test_a_loss_keeps_the_rich_version(self):
        rich = "r" * 1000
        self.ok(self.page(rich)); self.ok(self.page(rich + "s")); self.assertEqual(self.files(), ["current.json"], "ordinary changes make no copies")
        self.ok(self.page("[]"))
        copies = self.browsers()[0]["copies"]
        self.assertEqual((self.fix(), len(copies), copies[0]["sum"]), ("[]", 1, {"fix": 1001})); self.assertEqual(self.fix(copy=copies[0]["name"]), rich + "s")
        for i in range(30): self.ok(self.page("b" * 400)); self.ok(self.page("[]"))
        copies = self.browsers()[0]["copies"]
        self.assertLessEqual(len(copies), serve.KEEPS + 1); self.assertEqual(max(c["sum"]["fix"] for c in copies), 1001, "the fullest one is never deleted")

    def test_talk_data_is_guarded_next_to_big_videos(self):
        video = {"studio2:v": "v" * 50_000}
        self.ok(self.page(data={"studio:talkfix": "f" * 1000, **video})); self.ok(self.page(data=video)); self.assertEqual(len(self.browsers()[0]["copies"]), 1)

    def test_one_copy_per_day(self):
        for i in range(20):
            self.ok(self.page(f"day{i}")); self.ok(self.page(f"day{i} evening")); self.age(20 - i)
        self.ok(self.page("today")); copies = self.browsers()[0]["copies"]
        self.assertTrue(all(c["name"].endswith("-day") for c in copies)); self.assertEqual(self.fix(copy=copies[0]["name"]), "day19 evening")
        self.assertIn(len(copies), (serve.DAYS, serve.DAYS + 1))

    def test_keep_and_same_data(self):
        a = self.ok(self.page("same")); b = self.ok(self.page("same")); self.assertEqual(a, b, "nothing written")
        self.ok(self.page("same", keep=True)); self.ok(self.page("restored"))
        self.assertEqual([self.fix(copy=c["name"]) for c in self.browsers()[0]["copies"]], ["same"])

    def test_two_writes_at_once(self):
        pages = [self.page(c * 200_000, at=int(time.time() * 1000)) for c in "abcdefgh"]; got = []
        ts = [threading.Thread(target=lambda p=p: got.append(self.send(p)[0])) for p in pages + [self.page("other", self.OTHER)]]
        [t.start() for t in ts]; [t.join() for t in ts]
        self.assertEqual(got, [200] * 9); now = self.fix()
        self.assertEqual((len(now), len(set(now)), self.fix(self.OTHER)), (200_000, 1, "other")); self.assertEqual(self.files(), ["current.json"])

    def test_an_overtaken_write_is_refused(self):
        t = int(time.time() * 1000); self.ok(self.page("new", at=t))
        self.assertEqual(self.send(self.page("old", at=t - 500)), (200, {"ok": False, "stale": True})); self.assertEqual(self.fix(), "new")
        self.ok(self.page("clock was set back", at=t - 3_600_000))

    def test_crash_before_the_rename(self):
        self.ok(self.page("r" * 1000)); self.stop_server()
        self.start("def die(*a): import os; os._exit(9)\nserve.os = type('Os', (), {**{k: staticmethod(v) if callable(v) else v for k, v in vars(serve.os).items()}, 'replace': staticmethod(die)})")
        with self.assertRaises((OSError, http.client.HTTPException)): self.send(self.page("[]"))
        self.server.communicate(timeout=5); self.server = None
        self.assertTrue(any(n.startswith(".new-") for n in self.files()), "it stopped between writing and renaming")
        self.start(); self.assertEqual(self.fix(), "r" * 1000); self.assertEqual(len(self.browsers()), 1)
        self.ok(self.page("[]")); self.assertFalse(any(n.startswith(".new-") for n in self.files()))
        self.assertEqual([self.fix(copy=c["name"]) for c in self.browsers()[0]["copies"]], ["r" * 1000])

    def test_full_disk(self):
        self.ok(self.page("good")); self.stop_server()
        self.start("def full(fd): raise OSError(28, 'No space left on device')\nserve.os.fsync = full")
        self.assertEqual(self.send(self.page("new")), (507, {"error": "No space left on device"}))
        self.assertEqual((self.fix(), self.files()), ("good", ["current.json"]))

    def test_damaged_file(self):
        self.ok(self.page("good", keep=True)); now = os.path.join(self.folder, self.ME, "current.json")
        for bad in ("", "{", '{"at": 1,\n', "[]"):
            os.unlink(now)   # the older copy is the same file until the next write
            with open(now, "w") as f: f.write(bad)
            b = self.browsers()[0]; self.assertEqual(self.fix(copy=b["name"]), "good"); self.assertEqual(self.open("GET", f"/api/backup?id={self.ME}").status, 404)
        self.ok(self.page("next")); self.assertEqual(self.fix(), "next"); self.assertTrue(any(n.endswith("-damaged") for n in self.files()))

    def part(self, base, keys, size, **more):
        p = self.page(base=base, keys=keys, size=size, **more); del p["data"]; return p

    def test_changes_only(self):
        p = self.page("a😀c"); self.ok(p); size = lambda s: len(s.encode("utf-16-le")) // 2 + 2
        q = self.part(p["rev"], {"studio:talkfix": [2, 1, "\ude01x"]}, size("a😁xc"))   # cuts the emoji in half, as JavaScript does
        self.ok(q); self.assertEqual(self.fix(), "a😁xc")
        for bad in (self.part("rev-unknown", {"studio:talkfix": [0, 0, "x"]}, 3), self.part(q["rev"], {"studio:talkfix": [9, 9, "x"]}, 3), self.part(q["rev"], {"studio:talkfix": [0, 0, "x"]}, 99), self.part(q["rev"], {"studio:talkfix": [-1, 0, "x"]}, 3)):
            self.assertEqual(self.send(bad)[0], 409)
        self.assertEqual(self.fix(), "a😁xc")
        self.ok(self.part(q["rev"], {"studio:talkfix": None, "studio:talkday": [0, 0, "{}"]}, 4))
        self.assertEqual(json.load(self.open("GET", f"/api/backup?id={self.ME}"))["data"], {"studio2:abc_-DEF": "{}", "studio:talkday": "{}"})

    def test_changes_arriving_in_the_wrong_order(self):
        a, got = self.page("a"), []; self.ok(a)
        b = self.part(a["rev"], {"studio:talkfix": [1, 0, "b"]}, 4); c = self.part(b["rev"], {"studio:talkfix": [2, 0, "c"]}, 5)
        t = threading.Thread(target=lambda: got.append(self.send(c)[0])); t.start(); time.sleep(0.3); self.ok(b); t.join()
        self.assertEqual((got, self.fix()), ([200], "abc"))


class Units(unittest.TestCase):
    def test_good_json(self):
        s = {"type": "object", "required": ["a"]}
        self.assertEqual(serve.good_json('```json\n{"a": 1}\n```', s), '{"a": 1}')
        for bad in ("", "{}", "[1]", '{"a": 1', "none"):
            self.assertIsNone(serve.good_json(bad, s), bad)
        # the model corrects itself: the last complete answer counts
        self.assertEqual(serve.good_json('{"a": 1}\nWait, let me re-read {this}.\n```json\n{"a": {"b": 2}}\n``` {"c": 3}', s), '{"a": {"b": 2}}')

    def test_why_failed(self):
        for text, why in (("Please run /login", "login"), ("Claude AI usage limit reached|1", "limit"), ("5-hour limit reached ∙ resets 3pm", "limit"), ("You've hit your weekly limit", "limit"), ("API Error: 500", "API Error: 500"), ("", "failed")):
            self.assertEqual(serve.why_failed({"result": text}, None), why)


if __name__ == "__main__":
    unittest.main()
