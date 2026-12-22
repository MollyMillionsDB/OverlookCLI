"""Convert one trusted CLI report on stdin into a bounded dashboard observation."""
import datetime as dt
import json
import re
import shutil
import sqlite3
import sys
from pathlib import Path

FIELDS = {
    "host": "os kernel arch cpus uptime_s memory_kib available_kib",
    "docker": "id name state image project service policy restarts health healthcheck",
    "connections": "kind resource container unit destination readonly address port",
    "interfaces": "name state addresses",
    "listeners": "protocol state address port",
    "devices": "name type bytes readonly",
    "usage": "name cpu memory",
    "audit": "domain reference observed assessment missing_count extra_count missing extra outside_loaded",
    "checks": "kind name state health assessment restarts load substate last_result last_trigger next_trigger sample avg10 avg60 avg300 docker_complete systemd_complete containers units docker_count systemd_count",
    "monitors": "name last_health freshness age_s max_age_s checked_at observed_count unknown_count stable_count delivery_status",
    "mounts": "namespace target present type device readonly root source host_candidates host_match",
    "relationships": "relation query path subject via view evidence destination state readonly docker_complete host_mounts_complete systemd_complete namespaces_complete containers units container_count namespace_count unit_count uninspected",
}


def project(report):
    if report["schema_version"] != 1:
        raise ValueError("unsupported schema")
    stamp = dt.datetime.fromisoformat(report["observed_at"].replace("Z", "+00:00"))
    if stamp.tzinfo is None:
        raise ValueError("timezone required")
    out = dict(at=int(stamp.timestamp()), coverage={})
    for key, fields in FIELDS.items():
        result = report["results"].get(key, {})
        rows = result.get("data", [])
        status = result.get("status", "missing")
        reasons = sorted({d["reason"] for d in result.get("diagnostics", [])})
        limit = 4096 if key == "connections" else 1024
        if len(rows) > limit:
            status = "partial"
            reasons.append("display limit")
        out["coverage"][key] = dict(status=status, reasons=reasons[:20])
        out[key] = []
        for row in rows[:limit]:
            clean = {}
            for name in fields.split():
                value = row.get(name)
                if name in ("host_candidates", "uninspected", "addresses", "missing", "extra") and isinstance(value, list):
                    clean[name] = [s for s in value[:32] if isinstance(s, str)]
                    if len(clean[name]) != len(value):
                        coverage = out["coverage"][key]
                        if coverage["status"] == "ok":
                            coverage["status"] = "partial"
                        if "display limit" not in coverage["reasons"]:
                            coverage["reasons"] = (["display limit"] + coverage["reasons"])[:20]
                elif isinstance(value, (str, bool, int, float)):
                    if name == "source" and any(x in str(value) for x in ("@", "?", "://")):
                        continue
                    clean[name] = value
            out[key].append(clean)
    return out


def counters():
    """Only sample the local root and aggregate CPU. Never walk selected mounts."""
    data = {}
    try:
        with Path("/proc/stat").open("rb") as stream:
            ticks = list(map(int, stream.readline(512).split()[1:9]))
        data["ticks"] = [sum(ticks), ticks[3] + ticks[4]]
    except (OSError, ValueError, IndexError):
        pass
    try:
        disk = shutil.disk_usage("/")
        data.update(total=disk.total, used=disk.used, free=disk.free)
    except OSError:
        pass
    return data


def record(db, host, sample, local=None):
    if not re.fullmatch(r"[a-z0-9-]{1,48}", host):
        raise ValueError("invalid environment")
    local = local or {}
    at = sample["at"]
    row = next(iter(sample["host"]), {})
    total, idle = local.get("ticks", (None, None))
    mem = None
    if row.get("memory_kib") and "available_kib" in row:
        mem = round(100 * (1 - row["available_kib"] / row["memory_kib"]), 1)
    point = dict(at=at, memory=mem, cpu=None, used=local.get("used"), free=local.get("free"), total=local.get("total"))
    for item in sample["checks"]:
        if item.get("kind") == "pressure" and item.get("sample") == "some":
            point[item["name"] + "_psi"] = item["avg60"]
    with db:
        db.execute("CREATE TABLE IF NOT EXISTS samples(env TEXT, at INTEGER, total INTEGER, idle INTEGER, uptime REAL, point TEXT, PRIMARY KEY(env,at))")
        previous = db.execute("SELECT at,total,idle,uptime FROM samples WHERE env=? ORDER BY at DESC LIMIT 1", (host,)).fetchone()
        uptime = row.get("uptime_s")
        if previous:
            when, prev, rest, up = previous
            if at < when:
                raise ValueError("out of order")
            if at == when:
                raise ValueError("duplicate second")
            if (None not in (total, idle, prev, rest, up, uptime)
                    and uptime > up and abs((uptime-up)-(at-when)) < 3
                    and 0 <= idle-rest <= total-prev and total > prev):
                point["cpu"] = round(100 * (1 - (idle-rest)/(total-prev)), 1)
        db.execute("INSERT INTO samples VALUES(?,?,?,?,?,?)",
                   (host, at, total, idle, uptime, json.dumps(point, allow_nan=False)))
        db.execute("DELETE FROM samples WHERE env=? AND (at<? OR at IN (SELECT at FROM samples WHERE env=? ORDER BY at DESC LIMIT -1 OFFSET 1440))",
                   (host, at-86400, host))
        history = [json.loads(r[0]) for r in db.execute("SELECT point FROM samples WHERE env=? ORDER BY at", (host,))]
    return dict(sample, environment=host, history=history)


if __name__ == "__main__":
    try:
        raw = sys.stdin.buffer.read(8_388_609)
        if len(raw) > 8_388_608:
            raise ValueError()
        data = project(json.loads(raw))
        here = counters() if sys.argv[3:] == ["--same-host"] else {}
        print(json.dumps(record(sqlite3.connect(sys.argv[1]), sys.argv[2], data, here), allow_nan=False))
    except (ValueError, KeyError, TypeError, IndexError, AttributeError, ArithmeticError, RecursionError, sqlite3.Error):
        sys.exit("Cannot sample. Check schema, timestamp, database and arguments.")
