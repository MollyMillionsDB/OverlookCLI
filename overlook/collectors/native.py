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
         "LastTriggerUSec", "NextElapseUSecRealtime", "ExecMainStatus")


def systemd(session, scope):
    units = sorted(scope["units"])
    if not units:
        output = session.run("systemctl", "list-units", "--type=service,timer",
                             "--all", "--plain", "--no-legend", "--no-pager")
        return [dict(Id=p[0], LoadState=p[1], ActiveState=p[2], SubState=p[3])
                for line in output.splitlines() if (p := line.split()) and len(p) >= 4], []
    rows, errors = [], []
    for unit in units:
        try:
            raw = session.run("systemctl", "show", "--property=" + ",".join(PROPS),
                              "--no-pager", "--", unit)
            row = {k: v for k, _, v in (x.partition("=") for x in raw.splitlines())
                   if k in PROPS and v}
            if "LoadState" not in row:
                raise ValueError
            rows.append(dict(requested=unit, **row))
        except Exception as exc:
            errors.append(dict(target=unit, reason=reason(exc)))
    return rows, errors
