"""Registry, strict profiles, request planning and report contract."""
import datetime
import json
from pathlib import Path
import re
import time

from . import __version__
from .core import Session, REPORT, encode, read, reason
from .collectors import native, containers, mounts, monitors, relationships, checks, infrastructure, shares

REGISTRY = {
    "host": ("H", native.host, "OS, kernel, CPU, uptime and memory", "procfs", ()),
    "capabilities": ("c", native.capabilities, "Tool presence, versions and effective UID", "local", ()),
    "docker": ("d", containers.inventory, "State, ports, networks and restarts", "docker", ("containers",)),
    "compose": (None, containers.compose, "Project and deployment labels", "docker", ("containers",)),
    "shares": (None, shares.shares, "NFS expectations and observed mounts", "fstab+systemd+mountinfo", ("targets",)),
    "mounts": ("m", mounts.mounts, "Host and named container bindings", "mountinfo", ("targets", "containers")),
    "systemd": ("s", native.systemd, "Services, timers and selected dependencies", "systemctl", ("units",)),
    "monitors": ("w", monitors.monitors, "Persisted check health, freshness and delivery", "local-state", ()),
    "relationships": ("r", relationships.relationships, "Path dependency evidence and coverage", "derived", ("targets", "containers", "units")),
    "checks": ("k", checks.checks, "Operational lifecycle and resource pressure observations", "derived+procfs", ("containers", "units")),
    "devices": (None, infrastructure.devices, "Block devices and capacity", "lsblk", ()),
    "interfaces": (None, infrastructure.interfaces, "Local interfaces and addresses", "ip", ()),
    "listeners": (None, infrastructure.listeners, "Local TCP listeners and bound UDP sockets", "ss", ()),
    "connections": (None, infrastructure.connections, "Structural links without path prerequisites", "derived", ("containers", "units")),
    "usage": (None, infrastructure.usage, "Running container CPU and memory sample", "docker-stats", ()),
    "audit": (None, infrastructure.audit, "Independent local inventory comparison", "native", ()),
}
DEFAULT_DIR = Path("/etc/overlook/profiles.d")
NAME = r"[A-Za-z0-9][A-Za-z0-9_.-]{0,127}"


def profiles(directory=DEFAULT_DIR):
    return sorted(p.stem for p in Path(directory).glob("*.json") if re.fullmatch(NAME, p.stem))


def unique(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError
    return result


def plan(collectors=(), profile=(), directory=DEFAULT_DIR, **selectors):
    wanted, seen = set(collectors), set()
    scope = dict(containers=set(), units=set(), targets=set())

    def merge(key, values):
        if key not in scope or not isinstance(values, (tuple, list)):
            raise ValueError
        for item in values:
            if not isinstance(item, str) or not item.isprintable():
                raise ValueError
            if key == "targets":
                valid = item.startswith("/") and len(item) <= 512
            else:
                valid = re.fullmatch(NAME if key == "containers" else
                                     r"[A-Za-z0-9][A-Za-z0-9_.@:-]{0,254}", item)
            if not valid:
                raise ValueError
            scope[key].add(item)
        if len(scope[key]) > 64:
            raise ValueError

    for key, values in selectors.items():
        merge(key, values)
    for name in ([profile] if isinstance(profile, str) else profile):
        if not re.fullmatch(NAME, name) or len(seen) >= 16:
            raise ValueError
        if name in seen:
            continue
        seen.add(name)
        doc = json.loads(read(Path(directory) / (name + ".json"), 65536), object_pairs_hook=unique)
        if (not isinstance(doc, dict) or set(doc) - {"version", "description", "collectors"}
                or type(doc.get("version")) is not int or doc["version"] != 1
                or not isinstance(doc.get("description", ""), str)
                or not isinstance(doc.get("collectors"), dict) or not doc["collectors"]):
            raise ValueError
        for key, params in doc["collectors"].items():
            if key not in REGISTRY or not isinstance(params, dict):
                raise ValueError
            wanted.add(key)
            for field, values in params.items():
                if field not in REGISTRY[key][-1] or not values:
                    raise ValueError
                merge(field, values)
    if wanted - REGISTRY.keys():
        raise ValueError
    if "audit" in wanted and any(scope.values()):
        raise ValueError
    if "relationships" in wanted and (not scope["targets"] or not all(relationships.canonical(p) for p in scope["targets"])):
        raise ValueError
    for field, values in scope.items():
        if values and not any(field in REGISTRY[k][-1] for k in wanted):
            raise ValueError
    return [k for k in REGISTRY if k in (wanted or {"host"})], scope


def discover(collectors=(), profile=(), directory=DEFAULT_DIR, **selectors):
    keys, scope = plan(collectors, profile, directory, **selectors)
    session = Session()
    start = time.monotonic()
    report = dict(schema_version=1, cli_version=__version__,
                  observed_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                  scope={k: sorted(v) for k, v in scope.items() if v}, results={})
    budget = REPORT - len(encode(report)) - 4096
    successes = 0
    for key in keys:
        _, fn, _, source, _ = REGISTRY[key]
        before = time.monotonic()
        result = dict(source=source)
        try:
            session.check()
            rows, issues = fn(session, scope)
            result["data"] = rows
            result["status"] = "ok"
            if issues:
                result["diagnostics"] = issues
                result["status"] = "partial" if rows else issues[0]["reason"]
        except Exception as exc:
            result["status"] = reason(exc)
        size = len(encode(result))
        if size > budget:
            result = dict(source=source, status="truncated")
        else:
            budget -= size
        if result["status"] in ("ok", "partial"):
            successes += 1
        result["duration_ms"] = round((time.monotonic() - before) * 1000)
        report["results"][key] = result
    report["duration_ms"] = round((time.monotonic() - start) * 1000)
    complete = all(v["status"] == "ok" for v in report["results"].values())
    report["collection"] = "complete" if complete else "partial" if successes else "failed"
    return report
