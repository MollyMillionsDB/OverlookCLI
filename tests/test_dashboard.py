import json
import sqlite3
import unittest

from dashboard.sample import project, record
from dashboard.build import fixture


def report(**results):
    return dict(schema_version=1, observed_at="2026-01-01T10:00:00Z", results=results)


class DashboardTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)

    def test_privacy_and_missing(self):
        data = project(report(
            mounts=dict(status="partial", data=[dict(target="/demo", readonly=False,
                        source="https://CANARY@host", token="CANARY")],
                        diagnostics=[dict(reason="timeout", target="CANARY")]),
            docker=dict(status="ok", data=[]), monitors=dict(status="denied")))
        self.assertNotIn("CANARY", json.dumps(data))
        self.assertIs(data["mounts"][0]["readonly"], False)
        self.assertEqual(data["coverage"]["docker"]["status"], "ok")
        self.assertEqual(data["coverage"]["host"]["status"], "missing")
        self.assertEqual(data["coverage"]["monitors"]["status"], "denied")
        self.assertEqual(data["coverage"]["mounts"]["reasons"], ["timeout"])

    def test_truncation(self):
        data = project(report(checks=dict(status="ok", data=[{}]*1025)))
        self.assertEqual(len(data["checks"]), 1024)
        self.assertEqual(data["coverage"]["checks"]["status"], "partial")

    def test_schema(self):
        with self.assertRaises(ValueError):
            project(dict(report(), schema_version=2))

    def test_bounds_and_isolation(self):
        data = project(report())
        for i in range(1441):
            result = record(self.db, "first", dict(data, at=i))
        self.assertEqual(len(result["history"]), 1440)
        self.assertEqual(result["history"][0]["at"], 1)
        self.assertEqual(len(record(self.db, "second", data)["history"]), 1)
        self.assertEqual(len(record(self.db, "first", data)["history"]), 1)
        with self.assertRaises(ValueError):
            record(self.db, "first", data)

    def test_cpu_and_reboot(self):
        sample = project(report())
        def take(t, uptime):
            obs = dict(sample, at=t, host=[dict(uptime_s=uptime, memory_kib=100, available_kib=0)])
            return record(self.db, "a", obs, dict(ticks=[100*t, 80*t]))["history"][-1]
        self.assertIsNone(take(1, 200)["cpu"])
        self.assertEqual(take(2, 201)["cpu"], 20)
        self.assertIsNone(take(3, 1)["cpu"])
        self.assertEqual(take(4, 2)["memory"], 100)

    def test_lab(self):
        self.assertEqual(len(fixture()["history"]), 61)
