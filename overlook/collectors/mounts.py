"""Only kernel metadata. Never stat or resolve an operator's target."""
import posixpath
import re
from ..core import read, reason
from .containers import inventory, namespaces


def unescape(value):
    return re.sub(r"\\([0-7]{3})", lambda m: chr(int(m[1], 8)), value)


def table(path):
    rows = []
    for line in read(path).split("\n"):
        if not line:
            continue
        left, right = line.split(" - ", 1)
        fields, fs = left.split(" "), right.split(" ")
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


def within(parent, child):
    """Lexical component ancestry, without resolving or touching either path."""
    return child == parent or child.startswith(parent.rstrip("/") + "/")


def nfs_source(source):
    # Split the server (possibly IPv6) from the absolute export path.
    if not isinstance(source, str):
        return None
    server, sep, suffix = source.partition(":/")
    if not sep or not server or any(p in (".", "..") for p in suffix.split("/")):
        return None
    return server, ("/" + suffix).rstrip("/") or "/"


def host_matches(host, row, targets, *, resolve=False):
    """Potential host origins in the requested scope, not a health assertion."""
    candidates, uncertain = [], False
    for other in host:
        if targets and other["target"] not in targets:
            continue
        if (other["device"], other["type"]) != (row["device"], row["type"]):
            continue
        if not within(other["root"], row["root"]):
            continue
        if row["type"] in ("nfs", "nfs4"):
            parent, child = nfs_source(other.get("source")), nfs_source(row.get("source"))
            if parent is None or child is None:
                uncertain = True
                continue
            if parent[0] != child[0] or not within(parent[1], child[1]):
                continue
        origin = other["target"]
        if resolve:
            # Namespace roots can identify a subtree below the host mount.
            roots = (other["root"], row["root"], origin)
            if any(not p.startswith("/") or p.startswith("//") or posixpath.normpath(p) != p
                   for p in roots):
                uncertain = True
                continue
            suffix = posixpath.relpath(row["root"], other["root"])
            if row["type"] in ("nfs", "nfs4") and parent[1] != child[1]:
                export_suffix = posixpath.relpath(child[1], parent[1])
                if suffix != "." and suffix != export_suffix:
                    uncertain = True
                    continue
                suffix = export_suffix
            origin = posixpath.normpath(posixpath.join(origin, suffix))
        candidates.append(origin)
    # Count mount entries, not distinct targets: stacked entries can be ambiguous.
    match = ("ambiguous" if len(candidates) > 1 else "unknown" if uncertain
             else "matched" if candidates else "unmatched")
    return candidates, match


def mounts(session, scope):
    host = host_table(session)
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
                                  and any(within(d, r["target"]) for d in destinations)}
                for dest in sorted(destinations | nested):
                    matches = [r for r in view if r["target"] == dest]
                    if not matches:
                        rows.append(dict(namespace=name, target=dest, present=False))
                    for r in matches:
                        related, match = host_matches(host, r, targets)
                        rows.append(dict(namespace=name, **r, host_candidates=related[:32],
                                         host_match=match))
                        if len(related) > 32:
                            errors.append(dict(target=name, reason="truncated"))
            except Exception as exc:
                errors.append(dict(target=name, reason=reason(exc)))
    return rows, errors


def host_table(session):
    return session.once("host-mount-table", lambda: table("/proc/self/mountinfo"))
