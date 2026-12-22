"""Temporary review server. No user-controlled paths, commands or collector requests."""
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
from .ridge import Conflict, Library, Store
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
            by_url.setdefault(url, set()).add(route["upstream"])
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
                       "conflict" if len(backends) > 1 else "upstream"])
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


class State:
    def __init__(self, config, db):
        self.library = Library(config, Path.cwd()/"mirror")
        self.config, self.db = config, db
        self.data = {k: [] for k in FIELDS}
        self.data["storage"] = []
        self.data.update(coverage={k: dict(status="missing", reasons=[]) for k in self.data},
                         scope=dict(mounts={}, inventory={}), sources={}, source_errors={},
                         last_read={}, history=[], environment="live", live=True,
                         expected=config.get("timers", {}))
        self.due = {}
        self.inventory_attempted = False

    def ingest(self, name, report):
        data = self.data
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
            if abs(time.time()-obs["at"]) > 8:
                return
            for resource in ("cpu", "io", "memory"):
                try:
                    obs["checks"].extend(pressure(resource))
                except (ValueError, OSError, Failure, RuntimeError):
                    pass
            data["history"] = record(self.db, "live", obs, counters())["history"]
            data.update(at=obs["at"], version=report["cli_version"])

    def refresh(self):
        c, data = self.config, self.data
        src, err = data["sources"], data["source_errors"]
        def source(key, interval, timeout, fn):
            if time.monotonic() < self.due.get(key, 0):
                return
            err.pop(key, None)
            src[key] = bounded(fn, timeout, err, key)
            if src[key] is not None:
                data["last_read"][key] = int(time.time())
            elif key == "kb" and err.get(key) == "invalid source configuration":
                err[key] = "Git unavailable · check repository, read key and SSH connectivity"
            elif key != "kb":
                err[key] = "read failed"
            self.due[key] = time.monotonic() + interval

        if c.get("repository"):
            source("kb", 300, 75, lambda: sync(Path.cwd()/"mirror", c))
            self.library.publish(src.get("kb"))
            if c.get("assembly"):
                data.update(notes=c.get("read_notes") is True, taskName=c.get("task_document"),
                            writable=c.get("task_writer") is True and bool(c.get("task_path"))
                            and (Path.home()/".config/overlook/task-token").is_file())
            if c.get("task_document"):
                doc = (src.get("kb") or {}).get("docs", {}).get(c["task_document"])
                src["tasks"] = project_tasks(doc)
        if c.get("nginx"):
            source("proxy", 300, 8, lambda: inventory(c["nginx"]))
        if c.get("rpc"):
            source("rpc", 30, 10, lambda: rpc(c["rpc"], c.get("auth")))
        if c.get("news"):
            source("news", 900, 10, lambda: headlines("https://news.ycombinator.com/rss"))
        for key in ("tracker", "tracker_day"):
            if c.get(key):
                source(key, 900, 10, lambda key=key: headlines(c[key], True))
        if c.get("assembly") and client_origin(c):
            data["client"] = c["transfer_client"]

    def export(self, now):
        data = self.data
        if not data.get("history"):
            return None
        for ttl, keys in GROUPS.values():
            for key in keys:
                status = data["coverage"][key]
                status["ttl"] = ttl
                if status.get("at") and now-status["at"] > ttl:
                    status["status"] = "stale"
        routes = (data["sources"].get("proxy") or {}).get("routes", [])
        priority = self.config.get("project_priority", [])
        if isinstance(priority, list):
            data["sources"]["priority"] = [s for s in priority[:50] if isinstance(s, str)
                                           and re.fullmatch(r"\d{2}\.\d{2}", s)]
        data["sources"]["services"] = launcher(self.config, routes, data["docker"])
        data["jobs"] = jobs(data, now)
        data["generated"] = now
        return json.dumps(data, allow_nan=False).encode()


def handler(token, page, cache, store=None, library=None):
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
                elif library and self.path in (prefix+"note", prefix+"task"):
                    result = library.access(req, self.path == prefix+"task")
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
        config.update(json.loads(extra.read_text()))
    cache, events = [None], queue.Queue(maxsize=32)
    html = build(assembly=config.get("assembly") is True).replace("connect-src 'none'", "connect-src 'self'").encode()
    if config.get("assembly") and client_origin(config):
        html = html.replace(b"base-uri 'none'", b"frame-src "+client_origin(config).encode()+b"; base-uri 'none'", 1)
    state = State(config, sqlite3.connect("history.sqlite"))
    store = Store(Path.home()/".local/state/overlook") if config.get("assembly") else None
    with Server(("127.0.0.1", 8765), handler(token, html, cache, store, state.library if store else None)) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        threading.Thread(target=pump, args=(events,), daemon=True).start()
        ready = False
        while True:
            item = events.get()
            if item is None:
                return
            state.ingest(*item)
            cache[0] = state.export(int(time.time()))
            if cache[0] and events.empty() and state.inventory_attempted:
                if state.library.pending and not state.due.get("task_sync") == state.library.pending:
                    state.due.update(kb=0, task_sync=state.library.pending)
                state.refresh()
                cache[0] = state.export(int(time.time()))
                if not ready:
                    print("Review ready. Source status:", {k: v is not None for k, v in
                          state.data["sources"].items()}, flush=True)
                    ready = True


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except Exception:
        sys.exit("Lab stopped. Check input, assets, access and loopback port.")
