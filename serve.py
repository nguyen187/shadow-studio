#!/usr/bin/env python3
"""Serve Shadow Studio on http://localhost:8940 (YouTube embeds and the microphone need localhost or https).

Also answers /api/talk for the Hội thoại tab. It asks Claude through the `claude` command (Claude Code, with the login
already on this Mac; no tools, no settings, nothing saved). When that can't answer (not installed, login expired, usage
limit), it uses a local Ollama model instead and tries Claude again later. SHADOW_TALK_ENGINE=ollama never uses Claude;
SHADOW_TALK_MODEL=name:tag picks the Ollama model; SHADOW_OLLAMA_URL is where Ollama answers.

GET  /api/talk  {engine, model, error?, claude?}; claude says why it isn't used: login, limit, missing, off, timeout, …
POST /api/talk  {messages, format?, temperature?, careful?, stream?} -> {engine, text} or {error}
     With "stream": true (and no format) the answer is one JSON object per line: {"delta"} …, then {"done", "engine",
     "text"} or {"error"}."""
import http.client, http.server, json, os, re, select, shutil, signal, socket, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.realpath(__file__))
OLLAMA = os.environ.get("SHADOW_OLLAMA_URL", "http://127.0.0.1:11434")
PREFER = ("gemma3", "qwen3", "llama3")
PUBLIC = (".html", ".js", ".css", ".json", ".txt", ".svg", ".png", ".jpg", ".webp", ".ico", ".woff2", ".mp3", ".m4a", ".wav")
PRIVATE = {"tests", "tools", "extension"}


class ModelError(Exception):
    """str() is a reason the page knows (login, limit, missing, no-model, …) or a short message."""
    def __init__(self, why, code=502, begun=False):
        super().__init__(why)
        self.code, self.begun = code, begun   # begun: part of the text had already come


class Gone(Exception):
    """The page closed the connection."""


class Watch:
    """Calls stop() when the page goes away, or no text (first) or no end (total) came in time. stop() must end the read."""
    def __init__(self, stop, gone, first, total):
        self.stop, self.gone, self.first, self.total = stop, gone, first, total
        self.begun, self.why, self.over = False, None, threading.Event()

    def __enter__(self):
        self.t0 = time.monotonic()
        threading.Thread(target=self.look, daemon=True).start()
        return self

    def look(self):
        while not self.over.wait(0.2):
            t = time.monotonic() - self.t0
            self.why = "gone" if self.gone() else "timeout" if t > (self.total if self.begun else self.first) else None
            if self.why:
                return self.stop()

    def __exit__(self, kind, e, tb):
        self.over.set()
        if self.why == "gone":
            raise Gone
        if self.why and kind is not Gone:
            raise ModelError("timeout", begun=self.begun)


# ---------- Claude, through the claude command ----------
SYSTEM = "Each message gives you <instructions>, then a text or a conversation. Follow the instructions exactly and write only the answer they ask for."
FIRST, TOTAL = 25, 60       # seconds to the first text, and to the end
RECHECK = {None: 600, "limit": 300, "login": 30, "missing": 30, "timeout": 30}   # seconds a check stays valid; others 60
SPARES, IDLE = 2, 300       # started processes kept ready (reply + goals; about 260 MB each), and for how many seconds
claude_state = {"ok": False, "at": None, "why": "not-checked"}
claude_lock = threading.Lock()
checking = None             # the running check, a thread
procs, spares = set(), []   # every running claude; the ones waiting for a question
spare_fails = 0             # in a row; after 2, only fresh processes are used
closing = False


def find_exe(name, *places):
    return shutil.which(name) or next((p for p in places if os.path.exists(p)), None)


def start_claude(careful=False, spare=False):
    """Always sonnet, without thinking first: haiku made grammar mistakes in replies and misjudged goals. Everything the page sends goes in through stdin, never on the command line. A spare gets its one question later."""
    exe = find_exe("claude", os.path.expanduser("~/.local/bin/claude"), "/opt/homebrew/bin/claude", "/usr/local/bin/claude")
    if not exe:
        raise ModelError("missing")
    cmd = [exe, "-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages", "--tools", "", "--no-session-persistence",
           "--setting-sources", "", "--strict-mcp-config", "--disable-slash-commands", "--system-prompt", SYSTEM,
           "--model", "sonnet", *(["--effort", "low"] if careful else []), *(["--input-format", "stream-json"] if spare else [])]
    env = {k: v for k, v in os.environ.items() if not k.startswith("CLAUDE") or k == "CLAUDE_CONFIG_DIR"}
    env.update(CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1", CLAUDE_CODE_DISABLE_AUTO_MEMORY="1", MAX_THINKING_TOKENS="0")
    try:
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env, cwd=tempfile.gettempdir())
    except OSError:
        raise ModelError("failed")
    p.spare = spare
    procs.add(p)
    if closing:
        p.kill()
    return p


def stop_claude(p):
    p.kill()
    p.wait()
    for f in (p.stdin, p.stdout):
        try:
            f.close()
        except OSError:
            pass
    procs.discard(p)


def fill_spares():
    """Starting claude takes most of a second, so do it before the question comes. Each spare answers one question only:
    nothing carries over from one conversation to another. It fits any situation, as the page's instructions come with the
    question and not on the command line."""
    with claude_lock:
        while claude_state["ok"] and spare_fails < 2 and not closing and len(spares) < SPARES:
            try:
                p = start_claude(spare=True)
            except ModelError:
                return
            spares.append(p)
            p.timer = threading.Timer(IDLE, drop_spares, [p])
            p.timer.daemon = True
            p.timer.start()


def take_spare():
    with claude_lock:
        while spares:
            p = spares.pop(0)
            p.timer.cancel()
            if p.poll() is None:
                return p
            stop_claude(p)


def drop_spares(*which):
    with claude_lock:
        for p in [p for p in spares if not which or p in which]:
            spares.remove(p)
            p.timer.cancel()
            stop_claude(p)


def why_failed(end, error):
    text, status = str(end.get("result") or ""), end.get("api_error_status")
    if status == 401 or error == "authentication_failed" or "/login" in text:
        return "login"
    if status == 429 or error in ("rate_limit", "billing_error") or re.search(r"\blimit reached|hit your .*limit|usage limit|credit balance", text, re.I):
        return "limit"
    return text[:200] or "failed"


def run_claude(p, prompt, gone, out):
    parts, error, end = [], None, None
    try:
        with Watch(p.kill, gone, FIRST, TOTAL) as w:
            try:
                ask = json.dumps({"type": "user", "message": {"role": "user", "content": prompt}}) + "\n" if p.spare else prompt
                p.stdin.write(ask.encode("utf-8", "replace"))
                p.stdin.flush()
                if not p.spare:
                    p.stdin.close()
                for line in p.stdout:
                    m = json.loads(line)
                    if m.get("type") == "stream_event":
                        piece = ((m.get("event") or {}).get("delta") or {}).get("text")
                        if piece:
                            w.begun = True
                            parts.append(piece)
                            if out:
                                out(piece)
                    elif m.get("type") == "assistant":
                        error = m.get("error") or error
                    elif m.get("type") == "result":
                        end = m
                        break
            except (OSError, ValueError, AttributeError):
                pass   # it died or wrote something else: end stays None
    finally:
        stop_claude(p)
    if end is None:
        raise ModelError("failed", begun=bool(parts))
    if end.get("is_error") or error:
        raise ModelError(why_failed(end, error), begun=bool(parts))
    text = "".join(parts) or str(end.get("result") or "")
    if not text.strip():
        raise ModelError("empty", begun=bool(parts))
    if out and not parts:
        out(text)
    return text


def ask_claude(messages, schema=None, careful=False, gone=lambda: False, out=None):
    global spare_fails
    system = "\n\n".join(m["content"] for m in messages if m["role"] == "system")
    talk = [m for m in messages if m["role"] != "system"]
    if len(talk) == 1:
        prompt = talk[0]["content"]
    else:
        prompt = "The conversation so far (OTHER = the other person, YOU = you):\n" + "\n".join(("YOU: " if m["role"] == "assistant" else "OTHER: ") + m["content"] for m in talk) + "\n\nWrite only your next reply."
    if schema:
        system += "\n\nAnswer with one JSON object only, no other text, matching this JSON schema: " + json.dumps(schema)
    prompt = f"<instructions>\n{system.strip() or 'Answer briefly.'}\n</instructions>\n\n{prompt}"
    p = None if careful else take_spare()
    if p:
        try:
            text = run_claude(p, prompt, gone, out)
            spare_fails = 0
            return text
        except ModelError as e:
            if e.begun and out or str(e) in ("limit", "timeout"):
                raise
            spare_fails += 1   # perhaps only the spare was bad (started before a new login, say): ask a fresh one
            drop_spares()
    return run_claude(start_claude(careful), prompt, gone, out)


def mark_claude(why):
    claude_state.update(ok=why is None, why=why, at=time.monotonic())


def check_claude():
    """One tiny real question: the command can look signed in while its login has expired."""
    try:
        run_claude(start_claude(), "<instructions>\nAnswer briefly.\n</instructions>\n\nSay OK.", lambda: False, None)
        mark_claude(None)
        fill_spares()
    except ModelError as e:
        mark_claude(str(e))
        drop_spares()


def claude_ready(first=0, again=0):
    """The last known answer. An old one is checked again in the background; wait at most `first` seconds for the very
    first check and `again` for a later one."""
    global checking
    if os.environ.get("SHADOW_TALK_ENGINE") == "ollama":
        claude_state.update(ok=False, why="off")
        return False
    with claude_lock:
        at = claude_state["at"]
        fresh = not (checking and checking.is_alive()) and (at is None or time.monotonic() - at > RECHECK.get(claude_state["why"], 60))
        if fresh:
            checking = threading.Thread(target=check_claude, daemon=True)
            checking.start()
        check = checking
    if not claude_state["ok"] and (fresh or at is None):
        check.join(first if at is None else again)
    return claude_state["ok"]


# ---------- Ollama ----------
start_lock = threading.Lock()
start_failed = None   # when starting it last failed


def models():
    """Installed Ollama models, or None when Ollama isn't answering."""
    try:
        with urllib.request.urlopen(OLLAMA + "/api/tags", timeout=3) as r:
            return [m["name"] for m in json.load(r)["models"]]
    except (OSError, ValueError, KeyError, TypeError, http.client.HTTPException):
        return None


def start_ollama():
    global start_failed
    exe = find_exe("ollama", "/opt/homebrew/bin/ollama", "/usr/local/bin/ollama")
    if not exe:
        return None, "no-ollama"
    if start_failed is None or time.monotonic() - start_failed > 30:
        try:
            p = subprocess.Popen([exe, "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        except OSError:
            p = None
        for _ in range(40 if p else 0):
            time.sleep(0.25)
            found = models()
            if found is not None:
                return found, None
            if p.poll() is not None:
                break
        start_failed = time.monotonic()
    return None, "not-started"


def talk_status():
    """(model, None) when ready, else (None, reason): 'no-ollama', 'not-started' or 'no-model'."""
    with start_lock:
        found, why = models(), None
        if found is None:
            found, why = start_ollama()
    if found is None:
        return None, why
    want = os.environ.get("SHADOW_TALK_MODEL")
    if want:
        return (want, None) if want in found else (None, "no-model")
    for p in PREFER:
        for m in found:
            if m.startswith(p):
                return m, None
    return (found[0], None) if found else (None, "no-model")


class Turn:
    """Ollama answers one question at a time, in the order they came. So keep the order here: the spoken reply (level 0),
    then goals and hints (1), then corrections (2). A more urgent one interrupts the running one, which starts over later."""
    cond, waiting, running = threading.Condition(), [], None

    def __init__(self, level, gone):
        self.level, self.gone, self.stop, self.bumped = level, gone, None, False

    def __enter__(self):
        with Turn.cond:
            Turn.waiting.append(self)
            Turn.waiting.sort(key=lambda t: t.level)   # stable: first come, first served within a level
            try:
                while Turn.running or Turn.waiting[0] is not self:
                    if Turn.running and Turn.running.level > self.level and not Turn.running.bumped:
                        Turn.running.bumped = True
                        if Turn.running.stop:
                            Turn.running.stop()
                    Turn.cond.wait(0.2)
                    if self.gone():
                        raise Gone
                Turn.running = self
            finally:
                Turn.waiting.remove(self)
                Turn.cond.notify_all()
        return self

    def can_stop(self, stop):
        with Turn.cond:
            self.stop = stop
            if self.bumped:
                stop()

    def __exit__(self, *_):
        with Turn.cond:
            Turn.running = None
            Turn.cond.notify_all()


def ask_ollama(model, messages, schema, temperature, level, gone, out):
    body = {"model": model, "messages": messages, "stream": True, "keep_alive": "15m",
            "options": {"temperature": temperature, "num_predict": 500 if schema else 300, "num_ctx": 8192}}
    if schema:
        body["format"] = schema
    while True:
        with Turn(level, gone) as turn:
            try:
                return run_ollama(body, turn, out)
            except ModelError:
                if not turn.bumped:
                    raise


def run_ollama(body, turn, out):
    conn = http.client.HTTPConnection(urllib.parse.urlsplit(OLLAMA).netloc, timeout=120)
    parts, done = [], False
    try:
        conn.connect()
        sock = conn.sock

        def stop():   # Ollama also stops working on the answer then
            try:
                sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
        turn.can_stop(stop)
        with Watch(stop, turn.gone, 120, 120) as w:
            conn.request("POST", "/api/chat", json.dumps(body), {"Content-Type": "application/json"})
            r = conn.getresponse()
            if r.status != 200:
                raise ModelError(r.read(300).decode("utf-8", "replace"))
            for line in r:
                m = json.loads(line)
                if m.get("error"):
                    raise ModelError(str(m["error"])[:300], begun=w.begun)
                piece = m["message"]["content"]
                if piece:
                    w.begun = True
                    parts.append(piece)
                    if out:
                        out(piece)
                if m.get("done"):
                    done = True
                    break
    except (OSError, ValueError, KeyError, TypeError, AttributeError, http.client.HTTPException) as e:
        raise ModelError(str(e) or "failed", begun=bool(parts))
    finally:
        conn.close()
    if not done:
        raise ModelError("Ollama stopped in the middle", begun=bool(parts))
    return "".join(parts)


# ---------- the answer ----------
def good_json(text, schema):
    """The JSON in the text, or None when there is none or a required key is missing."""
    for t in (text, *re.findall(r"\{.*\}", text, re.S)):
        try:
            j = json.loads(t)
        except ValueError:
            continue
        if not isinstance(schema, dict) or schema.get("type") != "object" or isinstance(j, dict) and all(k in j for k in schema.get("required") or ()):
            return t


def answer(ask, messages, gone=lambda: False, out=None):
    """(engine, text). out(piece) gets the text as it comes; once it got some, the engine doesn't change any more."""
    schema, careful, heat = ask.get("format"), bool(ask.get("careful")), ask.get("temperature")
    heat = heat if type(heat) in (int, float) else 0.7

    def valid(call):
        if not schema:
            return call(heat)
        for t in (heat, max(heat, 0.4)):   # the same temperature 0 would give the same bad answer again
            good = good_json(call(t), schema)
            if good:
                return good
        raise ModelError("bad-json")
    if claude_state["ok"]:
        try:
            text = valid(lambda t: ask_claude(messages, schema, careful, gone, out))
            if claude_state["ok"] and not careful:
                claude_state["at"] = time.monotonic()
            return "claude", text
        except ModelError as e:
            why = str(e)
            # a failed correction says nothing about the replies, which matter more
            if why in ("login", "missing") or not careful and why not in ("bad-json", "empty"):
                mark_claude(why)
                drop_spares()
            if e.begun and out:
                raise
    model, why = talk_status()
    if not model:
        raise ModelError(why, 503)
    level = 2 if careful else 1 if schema else 0
    return "ollama", valid(lambda t: ask_ollama(model, messages, schema, t, level, gone, out))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8"}
    timeout = 30   # for a browser that connects and then sends nothing
    streaming = False

    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        """Only the app's own page files: no .git, tests, scripts or folder lists."""
        path = os.path.realpath(self.translate_path(self.path))
        parts = os.path.relpath(path, ROOT).lower().split(os.sep)
        hidden = path != ROOT and any(p.startswith(".") for p in parts) or parts[0] in PRIVATE
        if hidden or not (os.path.isfile(os.path.join(path, "index.html")) if os.path.isdir(path) else path.lower().endswith(PUBLIC)):
            return self.send_error(404)
        return super().send_head()

    def reply(self, code, data):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def line(self, data):
        try:
            if not self.streaming:
                self.streaming = True
                self.send_response(200)
                self.send_header("Content-Type", "application/x-ndjson")
                self.send_header("X-Content-Type-Options", "nosniff")
                self.end_headers()
            self.wfile.write(json.dumps(data).encode() + b"\n")
        except OSError:
            raise Gone

    def gone(self):
        try:
            return bool(select.select([self.connection], [], [], 0)[0]) and not self.connection.recv(1, socket.MSG_PEEK)
        except (OSError, ValueError):
            return True

    def ours(self):
        """Only this app's own pages may use the model, not other sites open in the browser."""
        port = self.server.server_address[1]
        hosts = {f"localhost:{port}", f"127.0.0.1:{port}"}
        origin = self.headers.get("Origin")
        return self.headers.get("Host") in hosts and (origin is None or origin in {"http://" + h for h in hosts})

    def do_GET(self):
        if self.path != "/api/talk":
            return super().do_GET()
        if not self.ours():
            return self.reply(403, {"error": "forbidden"})
        if claude_ready(first=20, again=3):
            self.reply(200, {"engine": "claude", "model": "Claude"})
            return fill_spares()
        model, why = talk_status()
        self.reply(200, {"engine": "ollama", "model": model, "error": why, "claude": claude_state["why"]})

    def do_POST(self):
        if self.path != "/api/talk":
            return self.reply(404, {"error": "not found"})
        size = self.headers.get("Content-Length") or ""
        size = int(size) if re.fullmatch(r"[0-9]{1,9}", size) else 0
        if not self.ours() or self.headers.get_content_type() != "application/json" or not 0 < size < 200_000:
            return self.reply(403, {"error": "forbidden"})
        try:
            ask = json.loads(self.rfile.read(size))
            messages = [{"role": str(m["role"]), "content": str(m["content"])} for m in ask["messages"]]
            if not messages or any(m["role"] not in ("system", "user", "assistant") for m in messages):
                raise ValueError
        except (ValueError, KeyError, TypeError, RecursionError):
            return self.reply(400, {"error": "bad request"})
        stream = ask.get("stream") is True and not ask.get("format")
        try:
            engine, text = answer(ask, messages, self.gone, (lambda piece: self.line({"delta": piece})) if stream else None)
            if stream:
                self.line({"done": True, "engine": engine, "text": text})
            else:
                self.reply(200, {"engine": engine, "text": text})
        except ModelError as e:
            if self.streaming:
                self.line({"error": str(e)})
            else:
                self.reply(e.code, {"error": str(e)})
        finally:   # after the answer, not to slow it down: is Claude back? and get ready for the next turn
            claude_ready()
            fill_spares()

    def handle_one_request(self):
        try:
            super().handle_one_request()
        except (Gone, ConnectionError, TimeoutError):   # the page left: nobody to answer
            self.close_connection = True


def main():
    global closing
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8940
    for s in (signal.SIGTERM, signal.SIGHUP):
        if signal.getsignal(s) != signal.SIG_IGN:   # nohup
            signal.signal(s, lambda *_: sys.exit(0))
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler) as s:
        print(f"Shadow Studio → http://localhost:{s.server_address[1]}", flush=True)
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            closing = True
            for p in list(procs):
                p.kill()


if __name__ == "__main__":
    main()
