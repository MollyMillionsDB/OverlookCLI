from concurrent.futures import Future
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import tempfile
import time
import unittest
from unittest.mock import patch
from http.client import HTTPConnection
from threading import Thread

from dashboard.git_source import from_commit
from dashboard.live import jobs, launcher, Server, handler, State
from dashboard.observe import schedule
from overlook.routes import parse, inventory


class Live(unittest.TestCase):
    def test_proxy_group_is_not_container(self):
        upstream = "upstream coral { server mango:8181; }"
        server = ("server { listen 443 ssl; server_name z.example.org; "
                  "location / { proxy_pass http://coral; } }")
        cfg = {"dns_suffix": "example.org"}
        docker = [dict(name="coral"), dict(name="mango")]
        with tempfile.TemporaryDirectory() as tmp:
            Path(tmp, "routes.conf").write_text(server)
            Path(tmp, "groups.conf").write_text(upstream)
            for rows in (parse(server+upstream), inventory(tmp)["routes"]):
                self.assertEqual(launcher(cfg, rows, docker)[0][3:], ["", 2, [], "group"])
            self.assertEqual(launcher(cfg, parse(server), docker)[0][3], "coral")

    def test_host_independent_inventory_and_clock_recovery(self):
        import datetime
        from dashboard.sample import project
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        state = State({}, db)
        def report(t):
            stamp = datetime.datetime.fromtimestamp(t, datetime.timezone.utc).isoformat()
            return dict(observed_at=stamp, schema_version=1, cli_version="test", results={
                "host": dict(status="ok", data=[dict(uptime_s=1)]),
                "interfaces": dict(status="ok", data=[dict(addresses=["a"]*42)]),
                "docker": dict(status="ok", data=[dict(name="unfamiliar")])})
        self.assertEqual(project(report(1000))["coverage"]["interfaces"]["status"], "partial")
        state.ingest("host", None)
        state.ingest("inventory", report(1000))
        data = json.loads(state.export(1000))
        self.assertEqual(data["docker"][0]["name"], "unfamiliar")
        self.assertEqual(data["history"], [])
        with patch("dashboard.live.time.time", return_value=1001):
            for t, status in [(900, "unavailable"), (1001, "ok"), (999, "unavailable"),
                              (1001, "unavailable"), (1002, "ok")]:
                state.ingest("host", report(t))
                self.assertEqual(json.loads(state.export(1002))["coverage"]["host"]["status"], status)
        self.assertEqual([x["at"] for x in state.data["history"]], [1001, 1002])

    def test_routes(self):
        conf = """server { listen 443 ssl; server_name app.lab.invalid;
            location / {proxy_pass http://app:8080; proxy_set_header Authorization CANARY;} }"""
        rows = parse(conf)
        self.assertNotIn("CANARY", json.dumps(rows))
        self.assertFalse(parse(conf.replace("app:8080", "user:CANARY@app")))
        cfg = {"dns_suffix": "lab.invalid"}
        apps = [{"name": "app"}]
        self.assertEqual(launcher(cfg, rows, apps)[0][2], "https://app.lab.invalid")
        self.assertEqual(launcher(cfg, rows+[dict(rows[0], upstream="other")], apps)[0][3], "")
        self.assertEqual(launcher(cfg, rows, [])[0][2], "https://app.lab.invalid")
        self.assertFalse(launcher(dict(cfg, exclude_hosts=["app.lab.invalid"]), rows, apps))
        self.assertFalse(launcher(cfg, parse(conf.replace("443 ssl", "80")), apps))
        self.assertFalse(launcher({}, rows, apps))
        with tempfile.TemporaryDirectory() as tmp:
            Path(tmp, "example.conf").write_text(conf)
            self.assertEqual(inventory(tmp)["routes"], rows)

    def test_private_route_identity(self):
        url = "https://app.lab.invalid"
        route = dict(host="app.lab.invalid", url=url, upstream="gateway")
        override = dict(name="Reader", aliases=["library"], container="worker", ignored="CANARY")
        cfg = dict(dns_suffix="lab.invalid", route_overrides={url: override})
        apps = [{"name": "worker"}]
        result = launcher(cfg, [route], apps)
        self.assertEqual(result[0][0], "Reader")
        self.assertEqual(result[0][3:], ["worker", 2, ["library"], "configured"])
        self.assertNotIn("CANARY", json.dumps(result))
        self.assertFalse(launcher(cfg, [], apps))
        self.assertFalse(launcher(dict(cfg, exclude_hosts=[route["host"]]), [route], apps))
        self.assertFalse(launcher(dict(cfg, dns_suffix="other.invalid"), [route], apps))
        cfg["services"] = [["Manual", "Apps", url + "/", "worker"]]
        entries = launcher(cfg, [route, dict(route, url=url+":8443")], apps)
        self.assertEqual([x[2] for x in entries], [url+"/", url+":8443"])
        self.assertEqual(entries[1][3], "")
        override["aliases"] = "invalid"
        with self.assertRaises(ValueError):
            launcher(dict(cfg, services=[]), [route], apps)

    def test_launch_identity_and_conflicts(self):
        host = "atlas.lab.invalid"
        url = "https://" + host
        route = dict(url=url, host=host, upstream="worker")
        cfg = dict(dns_suffix="lab.invalid", services=[
            ["Atlas", "Maps", url, "worker"],
            ["Alias", "Maps", url.upper()+":443/", "other"],
            ["Layers", "Maps", url+"/Layers", "worker"]])
        rows = launcher(cfg, [route, dict(route, url=url+":8443")], [{"name": "worker"}])
        self.assertEqual([r[2] for r in rows], [url, url+"/Layers", url+":8443"])
        self.assertEqual(rows[0][3:], ["", 2, ["Alias"], "conflict"])
        self.assertEqual(rows[2][3], "worker")
        del cfg["services"]
        for pair in ([route, dict(route, upstream="other")], [dict(route, upstream="other"), route]):
            self.assertEqual(launcher(cfg, pair, [{"name": "worker"}])[0][3:], ["", 2, [], "conflict"])
        self.assertEqual(launcher(cfg, [route], [{"name": "worker-new"}])[0][3], "")

    def test_independent_publication(self):
        class Controlled:
            def submit(self, fn, key, cfg):
                calls.append((key, cfg))
                return Future()

        pool, calls = Controlled(), []
        state = State(dict(repository="test/docs", rpc="private", auth="SECRET", assembly=False), None)
        state.data.update(at=100, history=[{"at": 100}])
        with patch("dashboard.live.time.monotonic") as clock:
            clock.return_value = 100
            state.refresh(pool)
            kb = state.running["kb"]
            for t in (100, 130, 160):
                clock.return_value = t
                state.refresh(pool)
                state.running["rpc"].set_result(({"sample": t}, None, t))
                self.assertTrue(state.refresh(pool))
                state.data["coverage"]["host"] = dict(at=t, status="ok")
                doc = json.loads(state.export(t+1))
                self.assertEqual(doc["coverage"]["host"]["status"], "ok")
                self.assertEqual(doc["sources"]["rpc"]["sample"], t)
                self.assertIs(state.running["kb"], kb)
            self.assertEqual([k for k, cfg in calls], ["kb", "rpc", "rpc", "rpc"])
            self.assertNotIn("SECRET", str(calls[0]))
            clock.return_value = 170
            kb.set_result((dict(_catalog={"a": "PRIVATE"}, revision="abc"), None, 170))
            state.refresh(pool)
            self.assertNotIn(b"PRIVATE", state.export(170))
            self.assertEqual(state.library.catalog[1]["a"], "PRIVATE")
            clock.return_value = 190
            state.refresh(pool)
            state.running["rpc"].set_exception(TimeoutError("SECRET"))
            state.refresh(pool)
            self.assertNotIn(b"SECRET", state.export(190))
            self.assertIsNone(state.data["sources"]["rpc"])
            self.assertEqual(state.data["last_read"]["rpc"], 160)
            clock.return_value = 220
            state.refresh(pool)
            state.running["rpc"].set_result(({}, None, 220))
            state.refresh(pool)
            self.assertNotIn("rpc", state.data["source_errors"])

    @unittest.skipUnless(hasattr(os, "geteuid") and os.geteuid() != 0, "unprivileged Linux worker")
    def test_isolated_proxy(self):
        from dashboard.live import isolated_read
        with tempfile.TemporaryDirectory() as tmp:
            result, reason, stamp = isolated_read("proxy", {"nginx": tmp})
            self.assertIsNone(reason)
            self.assertEqual(result["routes"], [])
            self.assertGreater(stamp, 0)

    def test_schedules(self):
        timer = dict(kind="unit", name="x.timer", assessment="waiting",
                     last_trigger=time.strftime("%a %Y-%m-%d %H:%M:%S %Z", time.localtime()))
        job = dict(kind="unit", name="x.service", last_result="exit-code")
        now = int(time.time())
        data = dict(checks=[timer, job], connections=[dict(kind="Triggers", unit="x.timer",
                    resource="x.service")], expected={"x.timer": 120}, inventory_at=now,
                    coverage={"checks": {"status": "ok"}})
        self.assertEqual(jobs(data, now)[0]["failed_jobs"], ["x.service"])
        self.assertEqual(jobs(data, now)[0]["schedule"], "waiting")
        self.assertNotEqual(jobs(data, now)[0]["issue"], "scheduler failed")
        job["last_result"] = "success"
        timer["last_trigger"] = ""
        self.assertEqual(jobs(data, now)[0]["issue"], "trigger age unknown")
        if os.name == "posix":
            timer["last_trigger"] = time.strftime("%a %Y-%m-%d %H:%M:%S %Z", time.localtime(now-180))
            self.assertIn("overdue", jobs(data, now)[0]["issue"])
        data["checks"] = []
        self.assertEqual(jobs(data, now)[0]["issue"], "not observed")

    @unittest.skipUnless(os.name == "posix", "Linux Git environment")
    def test_bare(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp)
            def git(*args):
                return subprocess.check_output(["git", "-C", tmp, *args]).decode().strip()
            git("init", "-q")
            folder = repo/"10-19 Example"
            folder.mkdir()
            (folder/"home.md").write_text("---\nvisibility: normal\n---")
            (folder/"10.02 Secret.md").write_text("---\nvisibility: private\n---")
            (folder/"10.01 Tasks.md").write_text("## Checklist\n- [ ] sample\n## End\nCANARY")
            (repo/"INDEX.md").write_text("".join("[x](10-19%20Example/"+n+".md)\n"
                for n in ["home", "10.02%20Secret", "10.01%20Tasks"]))
            git("add", ".")
            git("-c", "user.name=Test", "-c", "user.email=t@example.invalid", "commit", "-qm", "test")
            doc = from_commit(repo, git("rev-parse", "HEAD"), dict(areas=["10-19"], sections={"10.01":"Checklist"}))
            self.assertEqual(doc["docs"], {"10.01 Tasks": "## Checklist\n- [ ] sample"})
            self.assertNotIn("Secret", json.dumps(doc))

    def test_http(self):
        with Server(("127.0.0.1", 0), handler("abc", b"page", [b"{}"])) as srv:
            for path, host, code in [("/abc/state", "localhost:8765", 200),
                                      ("/abc/", "example.invalid", 403),
                                      ("/any", "localhost:8765", 404)]:
                t = Thread(target=srv.handle_request)
                t.start()
                c = HTTPConnection(*srv.server_address, timeout=3)
                c.request("GET", path, headers={"Host": host})
                response = c.getresponse()
                self.assertEqual(response.status, code)
                response.read()
                c.close()
                t.join()

    def test_stream(self):
        import datetime
        ts = datetime.datetime.now(datetime.timezone.utc).isoformat()
        report = dict(schema_version=1, cli_version="test", observed_at=ts, results={})
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        state = State({}, db)
        for key in schedule("test", ["/example"]):
            state.ingest(key, report)
        self.assertTrue(json.loads(state.export(int(time.time())))["live"])
        state.ingest("storage", dict(report, results={"mounts": {"status":"ok", "data":[
            dict(namespace="host", type="nfs", target="/share", device="0:9", password="CANARY")]}}))
        result = json.loads(state.export(int(time.time())))
        self.assertNotIn("CANARY", str(result))
        self.assertEqual(result["storage"][0]["target"], "/share")
        self.assertFalse(result["mounts"])
        state.ingest("monitor", None)
        self.assertEqual(state.data["coverage"]["monitors"]["status"], "unavailable")
        with self.assertRaises(ValueError):
            schedule("--help", ["/"])
