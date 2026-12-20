"""Assemble a private one-shot lab in an empty private working directory."""
import getpass
import warnings
import json
import os
import signal
import sqlite3
import sys
from pathlib import Path
from urllib.parse import urlsplit
from .build import build
from .knowledge import knowledge
from .providers import headlines, rpc
from .sample import project, counters, record


def bounded(fn, seconds, errors=None, key=None):
    def expired(*_):
        raise TimeoutError()
    before = signal.signal(signal.SIGALRM, expired)
    signal.alarm(seconds)
    try:
        result = fn()
        json.dumps(result, allow_nan=False)
        return result
    except Exception as exc:
        if errors is not None:
            errors[key] = next((message for kind, message in (
                (TimeoutError, "deadline exceeded"),
                (PermissionError, "read permission denied"),
                (FileNotFoundError, "vault or index missing"),
                (NotADirectoryError, "invalid directory"),
                (ValueError, "unsupported index or home metadata"),
                (OSError, "filesystem error"),
            ) if isinstance(exc, kind)), "invalid source configuration")
        return None
    finally:
        signal.alarm(0)
        signal.signal(signal.SIGALRM, before)


def read_report(stream):
    raw = stream.readline(8388609)
    if not raw or len(raw) > 8388608:
        raise ValueError()
    return json.loads(raw)


def merge(scoped, broad):
    sample = project(scoped)
    wide = project(broad)
    if abs(sample["at"]-wide["at"]) > 90:
        raise ValueError()
    for k in ("docker", "checks", "relationships", "connections"):
        sample[k] = wide[k]
        sample["coverage"][k] = wide["coverage"][k]
    # Older discovery versions returned parent-only systemd references.
    for r in sample["relationships"]:
        if (r.get("relation") in ("required_path", "wanted_path")
                and r.get("query", "").startswith(r["path"].rstrip("/")+"/")
                and r["query"] != r["path"]):
            r["relation"] = "ancestor_reference"
    sample["scope"] = {"mounts": scoped.get("scope", {}), "inventory": broad.get("scope", {})}
    sample["inventory_at"] = wide["at"]
    sample["version"] = scoped.get("cli_version", "unknown")
    return sample


def services(entries):
    rows = []
    for name, group, url, container, *options in entries:
        target = urlsplit(url)
        if (target.scheme not in ("https", "http") or not target.hostname or target.username is not None
                or target.query or target.fragment or "\\" in url):
            raise ValueError()
        icon = options[0] if options else 2
        if type(icon) is not int or icon not in range(4):
            raise ValueError()
        rows.append([name, group, url, container, icon])
    return rows


def checklist(path):
    if (path.is_symlink() or not path.is_file() or path.stat().st_uid != os.getuid()
            or path.stat().st_mode & 0o077):
        raise ValueError()
    with path.open("rb") as stream:
        raw = stream.read(16385)
    if len(raw) > 16384:
        raise ValueError()
    text = raw.decode()
    return "\n".join(line for line in text.splitlines() if line.startswith(("- [ ] ", "- [x] ", "- [X] ")))


def supplement(config, errors=None):
    sources = {"services": bounded(lambda: services(config.get("services", [])), 1)}
    task_file = Path.home()/".config/overlook/review-tasks.md"
    if task_file.exists():
        sources["tasks"] = bounded(lambda: checklist(task_file), 2)
    if config.get("vault"):
        sources["kb"] = bounded(lambda: knowledge(config["vault"], config["areas"],
                                                 config.get("sections", {})), 12, errors, "kb")
    if config.get("task_document"):
        doc = (sources.get("kb") or {}).get("docs", {}).get(config["task_document"])
        sources["tasks"] = None if doc is None else "\n".join(
            line for line in doc.splitlines() if line.startswith(("- [ ] ", "- [x] ", "- [X] ")))
    if config.get("rpc"):
        sources["rpc"] = bounded(lambda: rpc(config["rpc"], config.get("auth")), 10)
    if config.get("tracker"):
        sources["tracker"] = bounded(lambda: headlines(config["tracker"], True), 8)
    if config.get("news"):
        sources["news"] = bounded(lambda: headlines("https://news.ycombinator.com/rss"), 8)
    return sources


def capture(config, stream):
    with sqlite3.connect(":memory:") as db:
        initial = read_report(stream)
        record(db, "review", project(initial), counters())
        scoped = read_report(stream)
        local = counters()
        broad = read_report(stream)
        sample = record(db, "review", merge(scoped, broad), local)
    for keys in (("devices", "interfaces", "listeners", "usage"), ("audit",)):
        line = stream.readline(8388609)
        if not line:
            break  # Legacy three-report captures
        if len(line) > 8388608:
            raise ValueError()
        more = project(json.loads(line))
        if abs(more["at"]-sample["at"]) > 90:
            raise ValueError()
        for key in keys:
            sample[key] = more[key]
            sample["coverage"][key] = dict(more["coverage"][key], at=more["at"])
    prompt_tracker(config)
    sample["source_errors"] = {}
    sample["sources"] = supplement(config, sample["source_errors"])
    return sample


def prompt_tracker(config):
    if config.get("prompt_tracker") is True and not config.get("tracker"):
        with warnings.catch_warnings():
            warnings.simplefilter("error", getpass.GetPassWarning)
            try:
                value = getpass.getpass("Optional private RSS URL (hidden, Enter to skip): ").strip()
            except (getpass.GetPassWarning, EOFError, OSError):
                return
        if value:
            if urlsplit(value).scheme != "https":
                raise ValueError()
            config["tracker"] = value


def main():
    if os.geteuid() == 0 or Path.cwd().stat().st_mode & 0o077:
        raise ValueError()
    config = json.loads(sys.argv[1])
    extra = Path.home()/".config/overlook/review.json"
    if extra.exists():
        info = extra.stat()
        if (extra.is_symlink() or not extra.is_file() or info.st_uid != os.getuid()
                or info.st_mode & 0o077 or info.st_size > 65536):
            raise ValueError()
        config.update(json.loads(extra.read_text()))
    sample = capture(config, sys.stdin.buffer)
    html = build(sample)
    with open("review.html", "x", encoding="utf-8") as dest:
        dest.write(html)
    for key, reason in sample["source_errors"].items():
        print(key, reason)
    print("Capture", sample["version"], {k:v["status"] for k,v in sample["coverage"].items()})
    print("Resource counts", {k: len(sample[k]) for k in
                             ("docker","connections","devices","interfaces","listeners","usage")})
    for r in sample["audit"]:
        print(r["domain"], r["assessment"], "reference", r.get("reference"), "observed", r.get("observed"))
    sources = sample["sources"]
    for k in ("services", "kb", "rpc", "news", "tracker"):
        print(k, "disabled" if k not in sources else "unavailable" if sources[k] is None else "loaded")
    if sources.get("kb"):
        kb = sources["kb"]
        print("KB entries", len(kb["items"]), "sections", len(kb["docs"]), "skipped", kb["skipped"])


if __name__ == "__main__":
    try:
        main()
    except Exception:
        sys.exit("Review failed. Check CLI reports, config permissions and build assets.")
