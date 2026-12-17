"""Only kernel metadata. Never stat or resolve an operator's target."""
import re
from ..core import read, reason
from .containers import inventory, namespaces


def unescape(value):
    return re.sub(r"\\([0-7]{3})", lambda m: chr(int(m[1], 8)), value)


def table(path):
    rows = []
    for line in read(path).splitlines():
        left, right = line.split(" - ", 1)
        fields, fs = left.split(), right.split()
        if len(fields) < 6 or len(fs) < 3 or ":" not in fields[2]:
            raise ValueError
        source = unescape(fs[1])
        row = dict(device=fields[2], root=unescape(fields[3]), target=unescape(fields[4]),
                   type=fs[0], readonly="ro" in fields[5].split(","))
        if fs[0] in ("nfs", "nfs4", "ext4", "xfs", "btrfs", "autofs", "tmpfs") or fs[0].startswith("fuse"):
            if not any(x in source for x in ("@", "?", "://", "=")):
                row["source"] = source
        for tag in fields[6:]:
            if tag.split(":")[0] in ("shared", "master", "propagate_from", "unbindable"):
                row.setdefault("propagation", []).append(tag)
        rows.append(row)
    if not rows:
        raise ValueError
    return rows


def mounts(session, scope):
    host = table("/proc/self/mountinfo")
    targets = scope["targets"]
    rows = [dict(namespace="host", **r) for r in host if not targets or r["target"] in targets]
    errors = []
    for target in sorted(targets):
        if not any(r["target"] == target for r in rows):
            rows.append(dict(namespace="host", target=target, present=False))
    if scope["containers"]:
        try:
            containers, issues = inventory(session, scope)
            errors.extend(issues)
        except Exception as exc:
            return rows, [dict(target="containers", reason=reason(exc))]
        for container in containers:
            name = container["name"]
            try:
                view = namespaces(session, container)
                # A producer may mount a filesystem below a declared Docker bind.
                # Preserve even stale devices that have no matching host candidate.
                destinations = set(container["destinations"])
                nested = {r["target"] for r in view
                          if r["type"].startswith(("fuse", "nfs"))
                          and any(r["target"].startswith(d.rstrip("/") + "/")
                                  for d in destinations)}
                for dest in sorted(destinations | nested):
                    matches = [r for r in view if r["target"] == dest]
                    if not matches:
                        rows.append(dict(namespace=name, target=dest, present=False))
                    for r in matches:
                        related = [h["target"] for h in host if h["device"] == r["device"]
                                   and (not targets or h["target"] in targets)]
                        rows.append(dict(namespace=name, **r, host_candidates=related[:32]))
                        if len(related) > 32:
                            errors.append(dict(target=name, reason="truncated"))
            except Exception as exc:
                errors.append(dict(target=name, reason=reason(exc)))
    return rows, errors
