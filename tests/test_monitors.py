import json
import unittest
from unittest.mock import patch

from overlook import discover
from overlook.core import Failure, encode
from overlook.render import render


BOOT = "00000000-0000-0000-0000-000000000001"
OLD_BOOT = "00000000-0000-0000-0000-000000000002"
NOW = 1770000000


def state(**updates):
    value = dict(checked_at=NOW - 30, boot_id=BOOT, observed={}, stable={},
                 unknown=[], delivery_status="current", starts={"CANARY": []},
                 private="CANARY")
    value.update(updates)
    return json.dumps(value)


class Monitor(unittest.TestCase):
    def request(self, raw=None, boot=BOOT, error=None):
        with patch("overlook.collectors.monitors.read_state", return_value=raw or state(),
                   side_effect=error), \
                patch("overlook.collectors.monitors.read", return_value=boot,
                      side_effect=PermissionError if boot is None else None), \
                patch("overlook.collectors.monitors.time.time", return_value=NOW):
            return discover(["monitors"])

    def row(self, raw=None, boot=BOOT):
        return self.request(raw, boot)["results"]["monitors"]["data"][0]

    def test_fresh_projection(self):
        report = self.request()
        row = report["results"]["monitors"]["data"][0]
        self.assertEqual(report["collection"], "complete")
        self.assertEqual((row["last_health"], row["freshness"], row["age_s"]), ("healthy", "fresh", 30))
        self.assertTrue(row["same_boot"])
        self.assertEqual(row["announced_count"], 0)
        self.assertNotIn(BOOT, encode(report))
        for style in (None, "json", "agent", "markdown"):
            self.assertNotIn("CANARY", render(report, style))

    def test_issues_and_delivery_are_independent(self):
        report = self.request(state(observed={"CANARY": "CANARY"}, stable={},
                                    unknown=["CANARY"], announced={"CANARY": "CANARY"},
                                    delivery_status="retry pending"))
        row = report["results"]["monitors"]["data"][0]
        self.assertEqual(report["collection"], "complete")
        self.assertEqual((row["last_health"], row["observed_count"], row["unknown_count"],
                          row["stable_count"], row["announced_count"], row["delivery_status"]),
                         ("unhealthy", 1, 1, 0, 1, "retry pending"))
        self.assertNotIn("CANARY", encode(report))
        self.assertEqual(self.row(state(unknown=["missing"]))["last_health"], "unknown")

    def test_stale_previous_boot_future_and_boundary(self):
        for raw, expected in ((state(checked_at=NOW - 181), "stale"),
                              (state(checked_at=NOW - 180), "fresh"),
                              (state(boot_id=OLD_BOOT), "previous_boot"),
                              (state(checked_at=NOW + 1), "future")):
            with self.subTest(expected=expected):
                row = self.row(raw)
                self.assertEqual(row["last_health"], "healthy")
                self.assertEqual(row["freshness"], expected)
        self.assertFalse(self.row(state(boot_id=OLD_BOOT))["same_boot"])

    def test_boot_unknown_is_partial(self):
        result = self.request(boot=None)["results"]["monitors"]
        self.assertEqual(result["status"], "partial")
        self.assertEqual(result["diagnostics"], [dict(target="boot", reason="denied")])
        self.assertEqual(result["data"][0]["freshness"], "unknown")
        self.assertNotIn("same_boot", result["data"][0])

    def test_missing_denied_truncated_and_malformed(self):
        for error, expected in ((FileNotFoundError(), "unavailable"),
                                (PermissionError("CANARY"), "denied"),
                                (Failure("truncated"), "truncated")):
            report = self.request(error=error)
            self.assertEqual(report["results"]["monitors"]["status"], expected)
            self.assertNotIn("data", report["results"]["monitors"])
        for raw in ("{}", "[]", "{", state(observed=[]), state(unknown="bad"),
                    state(delivery_status="CANARY"), state(checked_at=True),
                    state(checked_at=float("nan")), state(boot_id="bad"),
                    state().replace('"observed": {}', '"observed": {}, "observed": {}')):
            self.assertEqual(self.request(raw)["results"]["monitors"]["status"], "error")
