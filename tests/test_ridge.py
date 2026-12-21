import http.client
import json
import os
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch

from dashboard.live import Server, handler
from dashboard.ridge import Conflict, Library, Store, change, preferences

NOTE = "---\nvisibility: normal\n---\n## Checklist\n- [ ] First\n- [x] Second\n## Other\nKeep me\n"
NAME = "42.12 Shared"
PATH = "40-49 Example/42 Example/"+NAME+".md"


class RidgeTests(unittest.TestCase):
    def test_scope_and_conflict(self):
        rev = "a"*40
        catalog = dict(revision=rev, _catalog={NAME: PATH})
        config = dict(task_document=NAME, task_path=PATH, sections={"42.12": "Checklist"})
        lib = Library(config, Path("mock"))
        lib.publish(catalog)
        self.assertNotIn("_catalog", catalog)
        req = dict(revision=rev, name=NAME, index=0, op="toggle")
        with patch("dashboard.ridge.run", side_effect=lambda _, cmd, *args, **kw:
                   b"100" if "-s" in args else NOTE.encode() if cmd == "cat-file" else b"b"*40), \
                patch("dashboard.ridge.commit_task") as writer:
            with self.assertRaises(PermissionError):
                lib.access(req, True)
            with self.assertRaises(PermissionError):
                lib.access(req)
            config.update(read_notes=True, task_writer=True)
            self.assertTrue(lib.access(req)["body"].startswith("## Checklist"))
            with self.assertRaises(Conflict):
                lib.access(dict(req, revision="stale"), True)
            with self.assertRaises(KeyError):
                lib.access(dict(req, name="../hidden"))
            writer.assert_not_called()
            lib.access(req, True)
            writer.assert_called_once_with(config, PATH, "b"*40, NOTE.replace("[ ]", "[x]"))
            with self.assertRaises(Conflict):
                lib.access(req, True)

    def test_mutations(self):
        for op, index, title in [("add", 0, "New"), ("edit", 0, "Revised"), ("remove", 1, "")]:
            result = change(NOTE, "Checklist", dict(op=op, index=index, title=title))
            self.assertTrue(result.endswith("## Other\nKeep me\n"))
            self.assertIn(title or "First", result)
            if op == "remove":
                self.assertNotIn("Second", result)
        for bad in ["\n", "new\n## injected", "<html>", "[link]"]:
            with self.assertRaises(ValueError):
                change(NOTE, "Checklist", dict(op="add", title=bad))
        with self.assertRaises(ValueError):
            change(NOTE+NOTE, "Checklist", dict(op="remove", index=0))
        with self.assertRaises(ValueError):
            change(NOTE, "Checklist", dict(op="remove", index=-1))

    @unittest.skipUnless(os.name == "posix", "private Unix state directory")
    def test_persistence(self):
        with tempfile.TemporaryDirectory() as root:
            store = Store(Path(root))
            request = dict(version="", prefs={"light": "Night"})
            saved = store.save(request)
            self.assertEqual(saved, Store(Path(root)).read())
            self.assertEqual(store.path.stat().st_mode & 0o077, 0)
            with self.assertRaises(Conflict):
                store.save(request)
            store.path.chmod(0o644)
            with self.assertRaises(PermissionError):
                store.read()

    def test_allowlist(self):
        for bad in [{"token": "x"}, {"apps": {"javascript:bad": {}}}, {"pins": ["anything"]}]:
            with self.assertRaises(ValueError):
                preferences(bad)

    def test_loopback(self):
        with tempfile.TemporaryDirectory() as root:
            store = Store(Path(root))
            server = Server(("127.0.0.1", 0), handler("sample", b"", [None], store))
            t = threading.Thread(target=server.serve_forever, daemon=True)
            t.start()
            try:
                def post(path, origin):
                    client = http.client.HTTPConnection(*server.server_address, timeout=4)
                    try:
                        client.request("POST", path, json.dumps({}),
                                       {"Origin": origin, "Host": "127.0.0.1:8765",
                                        "Content-Type": "application/json", "X-Ridge": "1"})
                        return client.getresponse().status
                    finally:
                        client.close()
                here = "http://127.0.0.1:8765"
                self.assertEqual(post("/sample/preferences", here), 200)
                self.assertEqual(post("/sample/preferences", "https://example.invalid"), 403)
                self.assertEqual(post("/other/preferences", here), 404)
                self.assertEqual(post("/sample/task", here), 404)
            finally:
                server.shutdown()
                server.server_close()
                t.join()


class RefinementTests(unittest.TestCase):
    def test_controlled_frame(self):
        from dashboard.live import client_origin
        self.assertEqual(client_origin({}), "")
        host = "https://transfer.example.invalid"
        self.assertEqual(client_origin({"transfer_client": host+"/transmission/web/"}), host)
        for value in (host+"/?token=hidden", "https://user@host/transmission/web/",
                      "http://host/transmission/web/", host+"; script-src *"):
            with self.assertRaises(ValueError):
                client_origin({"transfer_client": value})

    def test_feed_rules_and_privacy(self):
        from dashboard.providers import headlines
        xml = b"<rss><channel><item><title>Atlas</title><category>Maps</category><link>https://private.invalid/key</link></item></channel></rss>"
        with patch("dashboard.providers.request", return_value=xml):
            self.assertEqual(headlines("mock", True), [dict(title="Atlas", category="Maps", url=None)])
        preferences({"feeds": {"tracker_day": {"include": "city", "limit": 5}}})
        for row in ({"url": "private"}, {"limit": 100}, {"exclude": "x"*101}):
            with self.assertRaises(ValueError):
                preferences({"feeds": {"tracker": row}})

    def test_check_evidence(self):
        from overlook.collectors.containers import inspect, FIELDS
        from unittest.mock import Mock
        session = Mock()
        fields = dict(id="sample", name="/app", pid=42, state="running")
        for reason in ("configured", "absent", "disabled"):
            session.run.return_value = "\t".join([json.dumps(fields.get(k)) for k in FIELDS]+[
                json.dumps({"check": reason}), "", "", "", "", "END"])
            result = inspect(session, "app")
            self.assertEqual(result["healthcheck"], reason)
            self.assertNotIn("health", result)
