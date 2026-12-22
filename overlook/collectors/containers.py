"""Inspect only approved fields. Health logs, commands and env are never requested."""
import json
from ..core import Failure, reason

FIELDS = {
    "id": ".Id", "name": ".Name", "image": ".Config.Image",
    "state": ".State.Status", "pid": ".State.Pid", "started": ".State.StartedAt",
    "restarts": ".RestartCount", "policy": ".HostConfig.RestartPolicy.Name",
    "ports": ".NetworkSettings.Ports",
}
for key, label in (("project", "project"), ("service", "service"),
                   ("directory", "project.working_dir"), ("files", "project.config_files")):
    FIELDS[key] = 'index .Config.Labels "com.docker.compose.' + label + '"'

FORMAT = "\t".join(["{{json " + (f"({v})" if v.startswith("index") else v) + "}}"
                    for v in FIELDS.values()] + [
    '{{with index .State "Health"}}{{json .Status}}{{else}}{{with index .Config "Healthcheck"}}{{with .Test}}{{if eq (index . 0) "NONE"}}{"check":"disabled"}{{else}}{"check":"configured"}{{end}}{{else}}null{{end}}{{else}}{"check":"absent"}{{end}}{{end}}',
    "{{range $n, $_ := .NetworkSettings.Networks}}{{json $n}} {{end}}",
    "{{range .Mounts}}{{json .Destination}} {{end}}",
    '{{range .Mounts}}{{if eq .Type "bind"}}{{json .Source}} {{json .Destination}} {{json .RW}} {{json .Propagation}} {{end}}{{end}}',
    '{{range .Mounts}}{{if eq .Type "volume"}}{{json .Name}} {{json .Destination}} {{json .RW}} {{end}}{{end}}',
    "END"])
IDENTITY = "{{.Id}} {{.State.Pid}} {{.State.StartedAt}}"


def strings(raw):
    decoder = json.JSONDecoder()
    while raw.strip():
        raw = raw.lstrip()
        item, end = decoder.raw_decode(raw)
        yield item
        raw = raw[end:]


def inspect(session, name):
    raw = session.run("docker", "inspect", "--type", "container", "--format", FORMAT, name)
    parts = raw.rstrip("\r\n").split("\t")
    if parts.pop() != "END" or len(parts) != len(FIELDS) + 5:
        raise ValueError
    row = {key: json.loads(value) for key, value in zip(FIELDS, parts)}
    fields = list(strings(parts.pop()))
    if len(fields) % 3:
        raise ValueError
    volumes = []
    for volume, target, writable in zip(*(fields[i::3] for i in range(3))):
        if (not isinstance(volume, str) or not volume or "/" in volume
                or not isinstance(target, str) or not target.startswith("/")
                or type(writable) is not bool):
            raise ValueError
        volumes.append(dict(name=volume, target=target, readonly=not writable))
    if volumes:
        row["volumes"] = volumes
    health = json.loads(parts[-4])
    if isinstance(health, dict):
        if health.get("check") not in ("configured", "absent", "disabled"):
            raise ValueError
        row["healthcheck"] = health["check"]
        health = None
    row.update(health=health, networks=list(strings(parts[-3])),
               destinations=list(strings(parts[-2])))
    bind_fields = list(strings(parts[-1]))
    if len(bind_fields) % 4:
        raise ValueError
    binds = []
    for source, target, writable, propagation in zip(*(bind_fields[i::4] for i in range(4))):
        if (not isinstance(source, str) or not source.startswith("/")
                or not isinstance(target, str) or not target.startswith("/")
                or type(writable) is not bool or not isinstance(propagation, str)):
            raise ValueError
        bind = dict(source=source, target=target, readonly=not writable)
        if propagation in ("private", "rprivate", "shared", "rshared", "slave", "rslave"):
            bind["propagation"] = propagation
        binds.append(bind)
    row["binds"] = binds
    if (any(not isinstance(row[k], str) or not row[k].strip() for k in ("id", "name", "state"))
            or not row["name"].lstrip("/")
            or type(row["pid"]) is not int or row["pid"] < 0
            or type(row["restarts"]) is not int or row["restarts"] < 0
            or (health is not None and not isinstance(health, str))
            or any(not isinstance(v, str) for v in row["networks"] + row["destinations"])):
        raise ValueError
    row["name"] = row["name"].lstrip("/")
    return {k: v for k, v in row.items() if v is not None and v != ""}


def inventory(session, scope):
    def collect():
        names = sorted(scope["containers"])
        errors, rows = [], []
        if not names:
            names = session.run("docker", "ps", "-a", "--format", "{{.Names}}").splitlines()
        if len(names) > 64:
            errors.append(dict(target="inventory", reason="truncated"))
        seen = {}
        for name in names[:64]:
            try:
                row = inspect(session, name)
                previous = seen.get(row["id"])
                if previous is None:
                    seen[row["id"]] = row
                    rows.append(row)
                elif previous != row:
                    errors.append(dict(target=name, reason="changed"))
            except Exception as exc:
                errors.append(dict(target=name, reason=reason(exc)))
        return rows, errors
    return session.once("inventory", collect)


def compose(session, scope):
    rows, errors = inventory(session, scope)
    return [{k: row[k] for k in ("name", "project", "service", "directory", "files")
             if k in row} for row in rows if row.get("project")], errors


def namespaces(session, row):
    return session.once(("namespace", row["id"], row["pid"]), lambda: _namespace(session, row))


def _namespace(session, row):
    pid = row["pid"]
    if not pid:
        raise Failure("stopped")
    from .mounts import table
    data = table(f"/proc/{pid}/mountinfo")
    current = session.run("docker", "inspect", "--type", "container", "--format",
                          IDENTITY, row["name"]).strip()
    if current != f"{row['id']} {pid} {row['started']}":
        raise Failure("changed")
    return data
