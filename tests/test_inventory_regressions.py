import json
import unittest
from unittest.mock import patch

from overlook import discover
from overlook.collectors.native import unit_details
from overlook.collectors.relationships import analyze
from overlook.core import Failure, Session
from overlook.render import render


def inventory(count, batches, limit=16):
    names = [f"job-{i:04}.service" for i in range(count)]

    def run(*args):
        if args[1] == "list-units":
            return "".join(f"{n} loaded active running\n" for n in reversed(names))
        group = args[args.index("--") + 1:]
        batches.append(group)
        if len(group) > limit:
            raise Failure("truncated")
        return "\n\n".join(f"Id={n}\nLoadState=loaded\nRequiresMountsFor=/data/item"
                           for n in group)
    return run


class InventoryRegression(unittest.TestCase):
    def test_every_batch_and_shared_inventory(self):
        batches = []
        with patch.object(Session, "run", side_effect=inventory(273, batches)), \
                patch("overlook.collectors.containers.inventory", return_value=([], [])), \
                patch("overlook.collectors.mounts.host_table", return_value=[]), \
                patch("overlook.collectors.checks.pressure", return_value=[]):
            report = discover(["relationships", "checks"], targets=["/data"])
        self.assertEqual(report["collection"], "complete")
        self.assertEqual([len(g) for g in batches], [16] * 17 + [1])
        self.assertEqual(len(set(n for group in batches for n in group)), 273)
        relations = report["results"]["relationships"]["data"]
        self.assertEqual(relations[0]["unit_count"], 273)
        self.assertEqual(relations[-1]["subject"], "job-0272.service")
        self.assertEqual(report["results"]["checks"]["data"][0]["systemd_count"], 273)

    def test_budget_preserves_completed_batch(self):
        session = Session()
        with patch.object(session, "run", side_effect=inventory(140, [])), \
                patch.object(session, "check", side_effect=[None, TimeoutError()]):
            rows, errors = unit_details(session, dict(units=set()))
        self.assertEqual(len(rows), 16)
        self.assertEqual(errors, [dict(target="unit-inventory", reason="timeout", remaining=124)])

    def test_split_and_singleton_failure(self):
        for limit in (3, 0):
            with patch.object(Session, "run", side_effect=inventory(17, [], limit)):
                rows, errors = unit_details(Session(), dict(units=set()))
            if limit:
                self.assertEqual(len(rows), 17)
                self.assertEqual(errors, [])
            else:
                self.assertFalse(rows)
                self.assertEqual(len(errors), 17)
                self.assertEqual({e["reason"] for e in errors}, {"truncated"})

    def test_context_retained_only_in_structured_output(self):
        units = [dict(Id="parent.service", LoadState="loaded", RequiresMountsFor="/",
                      WantsMountsFor="/data"),
                 dict(Id="child.service", LoadState="loaded", RequiresMountsFor="/data/a /data/ab",
                      WantsMountsFor="/data/a/sub")]
        rows, limited = analyze({"/data/a"}, [], [], {}, units)
        self.assertFalse(limited)
        self.assertEqual([(r["relation"], r["path"]) for r in rows],
                         [("required_path", "/data/a"), ("wanted_path", "/data/a/sub"),
                          ("ancestor_reference", "/"), ("ancestor_reference", "/data")])
        report = dict(schema_version=1, cli_version="test", observed_at="now",
                      collection="complete", duration_ms=0, results=dict(relationships=dict(
                          source="derived", duration_ms=0, status="ok", data=rows)))
        for style in (None, "agent", "markdown"):
            self.assertNotIn("parent.service", render(report, style))
            self.assertIn("child.service", render(report, style))
        self.assertEqual(json.loads(render(report, "json")), report)
        self.assertEqual(rows[-1]["evidence"], "WantsMountsFor")

    def test_context_cannot_displace_dependency(self):
        units = [dict(Id=f"parent-{i}.service", LoadState="loaded", RequiresMountsFor="/")
                 for i in range(520)]
        units.append(dict(Id="direct.service", LoadState="loaded", RequiresMountsFor="/data"))
        rows, limited = analyze({"/data"}, [], [], {}, units)
        self.assertTrue(limited)
        self.assertEqual(len(rows), 512)
        self.assertEqual(rows[0]["subject"], "direct.service")
