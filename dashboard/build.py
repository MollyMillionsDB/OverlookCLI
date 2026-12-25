"""Build the offline development lab from verified dependencies and synthetic data."""
import hashlib
import json
import math
import sqlite3
from pathlib import Path
from .sample import project, record

ROOT = Path(__file__).parent


def asset(name, digest):
    data = Path(name).read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(name)
    return data.decode()


def fixture():
    containers = ["reader", "cinema", "sync", "notes", "notes-db", "transfer", "gateway"]
    checks = [dict(kind="container", name=name, state="running", restarts=int(i == 2),
                   assessment="healthy" if i in (1, 3, 4) else "running_unchecked")
              for i, name in enumerate(containers)]
    checks += [dict(kind="unit", name=name, assessment=state, last_result="success", substate=sub)
               for name, state, sub in [("reader.service", "active", "running"),
                                        ("audit.timer", "waiting", "waiting"),
                                        ("audit.service", "inactive", "dead")]]
    mounts = [dict(namespace=n, target=t, type=f, source=s, device=d, readonly=ro)
              for n, t, f, s, d, ro in [
                  ("host", "/archive", "nfs4", "store:/archive", "0:41", False),
                  ("host", "/books", "fuse", "reader", "0:55", True),
                  ("reader", "/input", "nfs4", "store:/archive", "0:41", True),
                  ("reader", "/views/books", "fuse", "reader", "0:55", True),
                  ("cinema", "/media", "fuse", "reader", "0:55", True),
                  ("sync", "/data", "nfs4", "store:/archive", "0:41", False),
                  ("notes", "/exports", "nfs4", "store:/archive", "0:41", False)]]
    edges = [dict(relation="coverage", containers="named", units="named", docker_complete=True,
                  systemd_complete=True, namespaces_complete=True, host_mounts_complete=True,
                  uninspected=["scripts", "application_settings", "unloaded_units"]),
             dict(query="/archive", path="/archive", subject="reader.service",
                  relation="required_mount", evidence="Requires"),
             dict(query="/archive", path="/books", subject="cinema", destination="/media",
                  relation="inferred_via_shared_view", view="/books", via="reader", readonly=True)]
    for mount in mounts[2:]:
        path = "/books" if mount["type"] == "fuse" else "/archive"
        for rel in ["observed_mount", "declared_bind"]:
            if mount["target"] == "/views/books" and rel == "declared_bind":
                continue
            edges.append(dict(query=path, path=path, subject=mount["namespace"], relation=rel,
                              destination=mount["target"], readonly=mount["readonly"]))
    data = dict(host=[dict(os="Linux", kernel="6.12", arch="x86_64", cpus=8, memory_kib=16777216)],
                docker=[dict(name=n, image="demo/"+n+":1", project=n.split("-")[0]) for n in containers],
                checks=checks, mounts=mounts, relationships=edges,
                monitors=[dict(name="Storage audit", last_health="healthy", age_s=18, max_age_s=180,
                               freshness="fresh", observed_count=0, unknown_count=0, stable_count=0,
                               delivery_status="current")])
    data.update(
        connections=[dict(kind="network", resource="gallery", container=n) for n in ("cinema","gateway")]
        + [dict(kind="published", resource="443/tcp", address="127.0.0.1", port=9443, container="gateway"),
           dict(kind="Triggers", resource="audit.service", unit="audit.timer")],
        devices=[dict(name="vda", type="disk", bytes=512*2**30, readonly=False)],
        interfaces=[dict(name="lan0", state="UP", addresses=["192.0.2.7/24"])],
        listeners=[dict(protocol="tcp", state="LISTEN", address="127.0.0.1", port=9443)],
        usage=[dict(name="cinema", cpu="1.5%", memory="12MiB / 4GiB")],
        audit=[dict(domain="containers", reference=7, observed=7, assessment="matched")])
    db = sqlite3.connect(":memory:")
    for i in range(61):
        data["host"][0].update(uptime_s=982000+i*60, available_kib=int(9e6+1e6*math.cos(i/7)))
        data["checks"] = checks + [dict(kind="pressure", name=r, sample="some",
                                       avg60=round((1+math.cos(i/4))*v, 2))
                                   for r, v in zip(["cpu", "memory", "io"], [1.7, .07, .3])]
        report = dict(schema_version=1, observed_at="2026-01-01T10:00:00Z",
                      results={k: dict(status="ok", data=v) for k, v in data.items()})
        sample = project(report)
        sample["at"] += i*60
        if not i:
            idle = 0
        idle += int(730+100*math.sin(i/4)+65*math.cos(i)-300*(i in [14, 43]))
        last = record(db, "atlas", sample, dict(ticks=[1000*i, idle], used=189*2**30, free=305*2**30, total=512*2**30))
    db.close()
    return last


def build(review=None, *, assembly=False, prototype=False):
    css = asset("bootstrap.min.css", "3c8f27e6009ccfd710a905e6dcf12d0ee3c6f2ac7da05b0572d3e0d12e736fc8")
    cy = asset("cytoscape.min.js", "14f26e42750a194e5f827e9498c628efc7d411e2a1274126b9ee4e6daffa7694")
    def read(name):
        return (ROOT / name).read_text(encoding="utf-8")
    html = read("lab.html").replace("/*style*/", css.split("/*# sourceMappingURL")[0]+read("lab.css"))
    chart = asset("chart.umd.js", "74401d738dd3e03ee5dfb3b6841210fe2c4ead8a960c4011ca4ba0b78a9fd8f3")
    code = chart.split("//# sourceMappingURL")[0] + "\n;" + cy + "\nconst fixture=" + json.dumps(fixture()).replace("<", "\\u003c") + ";\n"
    core = assembly and not prototype
    if core and review is not None:
        raise ValueError("Private snapshots belong in the isolated component lab")
    code += "const standalone=" + json.dumps(core) + ";\n"
    code += "const captured=" + json.dumps(review, allow_nan=False).replace("<", "\\u003c") + ";\n"
    code += read("sources.js")+read("components.js")+read("lab.js")
    if assembly:
        html = html.replace("</style>", read("assembly.css")+"</style>", 1)
        html = html.replace("<body>", '<body class="assembly">'+read("assembly.html"), 1)
        if core:
            html = html.replace("Search services & KB", "Search").replace(
                "Search services and knowledge", "Search services and infrastructure")
            code += "\n;" + read("lists.js") + "\n"
        html = html.replace("Overlook · Component lab", "Overlook · Home")
        code += "\n;" + read("assembly.js").replace("/*ridge*/", read("ridge.js")).replace("/*subscriptions*/", read("feeds.js") if core else "")
    return html.replace("/*code*/", code)


if __name__ == "__main__":
    Path("Overlook-Lab.html").write_text(build(), encoding="utf-8")
    Path("Overlook-Compare.html").write_text(build(assembly=True), encoding="utf-8")
