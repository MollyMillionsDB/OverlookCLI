import os
import platform
import shutil
from ..core import BIN, Failure, read, reason


def host(session, scope):
    if platform.system() != "Linux":
        raise Failure("unavailable")
    memory = dict(line.split(":", 1) for line in read("/proc/meminfo").splitlines())
    data = dict(kernel=platform.release(), arch=platform.machine(),
                uptime_s=int(float(read("/proc/uptime").split()[0])),
                memory_kib=int(memory["MemTotal"].split()[0]),
                available_kib=int(memory["MemAvailable"].split()[0]))
    if os.cpu_count():
        data["cpus"] = os.cpu_count()
    try:
        for line in read("/etc/os-release").splitlines():
            if line.startswith("PRETTY_NAME="):
                data["os"] = line.partition("=")[2].strip('"')
    except OSError as exc:
        return [data], [{"target": "os", "reason": reason(exc)}]
    return [data], []


def capabilities(session, scope):
    rows, errors = [], []
    for name in ("docker", "systemctl", "findmnt", "python3"):
        row = dict(tool=name, installed=bool(shutil.which(name, path=BIN)))
        if row["installed"]:
            try:
                row["version"] = session.run(name, "--version").splitlines()[0][:120]
            except Exception as exc:
                errors.append(dict(target=name, reason=reason(exc)))
        rows.append(row)
    if hasattr(os, "geteuid"):
        rows.append(dict(euid=os.geteuid()))
    return rows, errors


PROPS = ("Id", "LoadState", "ActiveState", "SubState", "Result", "Restart",
         "NRestarts", "UnitFileState", "Requires", "After", "Triggers",
         "LastTriggerUSec", "NextElapseUSecRealtime", "ExecMainStatus",
         "RequiresMountsFor", "WantsMountsFor", "Wants", "BindsTo", "Type")


def unit_inventory(session):
    def collect():
        output = session.run("systemctl", "list-units", "--type=service,timer",
                             "--all", "--plain", "--no-legend", "--no-pager")
        rows = []
        for line in output.splitlines():
            if not line.strip():
                continue
            p = line.split()
            if len(p) < 4 or not p[0].endswith((".service", ".timer")):
                raise ValueError
            rows.append(dict(Id=p[0], LoadState=p[1], ActiveState=p[2], SubState=p[3]))
        return rows
    return session.once("unit-inventory", collect)


def _show(session, units):
    raw = session.run("systemctl", "show", "--property=" + ",".join(PROPS),
                      "--no-pager", "--", *units)
    rows = []
    for block in raw.strip().split("\n\n"):
        row = {k: v for k, _, v in (x.partition("=") for x in block.splitlines())
               if k in PROPS and v}
        if "LoadState" not in row or "Id" not in row:
            raise ValueError
        rows.append(row)
    return rows


def unit_details(session, scope):
    units = sorted(scope["units"])
    broad = not units
    if broad:
        units = sorted({row["Id"] for row in unit_inventory(session)})
    return session.once(("unit-details", tuple(units), broad),
                        lambda: _details(session, units, broad))


def _details(session, units, broad):
    rows, errors = [], []
    size = 16 if broad else 1
    pending = []
    offset = 0
    while pending or offset < len(units):
        try:
            session.check()
        except TimeoutError:
            remaining = len(units) - offset + sum(map(len, pending))
            errors.append(dict(target="unit-inventory", reason="timeout", remaining=remaining))
            break
        if pending:
            batch = pending.pop()
        else:
            batch = units[offset:offset + size]
            offset += len(batch)
        try:
            observed = _show(session, batch)
            if not broad and len(observed) == 1:
                rows.append(dict(requested=batch[0], **observed[0]))
            else:
                by_id = {row["Id"]: row for row in observed}
                for unit in batch:
                    if unit in by_id:
                        rows.append(dict(requested=unit, **by_id[unit]))
                    else:
                        errors.append(dict(target=unit, reason="changed"))
        except Exception as exc:
            if reason(exc) == "truncated" and len(batch) > 1:
                # Retry oversized responses in smaller groups, keeping inventory order.
                mid = len(batch) // 2
                pending.extend((batch[mid:], batch[:mid]))
            else:
                errors.extend(dict(target=unit, reason=reason(exc)) for unit in batch)
    return rows, errors


def systemd(session, scope):
    if not scope["units"]:
        return unit_inventory(session), []
    return unit_details(session, scope)
