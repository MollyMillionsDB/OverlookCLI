import json
import unittest
from unittest.mock import patch
from overlook import discover
from overlook.core import Session


class Native(unittest.TestCase):
    def test_linux_summary(self):
        def read(path):
            return {"/proc/meminfo": "MemTotal: 8192 kB\nMemAvailable: 100 kB",
                    "/proc/uptime": "12.5 0", "/etc/os-release": 'PRETTY_NAME="Example"'}[path]
        with patch("platform.system", return_value="Linux"), \
                patch("overlook.collectors.native.read", side_effect=read):
            row = discover()["results"]["host"]["data"][0]
        self.assertEqual((row["uptime_s"], row["memory_kib"], row["os"]), (12, 8192, "Example"))

    def test_inventory_excludes_description(self):
        with patch.object(Session, "run", return_value="example.timer loaded active waiting CANARY"):
            report = discover(["systemd"])
        self.assertNotIn("CANARY", json.dumps(report))
        self.assertEqual(report["results"]["systemd"]["data"][0]["SubState"], "waiting")

    def test_systemd_unavailable(self):
        with patch.object(Session, "run", side_effect=FileNotFoundError):
            result = discover(["systemd"], units=["example.timer"])
        self.assertEqual(result["collection"], "failed")

    def test_tools(self):
        with patch("shutil.which", return_value=None):
            rows = discover(["capabilities"])["results"]["capabilities"]["data"]
        self.assertFalse(rows[0]["installed"])
