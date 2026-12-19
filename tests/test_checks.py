import unittest
from unittest.mock import patch
from overlook import discover
from overlook.collectors.checks import docker_check, unit_check, pressure
from overlook.collectors.native import unit_details
from overlook.core import Session, Failure


class Checks(unittest.TestCase):
    def test_docker_health_distinctions(self):
        for state, health, want in (("running", "healthy", "healthy"),
                                    ("running", "starting", "starting"),
                                    ("running", "unhealthy", "unhealthy"),
                                    ("running", None, "running_unchecked"),
                                    ("exited", None, "not_running"),
                                    ("restarting", None, "restarting")):
            result = docker_check(dict(name="app", state=state, health=health, restarts=0))
            self.assertEqual(result["assessment"], want)
            self.assertEqual(result["restarts"], 0)

    def test_native_lifecycle(self):
        timer = dict(Id="job.timer", LoadState="loaded", ActiveState="active", SubState="waiting")
        service = dict(Id="job.service", LoadState="loaded", ActiveState="inactive", SubState="dead",
                       Type="oneshot", Result="success")
        self.assertEqual(unit_check(timer)["assessment"], "waiting")
        self.assertEqual(unit_check(service)["assessment"], "inactive")
        self.assertEqual(unit_check(service)["last_result"], "success")
        self.assertEqual(unit_check(dict(service, ActiveState="failed"))["assessment"], "failed")
        self.assertEqual(unit_check(dict(service, LoadState="not-found"))["assessment"], "unavailable")

    def test_pressure_valid_and_invalid(self):
        with patch("overlook.collectors.checks.read", return_value="some avg10=0.15 avg60=2.00 avg300=0.00 total=42\n"):
            row = pressure("cpu")[0]
        self.assertEqual((row["avg10"], row["total_us"]), (0.15, 42))
        for bad in ("", "some avg10=nan avg60=0 avg300=0 total=1",
                    "some avg10=101 avg60=0 avg300=0 total=1",
                    "some avg10=0 avg60=0 avg300=0 total=-1",
                    "some avg10=0 avg60=0 avg300=0 total=1 secret=CANARY"):
            with patch("overlook.collectors.checks.read", return_value=bad), self.assertRaises(ValueError):
                pressure("cpu")

    def test_source_failure_is_partial_and_redacted(self):
        with patch("overlook.collectors.checks.containers.inventory", side_effect=Failure("denied")), \
             patch("overlook.collectors.checks.native.unit_details", return_value=([], [])), \
             patch("overlook.collectors.checks.read", side_effect=PermissionError("CANARY")):
            report = discover(["checks"], containers=["app"])
        result = report["results"]["checks"]
        self.assertEqual(result["status"], "partial")
        self.assertFalse(result["data"][0]["docker_complete"])
        self.assertNotIn("CANARY", str(report))

    def test_batched_units_preserve_empty_and_missing(self):
        def run(*args):
            if args[1] == "list-units":
                return "a.service loaded active running description\nb.timer loaded active waiting description\n"
            return "Id=a.service\nLoadState=loaded\nActiveState=active\n\nId=b.timer\nLoadState=loaded\nActiveState=active\nSubState=waiting\n"
        with patch.object(Session, "run", side_effect=run) as calls:
            session = Session()
            rows, errors = unit_details(session, dict(units=set()))
            rows2, errors2 = unit_details(session, dict(units=set()))
        self.assertEqual(len(calls.call_args_list), 2)
        self.assertEqual((rows, errors), (rows2, errors2))
        self.assertEqual({r["Id"] for r in rows}, {"a.service", "b.timer"})
        self.assertEqual(errors, [])
