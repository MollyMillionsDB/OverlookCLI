"""Reconcile local NFS declarations and observations without accessing targets."""
import posixpath
import re

from ..core import read, reason
from .mounts import host_table, nfs_source, unescape
from .relationships import mount_unit

NFS = ("nfs", "nfs4")


def valid(path):
    return (path.startswith("/") and not path.startswith("//") and path.isprintable()
            and len(path) <= 512 and posixpath.normpath(path) == path)


def source(value):
    return nfs_source(value) if not re.search(r"[@?=#]|://", value) else None


def declarations(raw):
    result, incomplete = {}, False
    for line in raw.split("\n"):
        line = line.strip(" \t")
        if not line or line.startswith("#"):
            continue
        fields = re.split("[ \t]+", line)
        if len(fields) < 4:
            incomplete = True
            continue
        if fields[2] not in NFS:
            continue
        path = unescape(fields[1]).rstrip("/") or "/"
        if not valid(path):
            incomplete = True
            continue
        opts = set(fields[3].split(","))
        policy = ("on-demand" if "x-systemd.automount" in opts else
                  "manual" if "noauto" in opts else "optional" if "nofail" in opts else "required")
        identity = source(unescape(fields[0]))
        if path in result or not identity:
            policy, identity, incomplete = "unknown", None, True
        result[path] = policy, identity
    return result, incomplete


def units(session):
    # Inspect loaded mounts and explicitly enabled units. Never export options or What.
    names = set()
    for command, args in (("list-units", ("--all", "--plain")), ("list-unit-files", ())):
        raw = session.run("systemctl", command, "--type=mount,automount", "--full",
                          "--no-pager", "--no-legend", *args)
        for line in raw.splitlines():
            if line.strip():
                fields = line.split()
                # Filter locally. An empty set of enabled files is normal on
                # hosts where every NFS unit is generated from fstab.
                if command == "list-unit-files":
                    if len(fields) < 2:
                        raise ValueError()
                    if fields[1] not in ("enabled", "enabled-runtime"):
                        continue
                name = fields[0]
                if not re.fullmatch(r"[a-zA-Z0-9_:.\\-]{1,250}\.(auto)?mount", name):
                    raise ValueError()
                names.add(name)
    # An enabled automount can own a static, currently unloaded mount.
    names.update({n[:-10]+".mount" for n in names if n.endswith(".automount")})
    if len(names) > 512:
        raise ValueError()
    props = "Id,ActiveState,Where,What,Type,UnitFileState"
    records = {}
    ordered = sorted(names)
    for i in range(0, len(ordered), 64):
        raw = session.run("systemctl", "show", "--property="+props, "--no-pager",
                          "--", *ordered[i:i+64])
        for block in raw.strip().split("\n\n"):
            fields = dict(line.split("=", 1) for line in block.splitlines() if "=" in line)
            if fields.get("Id") not in names or not fields.get("ActiveState"):
                raise ValueError()
            records[fields["Id"]] = fields
    if set(records) != names:
        raise ValueError()
    return records


def shares(session, scope):
    errors, declared, records, table = [], {}, {}, None
    try:
        declared, partial = declarations(read("/etc/fstab"))
        if partial:
            errors.append(dict(target="fstab", reason="invalid"))
    except Exception as exc:
        errors.append(dict(target="fstab", reason=reason(exc)))
    try:
        records = units(session)
    except Exception as exc:
        errors.append(dict(target="mount units", reason=reason(exc)))
    try:
        table = host_table(session)
    except Exception as exc:
        errors.append(dict(target="mountinfo", reason=reason(exc)))

    targets = set(declared)
    for name, unit in records.items():
        path = unit.get("Where", "")
        if (unit.get("Type") not in NFS and not (unit.get("Type") in ("", "auto", None)
                and source(unit.get("What", "")))) or not valid(path) or name != mount_unit(path):
            continue
        auto = records.get(name[:-6]+".automount", {})
        if (auto.get("UnitFileState") in ("enabled", "enabled-runtime") or
                auto.get("ActiveState") in ("active", "failed")):
            declared.setdefault(path, ("on-demand", source(unit.get("What", ""))))
            targets.add(path)
        if unit.get("ActiveState") == "failed" or unit.get("UnitFileState") in ("enabled", "enabled-runtime"):
            targets.add(path)
        if unit.get("UnitFileState") in ("enabled", "enabled-runtime"):
            declared.setdefault(path, ("required", source(unit.get("What", ""))))
    targets.update(r["target"] for r in table or [] if r["type"] in NFS and valid(r["target"]))
    rows = []
    for path in sorted(targets):
        if scope["targets"] and path not in scope["targets"]:
            continue
        name = mount_unit(path)
        mount = records.get(name, {})
        auto = records.get(name[:-6]+".automount", {})
        policy, expected = declared.get(path, ("observed", None))
        if policy != "unknown" and (auto.get("UnitFileState") in ("enabled", "enabled-runtime")
                                    or auto.get("ActiveState") == "active"):
            policy = "on-demand"
        layers = [r for r in table or [] if r["target"] == path]
        actual = [r for r in layers if r["type"] != "autofs"]
        active = len(actual) == 1 and actual[0]["type"] in NFS
        row = dict(target=path, policy=policy)
        if "failed" in (mount.get("ActiveState"), auto.get("ActiveState")):
            state = "failed"
        elif table is None or policy == "unknown" or len(actual) > 1:
            state = "unknown"
        elif active:
            observed = source(actual[0].get("source", ""))
            if not observed or (path in declared and not expected):
                state = "unknown"
            elif expected and observed != expected:
                state = "different"
            else:
                state = "mounted"
                row.update(device=actual[0]["device"], root=actual[0]["root"],
                           source=actual[0]["source"], readonly=actual[0]["readonly"])
        elif actual:
            state = "different"
        elif mount.get("ActiveState") in ("activating", "deactivating"):
            state = "changing"
        elif policy == "on-demand" and any(e["target"] == "mount units" for e in errors):
            state = "unknown"
        elif policy == "on-demand":
            state = "idle" if layers or auto.get("ActiveState") == "active" else "automount-off"
        elif policy == "required":
            state = "missing"
        elif policy in ("manual", "optional"):
            state = policy
        else:
            state = "unknown"
        rows.append(dict(row, state=state))
    return rows, errors
