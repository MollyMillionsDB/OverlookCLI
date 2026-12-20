import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from overlook import discover
from overlook.api import plan
from overlook.collectors.containers import FORMAT, FIELDS
from overlook.core import Failure, Session, encode
from overlook.render import render
from overlook.__main__ import main

HOST = ("1 0 0:1 / /mnt/example rw shared:1 - autofs none rw,password=CANARY\n"
        "2 1 0:2 / /mnt/example rw - fuse.reader reader rw\n"
        "3 0 0:3 / /mnt/other rw - nfs4 host:/volume rw\n")
VIEW = "4 0 0:2 /sub /data ro - fuse.reader reader ro\n"


def docker(pid=12, health=None):
    data = dict(id="abc", name="/example-app", image="example:1", state="running",
                pid=pid, started="now", restarts=0, policy="no", ports={},
                project="example", service="app")
    return "\t".join([encode(data.get(k)) for k in FIELDS] +
                     [encode(health), '"bridge" ', '"/data" ', '"/mnt/example" "/data" false "rprivate" ', '"cache" "/cache" true ', "END"]) + "\n"


def runtime(*args):
    if args[0] == "systemctl":
        return "Id=example.service\nActiveState=active\nLoadState=loaded\nEnvironment=CANARY\n"
    return docker() if FORMAT in args else "abc 12 now\n"


class Discovery(unittest.TestCase):
    def request(self, view=VIEW, host=HOST, run=runtime):
        with patch("overlook.collectors.mounts.read", side_effect=[host, view]), \
                patch.object(Session, "run", side_effect=run) as calls:
            result = discover(profile="deployment", directory="profiles/examples")
        self.calls = calls.call_args_list
        return result

    def test_namespace_and_reuse(self):
        report = self.request()
        self.assertEqual(report["collection"], "complete")
        row = report["results"]["docker"]["data"][0]
        self.assertEqual(row["volumes"], [dict(name="cache", target="/cache", readonly=False)])
        from overlook.collectors.infrastructure import container_links
        self.assertIn(dict(kind="volume", resource="cache", container="example-app",
                           destination="/cache", readonly=False), list(container_links(row)))
        self.assertEqual(sum(FORMAT in c.args for c in self.calls), 1)
        rows = report["results"]["mounts"]["data"]
        self.assertEqual([x["type"] for x in rows], ["autofs", "fuse.reader", "fuse.reader"])
        self.assertEqual(rows[-1]["host_candidates"], ["/mnt/example"])
        self.assertTrue(rows[-1]["readonly"])
        self.assertFalse(rows[0]["readonly"])
        self.assertEqual(rows[-1]["root"], "/sub")
        self.assertNotIn("health", report["results"]["docker"]["data"][0])
        self.assertEqual(report["results"]["docker"]["data"][0]["restarts"], 0)
        self.assertEqual(report["results"]["docker"]["data"][0]["binds"],
                         [{"source": "/mnt/example", "target": "/data", "readonly": True, "propagation": "rprivate"}])

    def test_nested_producer(self):
        child = VIEW.replace("/data", "/data/reader")
        stale = VIEW.replace("/data", "/data/stale").replace("0:2", "0:9")
        other = VIEW.replace("/data", "/database/unrelated")
        report = self.request(VIEW + child + stale + other)
        rows = report["results"]["mounts"]["data"]
        self.assertEqual([r["target"] for r in rows[2:]], ["/data", "/data/reader", "/data/stale"])
        self.assertEqual(rows[-2]["host_candidates"], ["/mnt/example"])
        self.assertEqual(rows[-1]["host_candidates"], [])
        human = render(report, None)
        self.assertIn("example-app:/data/reader", human)
        self.assertIn("restarts=0", human)
        self.assertNotIn("scope=", human)

    def test_wrong_device(self):
        rows = self.request(VIEW.replace("0:2", "0:9"))["results"]["mounts"]["data"]
        self.assertEqual(rows[-1]["host_candidates"], [])

    def test_nfs_shared_device_sibling_collision(self):
        host = ("1 0 0:3 / /mnt/example rw - nfs4 host:/volume rw\n"
                "2 0 0:3 / /mnt/sibling rw - nfs4 host:/volume-old rw\n"
                "3 0 0:3 / /mnt/other rw - nfs4 other:/volume rw\n")
        view = "4 0 0:3 / /data ro - nfs4 host:/volume/nested rw\n"
        with patch("overlook.collectors.mounts.read", side_effect=[host, view]), \
                patch.object(Session, "run", side_effect=runtime):
            row = discover(["mounts"], containers=["example-app"])["results"]["mounts"]["data"][-1]
        self.assertEqual(row["host_candidates"], ["/mnt/example"])
        self.assertEqual(row["host_match"], "matched")

    def test_nfs_ambiguous_scoped_and_unknown(self):
        from overlook.collectors.mounts import host_matches
        base = dict(device="0:4", type="nfs4", root="/", source="[::1]:/export")
        host = [dict(base, target="/mnt/a"), dict(base, target="/mnt/b")]
        view = dict(base, target="/data", source="[::1]:/export/sub")
        self.assertEqual(host_matches(host, view, set()), (["/mnt/a", "/mnt/b"], "ambiguous"))
        self.assertEqual(host_matches(host, view, {"/mnt/b"}), (["/mnt/b"], "matched"))
        self.assertEqual(host_matches(host, view, {"/unobserved"}), ([], "unmatched"))
        self.assertEqual(host_matches(host, dict(view, source=None), set()), ([], "unknown"))
        self.assertEqual(host_matches(host, dict(view, source="[::1]:/export2"), set()), ([], "unmatched"))

    def test_local_root_and_type_collision(self):
        from overlook.collectors.mounts import host_matches
        base = dict(device="0:5", type="fuse.reader")
        host = [dict(base, target="/mnt/a", root="/view"),
                dict(base, target="/mnt/b", root="/view-old"),
                dict(base, target="/mnt/c", root="/view", type="tmpfs")]
        row = dict(base, target="/data", root="/view/sub")
        self.assertEqual(host_matches(host, row, set()), (["/mnt/a"], "matched"))
        self.assertEqual(host_matches(host + [host[0]], row, set()),
                         (["/mnt/a", "/mnt/a"], "ambiguous"))

    def test_wrong_root_type_and_mode(self):
        row = self.request(VIEW.replace("/sub", "/bad").replace(" ro ", " rw ")
                           .replace("fuse.reader", "tmpfs"))["results"]["mounts"]["data"][-1]
        self.assertEqual((row["root"], row["type"], row["readonly"]), ("/bad", "tmpfs", False))

    def test_absence(self):
        rows = self.request(VIEW.replace("/data", "/other"),
                            HOST.replace("/mnt/example", "/different"))["results"]["mounts"]["data"]
        self.assertEqual([r["present"] for r in rows], [False, False])

    def test_pid_change(self):
        report = self.request(run=lambda *a: runtime(*a).replace("abc 12 now", "abc 13 now"))
        self.assertEqual(report["collection"], "partial")
        result = report["results"]["mounts"]
        self.assertEqual(result["diagnostics"][0]["reason"], "changed")
        self.assertEqual(len(result["data"]), 2)

    def test_stopped(self):
        result = self.request(run=lambda *a: docker(0))["results"]["mounts"]
        self.assertEqual(result["diagnostics"][0]["reason"], "stopped")

    def test_denial(self):
        report = self.request(run=PermissionError("CANARY"))
        self.assertEqual(report["collection"], "partial")
        self.assertEqual(report["results"]["docker"]["status"], "denied")
        self.assertNotIn("CANARY", encode(report))

    def test_bad_namespace(self):
        self.assertEqual(self.request("bad")["collection"], "partial")

    def test_renderers_and_secrets(self):
        report = self.request()
        for style in ("human", "json", "agent", "markdown"):
            text = render(report, style)
            self.assertNotIn("CANARY", text)
            self.assertIn("example-app", text)
        self.assertEqual(json.loads(render(report, "json")), report)
        for field in (".Env", ".Log", ".Cmd", ".Args", ".State.Error"):
            self.assertNotIn(field, FORMAT)

    def test_unhealthy_observation_succeeds(self):
        with patch.object(Session, "run", return_value=docker(health="unhealthy")):
            result = discover(["docker"], containers=["app"])
        self.assertEqual(result["collection"], "complete")
        self.assertEqual(result["results"]["docker"]["data"][0]["health"], "unhealthy")

    def test_empty(self):
        with patch.object(Session, "run", return_value=""):
            result = discover(["docker"])
        self.assertEqual(result["results"]["docker"]["data"], [])
        self.assertEqual(result["collection"], "complete")

    def test_failure_codes(self):
        for exc, code in [(TimeoutError(), "timeout"), (FileNotFoundError(), "unavailable"),
                          (Failure("truncated"), "truncated"), (ValueError(), "error")]:
            with patch.object(Session, "run", side_effect=exc):
                report = discover(["docker", "compose"])
            self.assertEqual(report["collection"], "failed")
            self.assertEqual(report["results"]["compose"]["status"], code)

    def test_invalid_profiles(self):
        with tempfile.TemporaryDirectory() as directory:
            for body in ('{"version":1,"collectors":{"docker":{"exec":"bad"}}}',
                         '{"version":1,"collectors":{"docker":{"containers":[]}}}',
                         '{"version":1,"version":1}', '[]'):
                Path(directory, "bad.json").write_text(body)
                with self.assertRaises(ValueError):
                    plan(profile="bad", directory=directory)

    def test_invalid_selectors(self):
        for params in (dict(profile="../outside"), dict(containers=["--help"]),
                       dict(containers=["$(bad)"]), dict(units=["*"]), dict(targets=["relative"])):
            with self.assertRaises(ValueError):
                plan(["docker", "mounts", "systemd"], **params)

    def test_merge(self):
        keys, scope = plan(["docker"], ["deployment"] * 2, "profiles/examples",
                           containers=["app", "example-app"])
        self.assertEqual(len(keys), 4)
        self.assertEqual(scope["containers"], {"app", "example-app"})

    def test_pipeline(self):
        with patch("sys.stdin", io.TextIOWrapper(io.BytesIO(b"app\n"))), \
                patch("sys.stdout", new_callable=io.StringIO) as out, \
                patch.object(Session, "run", return_value=docker()):
            self.assertEqual(main(["-dj", "--containers-from", "-"]), 0)
            raw = out.getvalue()
        with patch("sys.stdin", io.TextIOWrapper(io.BytesIO(raw.encode()))), \
                patch("sys.stdout", new_callable=io.StringIO) as out:
            self.assertEqual(main(["render", "-a"]), 0)
            self.assertIn("example-app", out.getvalue())

    def test_expired_budget(self):
        session = Session()
        session.end = 0
        with self.assertRaises(TimeoutError):
            session.check()

    @unittest.skipUnless(sys.platform == "linux", "Linux subprocess adapter")
    def test_capture(self):
        self.assertEqual(Session().run(sys.executable, "-c", "print(42)"), "42\n")
        with self.assertRaisesRegex(Failure, "truncated"):
            Session().run(sys.executable, "-c", "print('x'*300000)")
        session = Session()
        session.end -= 14.8
        with self.assertRaises(TimeoutError):
            session.run(sys.executable, "-c", "import time; time.sleep(2)")
