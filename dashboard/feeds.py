"""Private Ridge subscriptions. No addresses in exported preferences or logs."""
import base64
import datetime
import email.utils
import http.client
import ipaddress
import json
import re
import secrets
import socket
import ssl
import subprocess
import sys
import threading
import time
import urllib.parse
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

from .ridge import Conflict, Store, private

LIMIT = 524288
FIELDS = {"name", "url", "auth", "username", "secret", "minutes", "enabled"}


def endpoint(url):
    if (not isinstance(url, str) or not url.isascii() or not 1 <= len(url) <= 2048
            or re.search(r'[\x00-\x20\x7f\\#]', url)):
        raise ValueError()
    u = urllib.parse.urlsplit(url)
    if (u.scheme != "https" or not u.hostname or u.netloc.lower() != u.hostname
            or not re.fullmatch(r"(?:[a-z0-9][a-z0-9-]{0,62}\.)+[a-z]{2,63}", u.hostname)
            or u.hostname.endswith((".local", ".internal", ".lan", ".localhost", ".home", ".onion"))):
        raise ValueError()
    return u


def validate(c):
    if (set(c) != FIELDS or type(c["enabled"]) is not bool
            or type(c["minutes"]) is not int or c["minutes"] not in (15, 30, 60, 180, 720, 1440)
            or c["auth"] not in ("private", "public", "basic", "bearer")):
        raise ValueError()
    u = endpoint(c["url"])
    for k, n in (("name", 64), ("username", 128), ("secret", 1024)):
        v = c[k]
        if not isinstance(v, str) or len(v) > n or not v.isprintable():
            raise ValueError()
    if (not c["name"].strip() or "://" in c["name"] or ":" in c["username"]
            or bool(c["username"]) != (c["auth"] == "basic")
            or bool(c["secret"]) != (c["auth"] in ("basic", "bearer"))
            or (c["auth"] == "bearer" and not re.fullmatch(r"[!-~]+", c["secret"]))
            or (c["auth"] == "public" and u.query)):
        raise ValueError()
    return c


def parse(raw, c):
    if len(raw) > LIMIT or b"\0" in raw or re.search(br"<!DOCTYPE|<!ENTITY", raw, re.I):
        raise ValueError()
    root = ET.fromstring(raw.decode("utf-8-sig"))
    for i, e in enumerate(root.iter()):
        if i > 5000:
            raise ValueError()
        e.tag = e.tag.split("}")[-1]
    if root.tag == "feed":
        entries = root.findall("entry")
    elif root.tag == "rss" and root.find("channel") is not None:
        entries = root.findall("channel/item")
    else:
        raise ValueError()
    seen, rows = set(), []
    url = urllib.parse.urlsplit(c["url"])
    markers = [c["secret"], c["username"], c["url"], url.query]
    markers.extend(v for _, v in urllib.parse.parse_qsl(url.query))
    if c["auth"] != "public":
        markers.extend(url.path.split("/"))
        markers.extend(x for x in url.query.split("&") if "=" not in x)
        if c["auth"] == "basic":
            markers.append(base64.b64encode((c["username"]+":"+c["secret"]).encode()).decode())
    markers += [urllib.parse.unquote(x) for x in markers if x]
    markers += [" ".join(x.split()) for x in markers]
    markers = {x for x in markers if x}
    for e in entries[:300]:
        original = e.findtext("title") or ""
        title = " ".join(original.split())
        if not title or any(x in original or x in title for x in markers):
            continue
        title = title[:240]
        link = next((a.get("href") or a.text or "" for a in e.findall("link")
                     if a.get("rel", "alternate") == "alternate"), "").strip()
        date = e.findtext("pubDate") or e.findtext("published") or e.findtext("updated") or ""
        key = e.findtext("guid") or e.findtext("id") or link or (title, date)
        if key in seen:
            continue
        seen.add(key)
        row = dict(title=title)
        if c["auth"] == "public":
            try:
                row.update(domain=endpoint(link).hostname, article=link)
            except ValueError:
                pass
        try:
            dt = (datetime.datetime.fromisoformat(date.replace("Z", "+00:00"))
                  if "T" in date[:12] else email.utils.parsedate_to_datetime(date))
            if dt.tzinfo and 0 < dt.timestamp() <= time.time():
                row["published"] = int(dt.timestamp())
        except (ValueError, OverflowError, TypeError, OSError):
            pass
        rows.append(row)
    return sorted(rows, key=lambda x: -x.get("published", 0))[:100]


def fetch(c, etag=""):
    u = endpoint(c["url"])
    # Resolve once. Connect to the checked numeric address, keep TLS SNI and Host.
    answers = socket.getaddrinfo(u.hostname, 443, socket.AF_INET, socket.SOCK_STREAM)
    for answer in answers:
        ip = ipaddress.ip_address(answer[4][0])
        if not ip.is_global or ip.is_multicast or ip.is_reserved or ip.is_private or ip in ipaddress.ip_network("192.0.0.0/24"):
            raise ValueError()
    headers = {"User-Agent": "Ridge/1", "Accept-Encoding": "identity"}
    if c["auth"] == "basic":
        auth = (c["username"] + ":" + c["secret"]).encode()
        headers["Authorization"] = "Basic " + base64.b64encode(auth).decode()
    if c["auth"] == "bearer":
        headers["Authorization"] = "Bearer " + c["secret"]
    if etag:
        headers["If-None-Match"] = etag
    conn = http.client.HTTPSConnection(u.hostname, timeout=4, context=ssl.create_default_context())
    try:
        with socket.create_connection((answers[0][4][0], 443), timeout=4) as sock:
            conn.sock = ssl.create_default_context().wrap_socket(sock, server_hostname=u.hostname)
            conn.request("GET", (u.path or "/") + ("?" + u.query if u.query else ""), headers=headers)
            r = conn.getresponse()
            if r.status == 304 and etag:
                return dict(status="Unchanged")
            if r.status == 429:
                wait = r.getheader("Retry-After", "")
                try:
                    seconds = int(wait) if wait.isdigit() else int(email.utils.parsedate_to_datetime(wait).timestamp()-time.time())
                except (TypeError, ValueError, OverflowError):
                    seconds = 3600
                return dict(status="Rate limited", wait=max(900, min(seconds, 86400)))
            if r.status != 200:
                return dict(status={401: "Check credentials", 403: "Access denied"}.get(
                    r.status, "Redirect blocked" if 300 <= r.status < 400 else "HTTP error"))
            if r.getheader("Content-Encoding", "identity") != "identity":
                raise ValueError()
            tag = r.getheader("ETag", "")
            return dict(status="Current", rows=parse(r.read(LIMIT+1), c),
                        etag=tag if re.fullmatch(r"[ -~]{1,256}", tag) else "")
    finally:
        conn.close()


def bounded(c, etag=""):
    try:
        child = subprocess.run([sys.executable, "-s", "-m", "dashboard.feeds"],
                               input=json.dumps([c, etag]).encode(), stdout=subprocess.PIPE,
                               stderr=subprocess.DEVNULL, timeout=8, check=True)
        return json.loads(child.stdout)
    except subprocess.TimeoutExpired:
        return dict(status="Timed out")
    except Exception:
        return dict(status="Check address or feed format")


class Subscriptions(Store):
    def __init__(self, root):
        super().__init__(root)
        self.path = root / "subscriptions.json"
        self.lock = threading.RLock()
        self.pool = ThreadPoolExecutor(max_workers=3)
        self.cache = {}
        self.probes = {}

    def read(self):
        try:
            state = json.loads(private(self.path, 131072))
        except FileNotFoundError:
            return dict(version="", sources={})
        if not re.fullmatch("[a-f0-9]{24}", state["version"]) or len(state["sources"]) > 16:
            raise ValueError()
        for key, c in state["sources"].items():
            if not re.fullmatch("[a-f0-9]{24}", key):
                raise ValueError()
            validate(c)
        return state

    def snapshot(self, state):
        result = []
        for key, c in state["sources"].items():
            slot = self.cache.get(key, {})
            if slot.get("config") != c:
                slot = {}
            view = {k: c[k] for k in ("name", "auth", "enabled", "minutes")}
            view.update(id=key, status="Disabled" if not c["enabled"] else slot.get("status", "Waiting"))
            for k in ("attempt", "success", "due", "rows"):
                if k in slot and c["enabled"]:
                    view[k] = slot[k]
            result.append(view)
        return dict(version=state["version"], sources=result)

    def handle(self, request):
        with self.lock:
            if request == {}:
                return self.snapshot(self.read())
            if request.get("op") == "result":
                future = self.probes[request["ticket"]]
                if not future.done():
                    return dict(status="Testing")
                del self.probes[request["ticket"]]
                return future.result()
            return self.save(request)

    def _replace(self, request):
        state = self.read()
        if request["version"] != state["version"]:
            raise Conflict()
        sources = state["sources"]
        key, op = request["id"], request["op"]
        if key and key not in sources:
            raise Conflict()
        if op == "remove":
            del sources[key]
        elif op == "retry":
            if not sources[key]["enabled"]:
                raise ValueError()
            slot = self.cache.get(key, {})
            if slot.get("status") != "Rate limited" or time.time() >= slot["due"]:
                self.schedule(key, sources[key], True)
            return self.snapshot(state)
        elif op in ("save", "test"):
            c = request["source"].copy()
            if key:
                old = sources[key]
                if not c["url"]:
                    c["url"] = old["url"]
                elif c["auth"] in ("basic", "bearer") and not c["secret"]:
                    raise ValueError()  # Never forward an old credential to a replacement URL.
                if c["auth"] != old["auth"] and not request["source"]["url"]:
                    raise ValueError()
                if c["auth"] == old["auth"]:
                    if c["username"] and c["username"] != old["username"] and not c["secret"]:
                        raise ValueError()
                    for field in ("username", "secret"):
                        c[field] = c[field] or old[field]
            validate(c)
            if op == "test":
                if len(self.probes) >= 8:
                    for token, job in list(self.probes.items()):
                        if job.done():
                            del self.probes[token]
                if len(self.probes) >= 8:
                    return dict(status="Busy. Try again shortly.")

                def probe():
                    reply = bounded(c)
                    return dict(status=reply["status"], count=len(reply.get("rows", [])))

                ticket = secrets.token_hex(12)
                self.probes[ticket] = self.pool.submit(probe)
                return dict(status="Testing", ticket=ticket)
            key = key or secrets.token_hex(12)
            sources[key] = c
            if len(sources) > 16:
                raise ValueError()
        else:
            raise ValueError()
        state["version"] = secrets.token_hex(12)
        self.write(state, 131072)
        previous = self.cache.pop(key, None)
        if previous and key in sources and sources[key]["enabled"] and previous["config"]["enabled"]:
            original = previous["config"]
            if all(original[k] == c[k] for k in ("auth", "username", "url", "secret")) and not previous.get("busy"):
                previous["config"] = c
                if previous.get("status") != "Rate limited":
                    previous["due"] = previous.get("attempt", 0) + c["minutes"]*60
                self.cache[key] = previous
        if key in sources and sources[key]["enabled"]:
            self.schedule(key, sources[key])
        return self.snapshot(state)

    def schedule(self, key, c, force=False):
        now = int(time.time())
        slot = self.cache.setdefault(key, dict(config=c))
        if slot.get("busy") or (not force and now < slot.get("due", 0)):
            return
        slot.update(busy=True, status="Checking", attempt=now)

        def run():
            with self.lock:
                if self.cache.get(key) is not slot:
                    return
            result = bounded(c, slot.get("etag", ""))
            with self.lock:
                if self.cache.get(key) is not slot:
                    return
                end = int(time.time())
                slot.update(status=result["status"], busy=False)
                if result["status"] in ("Current", "Unchanged"):
                    if "rows" in result:
                        slot.update(rows=result["rows"], etag=result.get("etag", ""))
                    slot.update(success=end, failures=0)
                else:
                    slot["failures"] = min(6, slot.get("failures", 0)+1)
                delay = min(86400, c["minutes"]*60*2**slot["failures"])
                slot["due"] = end + max(delay, result.get("wait", 0))
        self.pool.submit(run)

    def tick(self):
        with self.lock:
            sources = self.read()["sources"]
            for key, slot in list(self.cache.items()):
                if sources.get(key) != slot["config"]:
                    self.cache.pop(key)
            for key, c in sources.items():
                if c["enabled"]:
                    self.schedule(key, c)


if __name__ == "__main__":
    try:
        print(json.dumps(fetch(*json.load(sys.stdin))))
    except TimeoutError:
        print(json.dumps(dict(status="Timed out")))
    except Exception:
        sys.exit(1)
