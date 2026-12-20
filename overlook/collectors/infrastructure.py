"""Read local structure without contacting application endpoints."""
import json
import re
from . import native, containers, mounts
from ..core import read, reason


def devices(session, scope):
    def collect():
        raw = session.run("lsblk", "--json", "--list", "--bytes",
                          "--output", "KNAME,TYPE,SIZE,RO")
        return [dict(name=r["kname"], type=r["type"], bytes=int(r["size"]),
                     readonly=r["ro"]) for r in json.loads(raw)["blockdevices"]]
    return session.once("devices", collect), []


def interfaces(session, scope):
    rows = []
    for r in json.loads(session.run("ip", "-j", "address", "show")):
        addresses = [a["local"]+"/"+str(a["prefixlen"]) for a in r["addr_info"]
                     if a["family"] in ("inet", "inet6")]
        rows.append(dict(name=r["ifname"], state=r["operstate"], addresses=addresses))
    return rows, []


def listeners(session, scope):
    rows = []
    raw = session.run("ss", "-H", "-lntu")
    for line in raw.splitlines():
        proto, state, _, _, local, *_ = line.split()
        host, port = local.rsplit(":", 1)
        if proto not in ("tcp", "udp") or not 0 <= int(port) <= 65535:
            raise ValueError
        rows.append(dict(protocol=proto, state=state, address=host.strip("[]"), port=int(port)))
    return rows, []


def usage(session, scope):
    rows = []
    raw = session.run("docker", "stats", "--no-stream", "--no-trunc",
                      "--format", "{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}")
    for line in raw.splitlines():
        name, cpu, memory = line.split("\t")
        rows.append(dict(name=name, cpu=cpu, memory=memory))
    return rows, []


def container_links(row):
    name = row["name"]
    if row.get("project"):
        yield dict(kind="project", resource=row["project"], container=name)
    for network in row.get("networks", []):
        yield dict(kind="network", resource=network, container=name)
    for volume in row.get("volumes", []):
        yield dict(kind="volume", resource=volume["name"], container=name,
                   destination=volume["target"], readonly=volume["readonly"])
    for bind in row.get("binds", []):
        yield dict(kind="bind", resource=bind["source"], container=name,
                   destination=bind["target"], readonly=bind["readonly"])
    for internal, bindings in (row.get("ports") or {}).items():
        for binding in bindings or []:
            yield dict(kind="published", resource=internal, container=name,
                       address=binding["HostIp"], port=int(binding["HostPort"]))


def connections(session, scope):
    rows, issues = [], []
    for label, fn in (("docker", containers.inventory), ("systemd", native.unit_details)):
        try:
            records, errors = fn(session, scope)
            issues.extend(dict(e, evidence=label) for e in errors)
            for record in records:
                if label == "docker":
                    rows.extend(container_links(record))
                else:
                    for prop in ("Requires", "Wants", "BindsTo", "After", "Triggers"):
                        for other in record.get(prop, "").split():
                            if other.endswith((".service", ".timer", ".mount")):
                                rows.append(dict(kind=prop, unit=record["Id"], resource=other))
        except Exception as exc:
            issues.append(dict(target=label, reason=reason(exc)))
    return rows, issues


def file_units(session):
    output = session.run("systemctl", "list-unit-files", "--type=service,timer",
                         "--no-legend", "--no-pager", "--plain")
    return {line.split()[0] for line in output.splitlines() if line.strip()}


def loaded(session):
    raw = session.run("systemctl", "list-units", "--type=service,timer",
                      "--all", "--output=json", "--no-pager")
    return {r["unit"] for r in json.loads(raw)}


def native_mounts(session):
    raw = session.run("findmnt", "--kernel", "--list", "--json", "--output", "TARGET")
    return {r["target"] for r in json.loads(raw)["filesystems"]}


def audit(session, scope):
    """Compare native reference sets with the regular discovery paths in this session."""
    rows, issues = [], []
    jobs = [
        ("containers", lambda: set(session.run("docker", "container", "ls", "-aq", "--no-trunc").split()),
         lambda: containers.inventory(session, scope), "id"),
        ("loaded_units", lambda: loaded(session),
         lambda: native.unit_details(session, scope), "Id"),
        ("mount_targets", lambda: native_mounts(session),
         lambda: (mounts.host_table(session), []), "target"),
        ("block_devices", lambda: {line.split()[-1] for line in
         read("/proc/partitions").splitlines() if re.match(r"^\s*\d", line)},
         lambda: devices(session, scope), "name"),
    ]
    for domain, independent, discover, key in jobs:
        try:
            expected = independent()
            items, errors = discover()
            seen = {item[key] for item in items}
            missing, extra = sorted(expected-seen), sorted(seen-expected)
            state = "partial" if errors else "different" if missing or extra else "matched"
            rows.append(dict(domain=domain, reference=len(expected), observed=len(seen),
                             assessment=state, missing_count=len(missing), extra_count=len(extra),
                             missing=missing[:32], extra=extra[:32]))
            issues.extend(dict(e, evidence=domain) for e in errors)
        except Exception as exc:
            rows.append(dict(domain=domain, assessment="unknown"))
            issues.append(dict(target=domain, reason=reason(exc)))
    try:
        # Installed files can include aliases, disabled units and templates.
        files = file_units(session)
        ids = {x["Id"] for x in native.unit_inventory(session)}
        rows.append(dict(domain="unit_files", reference=len(files), outside_loaded=len(files-ids),
                         assessment="context"))
    except Exception as exc:
        issues.append(dict(target="unit_files", reason=reason(exc)))
    return rows, issues
