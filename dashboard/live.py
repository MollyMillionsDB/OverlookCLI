"""Temporary review server. No user-controlled paths, commands or collector requests."""
from concurrent.futures import ThreadPoolExecutor
import subprocess
import json
import os
from pathlib import Path
import queue
import re
import sqlite3
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlsplit

from overlook.collectors.checks import pressure
from overlook.core import Failure
from overlook.routes import inventory
from .build import build
from .ridge import Conflict, Library, RidgeStore
from .lists import Lists
from .feeds import Subscriptions
from .capacity import Sampler
from .git_source import sync
from .knowledge import project_tasks
from .providers import rpc, headlines
from .review import bounded, services
from .sample import project, counters, record, FIELDS


GROUPS = {
    "host": (60, ["host"]),
    "monitor": (150, ["monitors"]),
    "inventory": (660, ["docker", "checks", "relationships", "connections"]),
    "storage": (660, ["storage"]),
    "mounts": (660, ["mounts"]),
    "usage": (100, ["usage"]),
    "network": (660, ["interfaces", "listeners", "devices"]),
    "audit": (1900, ["audit"]),
}


def launcher(config, routes, docker):
    manual = services(config.get("services", []))
    suffix = config.get("dns_suffix", "").lower()
    # Manual root links supersede the same origin only. Preserve alternate ports.
    def origin(url):
        target = urlsplit(url)
        return (target.scheme, target.hostname, target.port or (443 if target.scheme == "https" else 80))

    # Keep path case and non-default ports. Never guess between conflicting labels.
    unique = {}
    for row in manual:
        key = (origin(row[2]), urlsplit(row[2]).path or "/")
        first = unique.setdefault(key, row)
        if first is not row:
            if len(first) == 5:
                first.extend([[], "configured"])
            if row[0] != first[0] and row[0] not in first[5]:
                first[5].append(row[0])
            if first[3] != row[3]:
                first[3], first[6] = "", "conflict"
    manual = list(unique.values())
    seen = {host for host, path in unique if path == "/"}
    overrides = config.get("route_overrides", {})
    if not isinstance(overrides, dict):
        raise ValueError("Invalid route overrides")
    names = {row["name"] for row in docker}
    by_url = {}
    for route in routes:
        host, url = route["host"], route["url"]
        target = urlsplit(url)
        if (suffix and host.endswith("."+suffix) and origin(url) not in seen
                and target.hostname == host and target.scheme == "https"
                and not (target.username is not None or target.query or target.fragment or target.path)
                and host not in config.get("exclude_hosts", [])):
            by_url.setdefault(url, set()).add(None if route.get('named_group') else route['upstream'])
    for url, backends in sorted(by_url.items()):
        backend = next(iter(backends)) if len(backends) == 1 else None
        name = backend if backend in names else ""
        rule = overrides.get(url, {})
        if not isinstance(rule, dict):
            raise ValueError("Invalid route override")
        title = rule.get("name", urlsplit(url).netloc)
        aliases = rule.get("aliases", [])
        name = rule.get("container", name)
        if (not isinstance(aliases, list) or len(aliases) > 16 or not title
                or not all(isinstance(x, str) and len(x) <= 128 and (not x or x.isprintable())
                           for x in [title, name, *aliases])):
            raise ValueError("Invalid route labels")
        manual.append([title, "Proxy routes · unverified", url, name, 2, aliases,
                       "configured" if "container" in rule else
                       "conflict" if len(backends) > 1 else "group" if None in backends else "upstream"])
    return manual


def jobs(data, now):
    units = {c["name"]: c for c in data["checks"] if c.get("kind") == "unit"}
    watched = data["expected"]
    rows = []
    for name in sorted(set(watched) | {k for k in units if k.endswith(".timer")},
                       key=lambda k: (k not in watched, k)):
        timer = units.get(name, {})
        linked = [c["resource"] for c in data["connections"]
                  if c.get("unit") == name and c["kind"] == "Triggers"]
        results = {k: units.get(k, {}).get("last_result", "unknown") for k in linked}
        issue = None
        age = None
        stamp = timer.get("last_trigger", "")
        try:
            age = int(now-time.mktime(time.strptime(stamp, "%a %Y-%m-%d %H:%M:%S %Z")))
        except (ValueError, OverflowError):
            pass
        if data["coverage"]["checks"]["status"] == "stale":
            issue = "evidence stale"
        elif not timer:
            issue = "not observed"
        elif timer["assessment"] == "failed":
            issue = "scheduler failed"
        elif name in watched:
            if timer["assessment"] not in ("waiting", "active"):
                issue = "scheduler "+timer["assessment"]
            elif age is None or age < 0:
                issue = "trigger age unknown"
            elif age > watched[name]+max(0, now-data["inventory_at"]):
                issue = "overdue at observation"
            elif not results or "unknown" in results.values():
                issue = "job result unknown"
        failures = [k for k, v in results.items() if v not in ("success", "unknown")]
        rows.append(dict(name=name, failed_jobs=failures, watched=name in watched, issue=issue, results=results,
                         schedule=timer.get("assessment"), last=stamp, next=timer.get("next_trigger")))
    return rows


def client_origin(config):
    value = config.get("transfer_client", "")
    if value and not re.fullmatch(r"https://[A-Za-z0-9.-]+(?::[0-9]{1,5})?/transmission/web/", value):
        raise ValueError()
    return value.split("/transmission/")[0]


# Fixed providers only. No worker gets a server socket, cache, database or
# another provider's credentials. SIGALRM runs in the child's main thread.
READS = {
    "kb": (300, 75, ("repository", "areas", "sections", "assembly")),
    "proxy": (300, 8, ("nginx",)),
    "rpc": (30, 10, ("rpc", "auth")),
    "news": (900, 10, ("news",)),
    "tracker": (900, 10, ("tracker",)),
    "tracker_day": (900, 10, ("tracker_day",)),
}


def read_one(key, config):
    def read():
        if key == "kb":
            return sync(Path.cwd()/"mirror", config)
        if key == "proxy":
            return inventory(config["nginx"])
        if key == "rpc":
            return rpc(config["rpc"], config.get("auth"))
        if key == "news":
            return headlines("https://news.ycombinator.com/rss")
        return headlines(config[key], True)

    errors = {}
    result = bounded(read, READS[key][1], errors, key)
    return result, errors.get(key), int(time.time())


def isolated_read(key, config):
    proc = subprocess.run([sys.executable, "-sB", "-m", "dashboard.live", "--source"],
                          input=json.dumps([key, config]).encode(), stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, timeout=READS[key][1]+3, check=True)
    return json.loads(proc.stdout)


def standalone_config(config):
    keys = {"assembly", "services", "dns_suffix", "route_overrides", "exclude_hosts",
            "timers", "transfer_client"}
    for key, (_, _, fields) in READS.items():
        if key != "kb":
            keys.update(fields)
    return {key: config[key] for key in keys if key in config}


class State:
    def __init__(self, config, db):
        if config.get("assembly"):
            config = standalone_config(config)
            self.library = None
        else:
            self.library = Library(config, Path.cwd()/"mirror")
        self.config, self.db = config, db
        self.data = {k: [] for k in FIELDS}
        self.data["storage"] = []
        self.data.update(coverage={k: dict(status="missing", reasons=[]) for k in self.data},
                         scope=dict(mounts={}, inventory={}), sources={}, source_errors={},
                         last_read={}, history=[], environment="live", live=True,
                         expected=config.get("timers", {}))
        self.due = {}
        self.running = {}
        self.inventory_attempted = False

    def ingest(self, name, report):
        data = self.data
        if name == "shares":
            data["shares"] = report
            return
        _, keys = GROUPS[name]
        if name == "inventory":
            self.inventory_attempted = True
        if report is None:
            if name == "inventory":
                data.pop("inventory_at", None)
                data["scope"]["inventory"] = {}
            for k in keys:
                data["coverage"][k] = dict(status="unavailable", reasons=["capture failed"])
                data[k] = []
            return
        obs = project(report)
        if name == "storage":
            obs["storage"] = obs["mounts"]
            obs["coverage"]["storage"] = obs["coverage"]["mounts"]
        for k in keys:
            data[k] = obs[k]
            data["coverage"][k] = dict(obs["coverage"][k], at=obs["at"])
        if name in ("inventory", "mounts"):
            data["scope"][name] = report.get("scope", {})
        if name == "inventory":
            data["inventory_at"] = obs["at"]
        if name == "host":
            if (abs(time.time()-obs["at"]) > 8
                    or data.get("history") and obs["at"] <= data["history"][-1]["at"]):
                data["host"] = []
                data["coverage"]["host"] = dict(status="unavailable", reasons=["delayed or non-increasing timestamp"])
                return
            for resource in ("cpu", "io", "memory"):
                try:
                    obs["checks"].extend(pressure(resource))
                except (ValueError, OSError, Failure, RuntimeError):
                    pass
            data["history"] = record(self.db, "live", obs, counters())["history"]
            data.update(at=obs["at"], version=report["cli_version"])

    def refresh(self, pool=None):
        c, data = self.config, self.data
        src, err = data["sources"], data["source_errors"]
        changed = False
        for key, (interval, _, fields) in READS.items():
            if not c.get(fields[0]):
                continue
            if key not in self.running:
                if time.monotonic() < self.due.get(key, 0):
                    continue
                args = {k: c[k] for k in fields if k in c}
                if pool is not None:
                    self.running[key] = pool.submit(isolated_read, key, args)
                    continue
                result, reason, stamp = read_one(key, args)
            else:
                if not self.running[key].done():
                    continue
                try:
                    result, reason, stamp = self.running.pop(key).result()
                except Exception:
                    result, reason, stamp = None, "read failed", None
            changed = True
            if key == "kb":
                self.library.publish(result)  # removes the server-only catalog before export
                if c.get("assembly"):
                    data.update(notes=c.get("read_notes") is True, taskName=c.get("task_document"),
                                writable=c.get("task_writer") is True and bool(c.get("task_path"))
                                and (Path.home()/".config/overlook/task-token").is_file())
                if c.get("task_document"):
                    doc = (result or {}).get("docs", {}).get(c["task_document"])
                    src["tasks"] = project_tasks(doc)
            src[key] = result
            err.pop(key, None)
            if result is not None:
                data["last_read"][key] = stamp
            elif key == "kb" and reason == "invalid source configuration":
                err[key] = "Git unavailable · check repository, read key and SSH connectivity"
            else:
                err[key] = reason if key == "kb" and reason else "read failed"
            self.due[key] = time.monotonic() + interval
        if c.get("assembly") and client_origin(c):
            data["client"] = c["transfer_client"]
        return changed

    def export(self, now):
        data = self.data
        if not data.get("history") and not self.inventory_attempted:
            return None
        for ttl, keys in GROUPS.values():
            for key in keys:
                status = data["coverage"][key]
                status["ttl"] = ttl
                if status.get("at") and now-status["at"] > ttl:
                    status["status"] = "stale"
        routes = (data["sources"].get("proxy") or {}).get("routes", [])
        priority = self.config.get("project_priority", [])
        if self.library and isinstance(priority, list):
            data["sources"]["priority"] = list(dict.fromkeys(
                s for s in priority[:50] if isinstance(s, str) and re.fullmatch(r"\d{2}\.\d{2}", s)))[:30]
        data["sources"]["services"] = launcher(self.config, routes, data["docker"])
        data["jobs"] = jobs(data, now)
        data["generated"] = now
        return json.dumps(data, allow_nan=False).encode()


def handler(token, page, cache, store=None, lists=None, subscriptions=None):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            host = self.headers.get("Host")
            if (host not in ("127.0.0.1:8765", "localhost:8765")
                    or self.headers.get("Origin") != "http://"+host
                    or self.headers.get("Content-Type") != "application/json"
                    or self.headers.get("X-Ridge") != "1" or "Transfer-Encoding" in self.headers):
                return self.send_error(403)
            try:
                size = int(self.headers["Content-Length"])
                if not 0 < size <= 24576:
                    return self.send_error(413)
                req = json.loads(self.rfile.read(size))
                prefix = "/"+token+"/"
                if store and self.path == prefix+"preferences":
                    result = store.save(req) if req else store.read()
                elif subscriptions and self.path == prefix+"subscriptions":
                    result = subscriptions.handle(req)
                elif lists and self.path == prefix+"lists":
                    result = lists.change(req) if req != {} else lists.read()
                else:
                    return self.send_error(404)
            except Conflict:
                return self.send_error(409)
            except PermissionError:
                return self.send_error(403)
            except Exception:
                return self.send_error(400)
            self.reply(json.dumps(result).encode(), "application/json")

        def do_GET(self):
            if self.headers.get("Host") not in ("127.0.0.1:8765", "localhost:8765"):
                return self.send_error(403)
            if self.path == "/"+token+"/":
                body, mime = page, "text/html"
            elif self.path == "/"+token+"/state":
                body, mime = cache[0], "application/json"
            else:
                return self.send_error(404)
            if not body:
                return self.send_error(503)
            self.reply(body, mime)

        def reply(self, body, mime):
            self.send_response(200)
            self.send_header("Content-Type", mime+"; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Frame-Options", "DENY")
            self.end_headers()
            self.wfile.write(body)
    return Handler


class Server(HTTPServer):
    def get_request(self):
        conn, address = super().get_request()
        conn.settimeout(4)
        return conn, address

    def handle_error(self, *_):
        pass


def pump(events):
    try:
        for raw in sys.stdin.buffer:
            if len(raw) > 2097152:
                break
            events.put(json.loads(raw))
    finally:
        events.put(None)


def main():
    if os.geteuid() == 0 or Path.cwd().stat().st_mode & 0o077:
        raise ValueError()
    token = sys.argv[1]
    if not re.fullmatch("[a-f0-9]{32}", token):
        raise ValueError()
    config = json.loads(sys.argv[2])
    config.pop("task_writer", None)
    config.pop("task_path", None)
    extra = Path.home()/".config/overlook/review.json"
    if extra.exists():
        info = extra.stat()
        if (extra.is_symlink() or not extra.is_file() or info.st_uid != os.getuid()
                or info.st_mode & 0o077 or info.st_size > 65536):
            raise ValueError()
        settings = json.loads(extra.read_text())
        if config.get("assembly"):
            settings.pop("assembly", None)
        config.update(settings)
    if config.get("assembly"):
        config = standalone_config(config)
    cache, events = [None], queue.Queue(maxsize=32)
    html = build(assembly=config.get("assembly") is True).replace("connect-src 'none'", "connect-src 'self'").encode()
    if config.get("assembly") and client_origin(config):
        html = html.replace(b"base-uri 'none'", b"frame-src "+client_origin(config).encode()+b"; base-uri 'none'", 1)
    state = State(config, sqlite3.connect("history.sqlite"))
    root = Path.home()/".local/state/overlook"
    store = RidgeStore(root) if config.get("assembly") else None
    lists = Lists(root) if store else None
    subscriptions = Subscriptions(root) if store else None
    if subscriptions:
        threading.Thread(target=Sampler(root).run, args=(events,), daemon=True).start()

        def poll():
            while True:
                try:
                    subscriptions.tick()
                except Exception:
                    pass  # A damaged private store must not stop unrelated observations.
                time.sleep(15)
        threading.Thread(target=poll, daemon=True).start()
    with ThreadPoolExecutor(max_workers=len(READS)) as pool, Server(
            ("127.0.0.1", 8765), handler(token, html, cache, store, lists, subscriptions)) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        threading.Thread(target=pump, args=(events,), daemon=True).start()
        ready = False
        while True:
            try:
                item = events.get(timeout=0.25 if state.running else 1)
            except queue.Empty:
                item = ()
            if item is None:
                return
            if item:
                state.ingest(*item)
            changed = False
            if state.inventory_attempted:
                changed = state.refresh(pool)
            if item or changed:
                cache[0] = state.export(int(time.time()))
                if cache[0] and state.inventory_attempted and not state.running and not ready:
                    print("Review ready. Source status:", {k: v is not None for k, v in
                          state.data["sources"].items()}, flush=True)
                    ready = True


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["--source"]:
            if os.geteuid() == 0:
                raise ValueError()
            key, config = json.load(sys.stdin.buffer)
            print(json.dumps(read_one(key, config), allow_nan=False))
        else:
            main()
    except KeyboardInterrupt:
        pass
    except Exception:
        sys.exit("Lab stopped. Check input, assets, access and loopback port.")
