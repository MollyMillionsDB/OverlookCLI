"""Small, opt-in storage and bounded Git reads for the private loopback review."""
import base64
import http.client
import json
import os
from pathlib import Path
import re
import secrets
import tempfile
from urllib.parse import quote

from .git_source import run
from .knowledge import section_bounds, split_note, task_rows


class Conflict(Exception):
    pass


def private(path, limit):
    st = path.lstat()
    if (path.is_symlink() or not path.is_file() or st.st_size > limit
            or st.st_uid != os.getuid() or st.st_mode & 0o077):
        raise PermissionError()
    return path.read_text(encoding="utf-8")


def preferences(value):
    if not isinstance(value, dict) or set(value) - {"hidden", "light", "apps", "auto", "count", "pins", "feeds", "layout"}:
        raise ValueError()
    if value.get("light", "Auto") not in ("Auto", "Day", "Dawn", "Sunset", "Night"):
        raise ValueError()
    if type(value.get("auto", True)) is not bool or value.get("count", 5) not in (3, 5, 8):
        raise ValueError()
    if not isinstance(value.get("hidden", []), list) or set(value.get("hidden", [])) - {
            "projects", "tasks", "news", "tracker", "tracker_day", "downloads"}:
        raise ValueError()
    feeds = value.get("feeds", {})
    if not isinstance(feeds, dict) or set(feeds) - {"news", "tracker", "tracker_day"}:
        raise ValueError()
    for rules in feeds.values():
        if (not isinstance(rules, dict) or set(rules) - {"limit", "include", "exclude", "category"}
                or rules.get("limit", 5) not in (3, 5, 8)
                or any(not isinstance(s, str) or not s.isprintable() or len(s) > 100
                       for k, s in rules.items() if k != "limit")):
            raise ValueError()
    layout = value.get("layout", [])
    if not isinstance(layout, list) or len(layout) > 24:
        raise ValueError()
    seen = set()
    for widget in layout:
        fields = {"id", "kind", "col", "list", "limit"}
        if isinstance(widget, dict) and widget.get("kind") == "subscription":
            fields.update(("title", "include", "exclude"))
            if (not re.fullmatch("[a-f0-9]{24}", widget.get("list", ""))
                    or any(not isinstance(widget.get(k), str) or not widget[k].isprintable()
                           or len(widget[k]) > 100 for k in ("title", "include", "exclude"))):
                raise ValueError()
        if not isinstance(widget, dict) or set(widget) != fields:
            raise ValueError()
        if (not re.fullmatch("[a-z0-9_-]{1,48}", widget["id"]) or widget["id"] in seen
                or widget["kind"] not in ("news", "tracker", "tracker_day", "tasks", "downloads", "subscription")
                or type(widget["col"]) is not int or not 0 <= widget["col"] <= 2
                or type(widget["limit"]) is not int or widget["limit"] not in (3, 5, 8)
                or not re.fullmatch("(?:[0-9a-f]{24})?", widget["list"])):
            raise ValueError()
        seen.add(widget["id"])
    pins = value.get("pins", [])
    if not isinstance(pins, list) or len(pins) > 30 or any(not re.fullmatch(r"\d\d\.\d\d", x) for x in pins):
        raise ValueError()
    apps = value.get("apps", {})
    if not isinstance(apps, dict) or len(apps) > 128:
        raise ValueError()
    for key, row in apps.items():
        if not re.fullmatch(r"https?://[^\s?#@]{1,512}", key) or not isinstance(row, dict) or set(row) - {"category"} != {"show", "name", "icon", "order"}:
            raise ValueError()
        if (type(row["show"]) is not bool or type(row["order"]) is not int or not 0 <= row["order"] <= 999
                or any(not isinstance(row[k], str) or not row[k].isprintable() or len(row[k]) > n
                       for k, n in (("name", 64), ("icon", 8)))
                or not isinstance(row.get("category", ""), str) or len(row.get("category", "")) > 40
                or not row.get("category", "").isprintable()):
            raise ValueError()
    return value


class Store:
    def __init__(self, root):
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
        if os.name == "posix" and (root.is_symlink() or root.stat().st_uid != os.getuid()
                                   or root.stat().st_mode & 0o077):
            raise PermissionError()
        self.path = root / "ridge.json"

    def read(self):
        try:
            state = json.loads(private(self.path, 24576))
        except FileNotFoundError:
            return dict(version="", prefs={})
        if not isinstance(state, dict) or not isinstance(state.get("version"), str) or not re.fullmatch(
                r"[0-9a-f]{24}", state["version"]):
            raise ValueError()
        return dict(version=state["version"], prefs=preferences(state.get("prefs")))

    def save(self, request):
        # Lock a stable sibling. The settings file itself is atomically replaced.
        with self.path.with_suffix(".lock").open("a+b") as lock:
            if os.name == "posix":
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX)
            elif os.name == "nt":
                import msvcrt
                msvcrt.locking(lock.fileno(), msvcrt.LK_LOCK, 1)
            else:
                raise OSError("Unsupported settings lock")
            return self._replace(request)

    def _replace(self, request):
        if request["version"] != self.read()["version"]:
            raise Conflict()
        state = dict(version=secrets.token_hex(12), prefs=preferences(request["prefs"]))
        self.write(state, 24576)
        return state

    def write(self, state, limit):
        raw = json.dumps(state, ensure_ascii=False, separators=(",", ":")).encode()
        if len(raw) > limit:
            raise ValueError()
        temp = tempfile.NamedTemporaryFile(dir=self.path.parent, delete=False)
        try:
            with temp as f:
                if f.write(raw) != len(raw):
                    raise OSError("Incomplete state write")
            os.replace(temp.name, self.path)
        finally:
            Path(temp.name).unlink(missing_ok=True)


class RidgeStore(Store):
    """Preserve dormant legacy preferences without exposing them to Ridge."""
    @staticmethod
    def public(state):
        prefs = state["prefs"].copy()
        prefs.pop("pins", None)
        if "hidden" in prefs:
            prefs["hidden"] = [x for x in prefs["hidden"] if x != "projects"]
        return dict(version=state["version"], prefs=prefs)

    def read(self):
        return self.public(super().read())

    def _replace(self, request):
        prefs = preferences(request["prefs"]).copy()
        if "pins" in prefs or "projects" in prefs.get("hidden", []):
            raise ValueError()
        old = super().read()["prefs"]
        if "pins" in old:
            prefs["pins"] = old["pins"]
        if "projects" in old.get("hidden", []):
            prefs["hidden"] = [*prefs.get("hidden", []), "projects"]
        return self.public(super()._replace(dict(request, prefs=prefs)))


def change(text, heading, req):
    # Only flat checklist rows in one uniquely delimited section.
    fields, body = split_note(text)
    if fields.get("visibility", "normal") != "normal":
        raise PermissionError()
    prefix = text[:len(text)-len(body)]
    if len(text.encode()) >= 8188:
        raise ValueError()
    lines = body.splitlines(keepends=True)
    bounds = section_bounds(lines, heading)
    if not bounds:
        raise ValueError()
    start, end = bounds
    rows = [start+1+i for i in task_rows(lines[start+1:end])]
    if (len("".join(lines[start:end])) >= 3000
            or any(line.lstrip().startswith(("\x60\x60\x60", "~~~")) for line in lines[:end])
            or any(re.match(r"^\s+- \[[ xX]\]", line) for line in lines[start:end])):
        raise ValueError()
    newline = "\r\n" if "\r\n" in lines[start] else "\n"
    op = req["op"]
    if op in ("add", "edit"):
        title = req["title"].strip()
        if not 1 <= len(title) <= 180 or not title.isprintable() or re.search(r"[<>\[\]{}]|!\(|://", title):
            raise ValueError()
    if op == "add":
        i = rows[-1]+1 if rows else start+1
        if not lines[i-1].endswith("\n"):
            lines[i-1] += newline
        lines.insert(i, "- [ ] "+title+newline)
    else:
        n = req["index"]
        if type(n) is not int or not 0 <= n < len(rows):
            raise ValueError()
        i = rows[n]
        if op == "toggle":
            lines[i] = lines[i][:3]+("x" if lines[i][3] == " " else " ")+lines[i][4:]
        elif op == "remove":
            lines.pop(i)
        elif op == "edit":
            lines[i] = lines[i][:6]+title+lines[i][len(lines[i].rstrip("\r\n")):]
        else:
            raise ValueError()
    updated = prefix+"".join(lines)
    end += (op == "add") - (op == "remove")
    if len(updated.encode()) >= 8188 or len("".join(lines[start:end])) >= 3000:
        raise ValueError()
    return updated


def commit_task(config, path, sha, text):
    # No caller-supplied host, path, branch, token or raw replacement body.
    token = private(Path.home()/".config/overlook/task-token", 512).strip()
    if not re.fullmatch(r"[\w.-]+", token) or not re.fullmatch(r"[\w.-]+/[\w.-]+", config["repository"]):
        raise PermissionError()
    body = json.dumps(dict(message="Update shared checklist", sha=sha,
                           content=base64.b64encode(text.encode()).decode()))
    conn = http.client.HTTPSConnection("api.github.com", timeout=5)
    try:
        conn.request("PUT", "/repos/"+config["repository"]+"/contents/"+quote(path), body,
                     {"Authorization": "Bearer "+token, "User-Agent": "Ridge", "Content-Type": "application/json"})
        response = conn.getresponse()
        if response.status in (409, 422):
            raise Conflict()
        if response.status != 200:
            raise OSError()
    finally:
        conn.close()


class Library:
    def __init__(self, config, repo):
        self.config, self.repo = config, repo
        self.catalog = None
        self.pending = None

    def publish(self, kb):
        if kb is None:
            self.catalog = None
            return
        paths = kb.pop("_catalog", None)
        if paths is not None:
            self.catalog = (kb["revision"], paths)

    def access(self, req, edit=False):
        catalog = self.catalog
        if not catalog or catalog[0] != req["revision"]:
            raise Conflict()
        rev, entries = catalog
        name = req["name"]
        path = entries[name]
        if not re.fullmatch("[0-9a-f]{40,64}", rev) or ":" in path or ".." in path.split("/"):
            raise ValueError()
        spec = rev+":"+path
        if int(run(self.repo, "cat-file", "-s", spec, timeout=2)) > 65536:
            raise ValueError()
        text = run(self.repo, "cat-file", "blob", spec, timeout=2).decode()
        fields, body = split_note(text)
        if fields.get("visibility", "normal") != "normal":
            raise PermissionError()
        if not edit:
            if self.config.get("read_notes") is not True:
                raise PermissionError()
            if self.catalog is not catalog:
                raise Conflict()
            return dict(body=body)
        if (self.config.get("task_writer") is not True or name != self.config.get("task_document")
                or path != self.config.get("task_path")):
            raise PermissionError()
        if rev == self.pending:
            raise Conflict()
        updated = change(text, self.config["sections"][name[:5]], req)
        sha = run(self.repo, "rev-parse", "--verify", spec, timeout=2).decode().strip()
        if self.catalog is not catalog:
            raise Conflict()
        commit_task(self.config, path, sha, updated)
        self.pending = rev
        return dict(saved=True)
