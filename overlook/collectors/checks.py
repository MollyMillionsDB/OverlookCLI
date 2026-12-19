"""Operational observations. No expectation policy, remediation or notifications."""
import math
from ..core import read, reason
from . import containers, native


def docker_check(row):
    state = row["state"]
    health = row.get("health")
    if state == "running":
        assessment = health if health in ("healthy", "unhealthy", "starting") else "running_unchecked"
    elif state in ("restarting", "dead", "paused", "removing"):
        assessment = state
    elif state in ("created", "exited"):
        assessment = "not_running"
    else:
        assessment = "unknown"
    result = dict(kind="container", name=row["name"], state=state,
                  assessment=assessment, restarts=row["restarts"])
    if health is not None:
        result["health"] = health
    return result


def unit_check(row):
    name = row["Id"]
    load = row["LoadState"]
    active, sub, result = row.get("ActiveState"), row.get("SubState"), row.get("Result")
    if load != "loaded":
        assessment = "unavailable"
    elif active == "failed":
        assessment = "failed"
    elif active in ("activating", "reloading", "deactivating"):
        assessment = active
    elif active == "active":
        assessment = "waiting" if name.endswith(".timer") and sub == "waiting" else "active"
    elif active == "inactive":
        # A successful oneshot normally becomes inactive. Its last result
        # is not proof of freshness, and an inactive service may be intentional.
        assessment = "inactive"
    else:
        assessment = "unknown"
    item = dict(kind="unit", name=name, load=load, assessment=assessment)
    for key, value in (("state", active), ("substate", sub), ("last_result", result),
                       ("type", row.get("Type")), ("last_trigger", row.get("LastTriggerUSec")),
                       ("next_trigger", row.get("NextElapseUSecRealtime"))):
        if value is not None:
            item[key] = value
    return item


def pressure(resource):
    """Bounded Linux PSI counters; thresholds belong to consumers."""
    rows = []
    for line in read("/proc/pressure/" + resource, 4096).splitlines():
        bits = line.split()
        if not bits or bits[0] not in ("some", "full"):
            raise ValueError
        fields = dict(p.split("=", 1) for p in bits[1:])
        if set(fields) != {"avg10", "avg60", "avg300", "total"} or len(bits) != 5:
            raise ValueError
        values = {k: float(fields[k]) for k in ("avg10", "avg60", "avg300")}
        total = int(fields["total"])
        if any(not math.isfinite(v) or not 0 <= v <= 100 for v in values.values()) or total < 0:
            raise ValueError
        rows.append(dict(kind="pressure", name=resource, sample=bits[0], **values, total_us=total))
    if not rows or len({r["sample"] for r in rows}) != len(rows) or "some" not in {r["sample"] for r in rows}:
        raise ValueError
    return rows


def checks(session, scope):
    rows, issues = [], []
    coverage = dict(kind="coverage", containers="named" if scope["containers"] else "all_listed",
                    units="named" if scope["units"] else "loaded_services_and_timers")
    for label, fn, project in (("docker", containers.inventory, docker_check),
                               ("systemd", native.unit_details, unit_check)):
        try:
            samples, errors = fn(session, scope)
            items = [project(r) for r in samples]
            rows.extend(items)
            issues.extend(dict(item, evidence=label) for item in errors)
            coverage[label + "_complete"] = not errors
            coverage[label + "_count"] = len(items)
        except Exception as exc:
            issues.append(dict(target=label, reason=reason(exc)))
            coverage[label + "_complete"] = False
    for resource in ("cpu", "memory", "io"):
        try:
            session.check()
            rows.extend(pressure(resource))
        except Exception as exc:
            issues.append(dict(target="pressure:" + resource, reason=reason(exc)))
    return [coverage] + rows, issues
