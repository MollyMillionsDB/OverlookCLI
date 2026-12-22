"""Independent, synthetic cases for the D1-D4 discovery pass."""
import json
import unittest
from unittest.mock import patch

from dashboard.live import State
from overlook import discover
from overlook.collectors import mounts
from overlook.collectors.relationships import analyze
from overlook.core import Session
from overlook.render import render
from tests.test_discovery import docker


class DiscoveryPass(unittest.TestCase):
    def collect(self, samples):
        with patch.object(Session, "run", side_effect=lambda *args: samples[args[-1]]), \
                patch("overlook.collectors.native.unit_details", return_value=([], [])), \
                patch("overlook.collectors.checks.pressure", return_value=[]):
            return discover(["docker", "checks"], containers=list(samples))

    def test_bad_rows_do_not_hide_neighbours(self):
        for bad in ("null", '""', "false", "{}", "[]"):
            with self.subTest(state=bad):
                report = self.collect({"bad": docker().replace('"running"', bad), "good": docker()})
                for group in ("docker", "checks"):
                    result = report["results"][group]
                    self.assertEqual(result["status"], "partial")
                    self.assertEqual(result["diagnostics"][0]["target"], "bad")
                    self.assertEqual([r.get("name") for r in result["data"] if "name" in r],
                                     ["example-app"])
                for style in ("human", "agent", "json", "markdown"):
                    output = render(report, style)
                    self.assertIn("example-app", output)
                    self.assertIn("bad", output)

    def test_aliases_and_changed_observations(self):
        for pid, status in [(12, "ok"), (14, "partial")]:
            report = self.collect({"abc": docker(), "example-app": docker(pid)})
            items = report["results"]["docker"]
            self.assertEqual(items["status"], status)
            self.assertEqual(len(items["data"]), 1)
            self.assertEqual(report["results"]["checks"]["data"][0]["docker_count"], 1)
            if pid != 12:
                self.assertEqual(items["diagnostics"][0]["reason"], "changed")

    def test_exact_origins(self):
        host = dict(target="/data", type="nfs4", device="0:4", source="server:/share",
                    root="/tree", readonly=False)
        app = dict(name="reader", binds=[])
        for root, source, expected in [
                ("/tree/red", "server:/share", "/data/red"),
                ("/tree", "server:/share/red", "/data/red"),
                ("/tree/red", "server:/share/red", "/data/red"),
                ("/tree/red", "server:/share/blue", None),
                ("/tree-old", "server:/share", None)]:
            view = dict(host, target="/in", root=root, source=source)
            edges, _ = analyze({"/data/red", "/data/blue"}, [app], [host], {"reader": [view]}, [])
            self.assertEqual([(e["query"], e["path"]) for e in edges],
                             [(expected, expected)] if expected else [])

    def test_mount_names_without_attachment(self):
        unit = dict(Id="sample.service", LoadState="loaded",
                    Requires=r"pool-a\x2db.mount pool\x2dold.mount pool-\xff.mount pool-\x00.mount",
                    After=r"pool-\xc3\xa5.mount", Wants="pool-other.mount")
        edges, _ = analyze({"/pool"}, [], [], {}, [unit])
        self.assertEqual({(e["relation"], e["path"]) for e in edges},
                         {("required_mount", "/pool/a-b"), ("ordering_mount", "/pool/å"),
                          ("wanted_mount", "/pool/other")})

    def test_mount_fields(self):
        for space in ("\u00a0", "\u2028", r"\040", r"\011"):
            line = f"1 0 0:4 /a{space}b /x{space}y ro - nfs server:/a{space}b rw\n"
            with patch.object(mounts, "read", return_value=line):
                row, = mounts.table("unused")
            sep = {r"\040": " ", r"\011": "\t"}.get(space, space)
            self.assertEqual((row["root"], row["target"], row["source"], row["readonly"]),
                             ("/a"+sep+"b", "/x"+sep+"y", "server:/a"+sep+"b", True))

    def test_startup_loss_and_recovery(self):
        state = State({"news": True}, None)
        state.data.update(at=100, history=[{"at": 100}])
        self.assertFalse(state.inventory_attempted)
        for _ in range(2):
            state.ingest("inventory", None)
            self.assertTrue(state.inventory_attempted)
            with patch("dashboard.live.bounded", return_value=[]), patch("dashboard.live.time.time", return_value=101):
                state.refresh()
            failed = json.loads(state.export(102))
            self.assertEqual(failed["coverage"]["docker"]["status"], "unavailable")
            self.assertNotIn("inventory_at", failed)
            self.assertEqual(failed["last_read"]["news"], 101)
            self.assertEqual(failed["history"], [{"at": 100}])
            state.ingest("inventory", dict(schema_version=1, observed_at="1970-01-01T00:01:43Z",
                         results={"docker": dict(status="ok", data=[dict(name="iris")])}))
            recovered = json.loads(state.export(104))
            self.assertEqual(recovered["inventory_at"], 103)
            self.assertEqual(recovered["docker"], [{"name": "iris"}])
            self.assertEqual(recovered["coverage"]["docker"]["status"], "ok")
