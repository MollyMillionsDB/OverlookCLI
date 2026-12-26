"""Independent expectations with no application, endpoint or production mount."""
from pathlib import Path
import json
import os
import subprocess
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch, Mock

from dashboard import capacity as cap
from overlook.api import discover
from overlook.collectors import shares as sh

ROW = dict(target="/archive", type="nfs4", source="server:/export", device="0:9", root="/", readonly=True)
AUTO = dict(ROW, type="autofs", source="systemd-1")
FSTAB = "server:/export /archive nfs4 defaults,password=CANARY 0 0\n"


class Shares(unittest.TestCase):
    def collect(self, config=FSTAB, table=(), units=None):
        with patch.object(sh, "read", return_value=config), patch.object(sh, "host_table", return_value=table), \
                patch.object(sh, "units", return_value=units or {}):
            report = discover(["shares"])["results"]["shares"]
        self.assertNotIn("CANARY", json.dumps(report))
        return report["data"]

    def test_expectations_without_apps(self):
        for opt, layers, expected in [
            ("defaults", [], "missing"), ("noauto", [], "manual"), ("nofail", [], "optional"),
            ("x-systemd.automount,noauto", [AUTO], "idle"),
            ("x-systemd.automount", [], "automount-off"),
            ("defaults", [AUTO, ROW], "mounted"),
            ("defaults", [dict(ROW, type="ext4")], "different"),
            ("defaults", [dict(ROW, source="server:/other")], "different"),
            ("defaults", [ROW, ROW], "unknown")]:
            with self.subTest(opt=opt, state=expected):
                rows = self.collect(FSTAB.replace("defaults", opt), layers)
                self.assertEqual([(r["target"],r["state"]) for r in rows], [("/archive",expected)])
        self.assertEqual(self.collect(FSTAB*2)[0]["state"],"unknown")
        self.assertEqual(self.collect("", [ROW])[0]["policy"],"observed")
        self.assertEqual(self.collect(FSTAB.replace("/archive",r"/a\040b"))[0]["target"],"/a b")
        self.assertEqual(self.collect(FSTAB.replace("server:", "CANARY@server:"))[0]["state"],"unknown")

    def test_unfiltered_unit_files(self):
        session = Mock()
        session.run.side_effect = [
            "archive.mount loaded active mounted Archive\n",
            "archive.mount generated -\nother.mount disabled disabled\n"
            "data.mount enabled-runtime -\n",
            "Id=archive.mount\nType=nfs\nWhere=/archive\nActiveState=active\n\n"
            "Id=data.mount\nType=nfs\nWhat=server:/data\nWhere=/data\n"
            "ActiveState=inactive\nUnitFileState=enabled-runtime\n"]
        records = sh.units(session)
        self.assertEqual(set(records), {"archive.mount","data.mount"})
        self.assertFalse(any(arg.startswith("--state") for arg in session.run.call_args_list[1].args))
        self.assertEqual(self.collect("", [], records)[0]["state"], "missing")
        session.run.side_effect = ["", "broken.mount\n"]
        with self.assertRaises(ValueError):
            sh.units(session)

    def test_native(self):
        session = Mock()
        session.run.side_effect = ["archive.mount loaded failed failed description\n",
                                   "archive.mount enabled enabled\n",
                                   "Id=archive.mount\nType=nfs\nWhat=server:/export\nWhere=/archive\n"
                                   "ActiveState=failed\nUnitFileState=enabled\n"]
        units = sh.units(session)
        self.assertEqual(self.collect("", [], units)[0]["state"], "failed")
        units["archive.mount"]["ActiveState"] = "inactive"
        self.assertEqual(self.collect("", [], units)[0]["state"], "missing")
        units["archive.automount"] = dict(ActiveState="active",UnitFileState="enabled")
        self.assertEqual(self.collect("", [AUTO], units)[0]["state"],"idle")
        units["archive.automount"] = dict(ActiveState="failed")
        self.assertEqual(self.collect(FSTAB, [AUTO], units)[0]["state"],"failed")

    def test_static_companion_without_fstab(self):
        for state, expected in (("failed", "failed"), ("active", "idle"), ("inactive", "automount-off")):
            session = Mock()
            session.run.side_effect = ["", "archive.automount enabled enabled\n",
                "Id=archive.automount\nActiveState="+state+"\nUnitFileState=enabled\n\n"
                "Id=archive.mount\nType=nfs4\nWhere=/archive\nWhat=server:/export\n"
                "ActiveState=inactive\nUnitFileState=static\n"]
            records = sh.units(session)
            self.assertIn("archive.mount", session.run.call_args.args)
            self.assertEqual(self.collect("", [], records)[0]["state"], expected)
            records["archive.mount"]["Type"] = "ext4"
            self.assertEqual(self.collect("", [], records), [])

    def test_unit_gap_does_not_clear_incident(self):
        worker = cap.Sampler(Path("."))
        with patch.object(sh, "read", return_value=FSTAB.replace("defaults", "x-systemd.automount")), \
                patch.object(sh, "host_table", return_value=[AUTO]), \
                patch.object(sh, "units", side_effect=[{"archive.mount":{"ActiveState":"failed"}},
                                                       PermissionError(), {}]):
            self.assertEqual(worker.sample()["rows"][0]["state"], "failed")
            row = worker.sample()["rows"][0]
            self.assertEqual((row["state"], row["prior"]), ("unknown", "failed"))
            recovered = worker.sample()["rows"][0]
            self.assertEqual(recovered["state"], "idle")
            self.assertNotIn("prior", recovered)

    def test_denied(self):
        with patch.object(sh, "read", return_value=FSTAB), patch.object(sh, "units", return_value={}), \
                patch.object(sh, "host_table", side_effect=PermissionError("CANARY")):
            result = discover(["shares"])["results"]["shares"]
        self.assertEqual(result["status"],"partial")
        self.assertEqual(result["data"][0]["state"],"unknown")
        self.assertNotIn("CANARY", json.dumps(result))

    def test_measurement(self):
        self.assertEqual(cap.sizes(SimpleNamespace(f_frsize=4,f_bsize=16,f_blocks=100,f_bfree=25,f_bavail=20)),
                         dict(total=400,used=300,available=80))
        with patch.object(cap, "read", return_value="32 1 0:9 / /archive ro - ext4 /dev/x ro\n"), \
                patch.object(os,"open") as access:
            with self.assertRaises(ValueError):
                cap.measure(ROW)
            access.assert_not_called()

    @unittest.skipUnless(sys.platform == "linux", "Linux descriptor and lock semantics")
    def test_descriptor_and_hung_worker(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fd = os.open(tmp,os.O_PATH)
            try:
                mount = dict(x.split(":",1) for x in Path("/proc/self/fdinfo/"+str(fd)).read_text().splitlines())["mnt_id"].strip()
            finally:
                os.close(fd)
            with patch.object(cap, "mount_id", return_value=mount):
                self.assertGreater(cap.measure(dict(target=tmp))["total"], 0)
            import fcntl
            proc = Mock()
            proc.communicate.side_effect = subprocess.TimeoutExpired("synthetic",4)
            with patch.object(subprocess,"Popen",return_value=proc) as popen:
                self.assertEqual(cap.launch(root, ROW)["status"], "timeout")
                proc.kill.assert_called_once()
                proc.wait.assert_not_called()
                with (root/"capacity-1.lock").open("a") as lock:
                    fcntl.flock(lock,fcntl.LOCK_EX)
                    with self.assertRaises(BlockingIOError):
                        cap.launch(root, ROW)
                self.assertEqual(popen.call_count,1)

    def test_lifecycle(self):
        worker = cap.Sampler(Path("."))
        rows = [dict(ROW, state="mounted", policy="required"),
                dict(ROW, target="/alias", state="mounted", policy="observed"),
                dict(target="/cold", state="idle", policy="on-demand")]
        def report(items, status="ok"):
            return {"results":{"shares":{"status":status,"data":[i.copy() for i in items]}}}
        with patch.object(cap,"discover",return_value=report(rows)) as find, patch.object(cap,"launch") as run:
            run.return_value = dict(status="ok",used=80,total=100,available=15)
            first = worker.sample()
            self.assertEqual(run.call_count,1)
            self.assertEqual(first["rows"][0]["capacity"],first["rows"][1]["capacity"])
            run.return_value = dict(status="timeout")
            old = worker.sample()["rows"][0]["capacity"]
            self.assertEqual((old["status"],old["available"]),("timeout",15))
            find.return_value = report([dict(rows[0],device="0:77")])
            self.assertNotIn("available",worker.sample()["rows"][0]["capacity"])
            find.return_value = report([dict(target="/archive",state="missing",policy="required")])
            worker.sample()
            find.return_value = report([], "denied")
            self.assertEqual(worker.sample()["rows"][0]["prior"],"missing")
            find.return_value = report(rows)
            run.return_value = dict(status="ok",available=10,used=85,total=100)
            recovered = worker.sample()["rows"][0]
            self.assertNotIn("prior",recovered)
            self.assertEqual(recovered["capacity"]["available"],10)
