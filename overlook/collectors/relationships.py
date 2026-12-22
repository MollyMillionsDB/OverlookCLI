"""Lexical dependency evidence from declarations and observed mount identities."""
import posixpath
import re
from ..core import reason, encode
from . import containers, mounts, native


def canonical(path):
    # Do not resolve symlinks or guess what an ambiguous path means.
    return (isinstance(path, str) and path.startswith("/") and
            path == posixpath.normpath(path) and not path.startswith("//"))


def overlap(a, b):
    return canonical(a) and canonical(b) and (mounts.within(a, b) or mounts.within(b, a))


def mount_unit(path):
    if path == "/":
        return "-.mount"
    result = []
    for i, b in enumerate(path.strip("/").encode()):
        ch = chr(b)
        if ch == "/":
            result.append("-")
        elif ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_:" or (ch == "." and i):
            result.append(ch)
        else:
            result.append(f"\\x{b:02x}")
    return "".join(result) + ".mount"


def mount_path(unit):
    """Decode canonical systemd path units even when no mount is attached."""
    if unit == "-.mount":
        return "/"
    if not unit.endswith(".mount"):
        return None
    raw = unit[:-6].replace("-", "/").encode()
    try:
        path = "/" + re.sub(rb"\\x([0-9a-f]{2})", lambda m: bytes.fromhex(m[1].decode()),
                            raw).decode()
    except UnicodeDecodeError:
        return None
    if "\0" not in path and canonical(path) and mount_unit(path) == unit:
        return path
    return None


def analyze(targets, inventory, host, views, units, check=lambda: None):
    """Produce evidence, not a dependency/health verdict. No filesystem access."""
    edges, context = [], []
    seen = set()
    context_limited = False

    def add(query, relation, subject, **fields):
        nonlocal context_limited
        row = dict(query=query, relation=relation, subject=subject, **fields)
        key = encode(row)
        if key not in seen:
            if relation == "ancestor_reference":
                if len(context) >= 512:
                    context_limited = True
                    return
                context.append(row)
            else:
                if len(edges) >= 512:
                    raise OverflowError
                edges.append(row)
            seen.add(key)

    try:
        for query in sorted(targets):
            check()
            for unit in units:
                check()
                if unit.get("LoadState") != "loaded":
                    continue
                name = unit["Id"]
                for prop, rel in (("Requires", "required_mount"), ("BindsTo", "bound_mount"),
                                  ("Wants", "wanted_mount"), ("After", "ordering_mount")):
                    for dep in unit.get(prop, "").split():
                        path = mount_path(dep)
                        if path and mounts.within(query, path):
                            add(query, rel, name, path=path, evidence=prop)
                for prop, rel in (("RequiresMountsFor", "required_path"),
                                  ("WantsMountsFor", "wanted_path")):
                    raw = unit.get(prop, "")
                    # Do not guess systemd quoting/escaping of paths with spaces.
                    if any(ch in raw for ch in ('"', "'", "\\")):
                        continue
                    for p in raw.split():
                        if overlap(query, p):
                            # Requiring a parent does not imply requiring its child mount.
                            kind = rel if mounts.within(query, p) else "ancestor_reference"
                            add(query, kind, name, path=p, evidence=prop)
            for c in inventory:
                check()
                name = c["name"]
                inputs = [b for b in c["binds"] if overlap(query, b["source"])]
                for b in inputs:
                    add(query, "declared_bind", name, path=b["source"], destination=b["target"],
                        readonly=b["readonly"], state=c["state"], evidence="docker")
                for field in ("directory", "files"):
                    for p in c.get(field, "").split(","):
                        if overlap(query, p):
                            add(query, "configuration_reference", name, path=p, evidence="compose_label")
                for view in views.get(name, []):
                    if not view["type"].startswith(("fuse", "nfs")):
                        continue
                    matches, status = mounts.host_matches(host, view, set(), resolve=True)
                    if status != "matched":
                        continue
                    origin = matches[0]
                    if overlap(query, origin):
                        add(query, "observed_mount", name, path=origin, destination=view["target"],
                            readonly=view["readonly"], evidence="mountinfo")
                    # Propagated views are possible producer evidence, not proof.
                    if not view["type"].startswith("fuse"):
                        continue
                    for output in c["binds"]:
                        if (output in inputs or output["readonly"] or
                                output.get("propagation") not in ("shared", "rshared") or
                                not canonical(view["target"]) or not canonical(output["target"]) or
                                not canonical(output["source"]) or
                                not mounts.within(output["target"], view["target"])):
                            continue
                        suffix = posixpath.relpath(view["target"], output["target"])
                        expected = posixpath.normpath(posixpath.join(output["source"], suffix))
                        if expected != origin or not inputs:
                            continue
                        for consumer in inventory:
                            if consumer["name"] == name:
                                continue
                            for bind in consumer["binds"]:
                                if canonical(bind["source"]) and mounts.within(origin, bind["source"]):
                                    add(query, "inferred_via_shared_view", consumer["name"],
                                        path=bind["source"], destination=bind["target"], via=name,
                                        view=origin, state=consumer["state"], readonly=bind["readonly"],
                                        evidence="declared_binds+matched_fuse+shared_propagation")
    except OverflowError:
        return edges, True
    # Ancestor context must never displace a relevant dependency.
    room = 512 - len(edges)
    return edges + context[:room], context_limited or len(context) > room


def relationships(session, scope):
    if not scope["targets"] or not all(canonical(p) for p in scope["targets"]):
        raise ValueError
    issues = []
    coverage = dict(relation="coverage", containers="named" if scope["containers"] else "all_listed",
                    units="named" if scope["units"] else "loaded_services_and_timers",
                    uninspected=["application_settings", "scripts", "unloaded_units", "symlinks", "payload_use",
                                 "quoted_or_escaped_requires_mounts_for"])

    def observe(label, fn):
        try:
            rows, errors = fn()
            issues.extend(dict(item, evidence=label) for item in errors)
            coverage[label + "_complete"] = not errors
            return rows
        except Exception as exc:
            issues.append(dict(target=label, reason=reason(exc)))
            coverage[label + "_complete"] = False
            return []

    inventory = observe("docker", lambda: containers.inventory(session, scope))
    host = observe("host_mounts", lambda: (mounts.host_table(session), []))
    units = observe("systemd", lambda: native.unit_details(session, scope))
    views = {}
    skipped = 0
    for c in inventory:
        if not c["pid"]:
            skipped += 1
            continue
        try:
            session.check()
            # Only destinations and nested special mounts; no root filesystem scan.
            views[c["name"]] = [r for r in containers.namespaces(session, c)
                                if any(mounts.within(d, r["target"]) for d in c["destinations"])]
        except Exception as exc:
            issues.append(dict(target=c["name"], reason=reason(exc), evidence="namespace"))
    coverage.update(container_count=len(inventory), namespace_count=len(views),
                    nonrunning_namespaces=skipped, unit_count=len(units),
                    namespaces_complete=coverage["docker_complete"] and len(views) + skipped == len(inventory))
    try:
        edges, limited = analyze(scope["targets"], inventory, host, views, units, session.check)
    except TimeoutError:
        issues.append(dict(target="relationships", reason="timeout"))
        edges, limited = [], False
    if limited:
        issues.append(dict(target="relationships", reason="truncated"))
    return [coverage] + edges, issues
