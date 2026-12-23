#!/usr/bin/env python3
"""Serve Shadow Studio on http://localhost:8940 (YouTube embeds and the microphone need localhost or https).

Also answers /api/talk for the Hội thoại tab. It asks Claude through the `claude` command (Claude Code, with the login
already on this Mac; no tools, no settings, nothing saved). When that can't answer (not installed, login expired), it
uses a local Ollama model instead. SHADOW_TALK_ENGINE=ollama never uses Claude; SHADOW_TALK_MODEL=name:tag picks the
Ollama model."""
import http.server, json, os, re, shutil, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
os.chdir(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8940
OLLAMA = "http://127.0.0.1:11434"
PREFER = ("gemma3", "qwen3", "llama3")
start_lock = threading.Lock()
claude_state = {"ok": False, "at": 0.0, "why": "not-checked"}


class ClaudeError(Exception):
    """str() is 'missing', 'login' or a short message."""


def ask_claude(messages, schema=None, careful=False):
    exe = shutil.which("claude") or next((p for p in (os.path.expanduser("~/.local/bin/claude"), "/opt/homebrew/bin/claude", "/usr/local/bin/claude") if os.path.exists(p)), None)
    if not exe:
        raise ClaudeError("missing")
    system = "\n\n".join(m["content"] for m in messages if m["role"] == "system")
    talk = [m for m in messages if m["role"] != "system"]
    if len(talk) == 1:
        prompt = talk[0]["content"]
    else:
        prompt = "The conversation so far (OTHER = the other person, YOU = you):\n" + "\n".join(("YOU: " if m["role"] == "assistant" else "OTHER: ") + m["content"] for m in talk) + "\n\nWrite only your next reply."
    if schema:
        system += "\n\nAnswer with one JSON object only, no other text, matching this JSON schema: " + json.dumps(schema)
    cmd = [exe, "-p", "--output-format", "json", "--tools", "", "--no-session-persistence", "--setting-sources", "", "--strict-mcp-config",
           "--disable-slash-commands", "--system-prompt", system or "Answer briefly."] + (["--model", "sonnet", "--effort", "low"] if careful else ["--model", "haiku"])
    env = {k: v for k, v in os.environ.items() if k != "CLAUDECODE" and not k.startswith("CLAUDE_CODE_")}
    try:
        run = subprocess.run(cmd, input=prompt, capture_output=True, text=True, timeout=60, env=env, cwd=tempfile.gettempdir())
        out = json.loads(run.stdout)
    except subprocess.TimeoutExpired:
        raise ClaudeError("timeout")
    except (OSError, ValueError):
        raise ClaudeError("failed")
    text = str(out.get("result", ""))
    if out.get("is_error"):
        raise ClaudeError("login" if out.get("api_error_status") == 401 or "/login" in text else text[:200])
    if schema:
        found = re.search(r"\{.*\}", text, re.S)
        if not found:
            raise ClaudeError("no JSON in the answer")
        return found.group(0)
    return text


def claude_ready():
    """Check with one tiny real call: the command can look signed in while its login has expired."""
    if os.environ.get("SHADOW_TALK_ENGINE") == "ollama":
        claude_state.update(ok=False, why="off")
    elif not claude_state["ok"] or time.time() - claude_state["at"] > 600:
        try:
            ask_claude([{"role": "user", "content": "Say OK."}])
            claude_state.update(ok=True, why=None)
        except ClaudeError as e:
            claude_state.update(ok=False, why=str(e))
        claude_state["at"] = time.time()
    return claude_state["ok"]


def models():
    """Installed Ollama models, or None when Ollama isn't answering."""
    try:
        with urllib.request.urlopen(OLLAMA + "/api/tags", timeout=3) as r:
            return [m["name"] for m in json.load(r)["models"]]
    except (OSError, ValueError, KeyError):
        return None


def talk_status():
    """(model, None) when ready, else (None, reason): 'no-ollama', 'not-started' or 'no-model'."""
    with start_lock:
        found = models()
        if found is None:
            exe = shutil.which("ollama") or next((p for p in ("/opt/homebrew/bin/ollama", "/usr/local/bin/ollama") if os.path.exists(p)), None)
            if not exe:
                return None, "no-ollama"
            subprocess.Popen([exe, "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
            for _ in range(40):
                time.sleep(0.25)
                found = models()
                if found is not None:
                    break
            else:
                return None, "not-started"
    want = os.environ.get("SHADOW_TALK_MODEL")
    if want:
        return (want, None) if want in found else (None, "no-model")
    for p in PREFER:
        for m in found:
            if m.startswith(p):
                return m, None
    return (found[0], None) if found else (None, "no-model")


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def reply(self, code, data):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def ours(self):
        """Only this app's own pages may use the model, not other sites open in the browser."""
        hosts = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}
        origin = self.headers.get("Origin")
        return self.headers.get("Host") in hosts and (origin is None or origin in {"http://" + h for h in hosts})

    def do_GET(self):
        if self.path != "/api/talk":
            return super().do_GET()
        if not self.ours():
            return self.reply(403, {"error": "forbidden"})
        if claude_ready():
            return self.reply(200, {"engine": "claude", "model": "Claude"})
        model, why = talk_status()
        self.reply(200, {"engine": "ollama", "model": model, "error": why, "claude": claude_state["why"]})

    def do_POST(self):
        if self.path != "/api/talk":
            return self.reply(404, {"error": "not found"})
        size = int(self.headers.get("Content-Length") or 0)
        if not self.ours() or self.headers.get_content_type() != "application/json" or not 0 < size < 200_000:
            return self.reply(403, {"error": "forbidden"})
        try:
            ask = json.loads(self.rfile.read(size))
            messages = [{"role": str(m["role"]), "content": str(m["content"])} for m in ask["messages"]]
        except (ValueError, KeyError, TypeError):
            return self.reply(400, {"error": "bad request"})
        if claude_state["ok"]:
            try:
                return self.reply(200, {"engine": "claude", "text": ask_claude(messages, ask.get("format"), bool(ask.get("careful")))})
            except ClaudeError as e:
                if str(e) in ("login", "missing"):
                    claude_state.update(ok=False, why=str(e))
        model, why = talk_status()
        if not model:
            return self.reply(503, {"error": why})
        body = {"model": model, "messages": messages, "stream": False, "keep_alive": "15m",
                "options": {"temperature": ask.get("temperature", 0.7), "num_predict": 300, "num_ctx": 8192}}
        if ask.get("format"):
            body["format"] = ask["format"]
        req = urllib.request.Request(OLLAMA + "/api/chat", json.dumps(body).encode(), {"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                self.reply(200, {"engine": "ollama", "text": json.load(r)["message"]["content"]})
        except urllib.error.HTTPError as e:
            self.reply(502, {"error": e.read(300).decode("utf-8", "replace")})
        except (OSError, ValueError, KeyError) as e:
            self.reply(502, {"error": str(e)})


http.server.ThreadingHTTPServer.allow_reuse_address = True
with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler) as s:
    print(f"Shadow Studio → http://localhost:{PORT}")
    s.serve_forever()
