import http.client
import json
import os
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch

from dashboard.knowledge import knowledge, project_tasks, split_note
from dashboard.live import Server, handler, State
from dashboard.ridge import Conflict, Library, Store, change, preferences

NOTE = "---\nvisibility: normal\n---\n## Checklist\n- [ ] First\n- [x] Second\n## Other\nKeep me\n"
NAME = "42.12 Shared"
PATH = "40-49 Example/42 Example/"+NAME+".md"


class RidgeTests(unittest.TestCase):
    def test_preference_limits_and_default_pins(self):
        ids = [f"42.{i:02}" for i in range(50)]
        state = State({"project_priority": [ids[0], *ids]}, None)
        state.data["history"] = [{"at": 1}]
        self.assertEqual(json.loads(state.export(1))["sources"]["priority"], ids[:30])
        preferences({"pins": ids[:30]})
        with self.assertRaises(ValueError):
            preferences({"pins": ids[:31]})
        apps = {f"https://node{i}.invalid/": dict(show=False, name="", icon="", order=i)
                for i in range(128)}
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp))
            saved = store.save(dict(version="", prefs=dict(apps=apps)))
            if os.name != "posix":
                reader = patch("dashboard.ridge.private", side_effect=lambda path, limit: path.read_text(encoding="utf-8"))
                reader.start()
                self.addCleanup(reader.stop)
            self.assertEqual(Store(Path(tmp)).read(), saved)
            with self.assertRaises(ValueError):
                preferences(dict(apps={**apps, "https://extra.invalid/": next(iter(apps.values()))}))
            large = {url: dict(row, name="界"*64) for url, row in apps.items()}
            with self.assertRaises(ValueError):
                store.save(dict(version=saved["version"], prefs=dict(apps=large)))
            self.assertEqual(store.read(), saved)

    def test_projected_rows_and_exact_edits(self):
        prefix = "\ufeff---  \r\ninternal: CANARY\r\n--- \r\n## Checklist\r\n"
        tail = "\r\n## Other\r\n- [ ] Keep"
        first = "- [ ] \r\n- [ ] Same\r\n- [X] Done\r\n- [ ]    \r\n"
        text = prefix + first + "- [ ] Same" + tail
        index = "[home](40-49 Example/Home.md)\n[sub](40-49 Example/"+NAME+".md)"

        def read(root, rel, limit):
            if rel == "INDEX.md":
                return index
            return text if rel.endswith(NAME+".md") else "---\nvisibility: normal\n---\n"

        doc = knowledge(Path.cwd(), ["40-49"], {"42.12": "Checklist"}, read)["docs"][NAME]
        self.assertNotIn("CANARY", doc)
        self.assertEqual(project_tasks(doc), "- [ ] Same\n- [X] Done\n- [ ] Same")
        for op, expected in (("edit", "- [ ] Revised"), ("toggle", "- [x] Same"),
                             ("add", "- [ ] Same\r\n- [ ] Revised"), ("remove", None)):
            with self.subTest(op=op):
                req = dict(op=op, index=2, title="Revised")
                self.assertEqual(change(text, "Checklist", req),
                                 prefix + first + (expected + tail if expected else tail[2:]))
                nested = text.replace(first, "  - [ ] Child\r\n" + first)
                with self.assertRaises(ValueError):
                    change(nested, "Checklist", dict(req, index=0))
        single = "## Checklist\n- [ ] Last"
        self.assertEqual(change(single, "Checklist", dict(op="edit", index=0, title="New")),
                         "## Checklist\n- [ ] New")

    def test_approved_section_is_shared(self):
        def read(root, rel, limit):
            if rel == "INDEX.md":
                return "[home](40-49 Example/Home.md)\n[sub](40-49 Example/"+NAME+".md)"
            return text if rel.endswith(NAME+".md") else "---\nvisibility: normal\n---\n"

        first = "## Checklist\n- [ ] First\n"
        for separator in ("  ## Next", "##\tNext", "#", "## Next", "<!--", "~~~", "==="):
            text = first+separator+"\n- [ ] CANARY\n"
            docs = knowledge(Path.cwd(), ["40-49"], {"42.12": "Checklist"}, read)["docs"]
            self.assertNotIn("CANARY", str(docs))
            with self.assertRaises(ValueError):
                change(text, "Checklist", dict(op="remove", index=1))
            if separator.startswith((" ", "#")):
                self.assertEqual(project_tasks(docs[NAME]), "- [ ] First")
                self.assertEqual(change(text, "Checklist", dict(op="toggle", index=0)),
                                 text.replace("[ ] First", "[x] First"))
        for prefix in ("--- # metadata\nvisibility: private\n---\n", "\n---\nvisibility: private\n---\n",
                       "<pre>\n", "Sentence\u2028", "<div>\n", "text\x85"):
            text = prefix+first
            catalog = {}
            view = knowledge(Path.cwd(), ["40-49"], {"42.12": "Checklist"}, read, catalog)
            self.assertNotIn(NAME, view["docs"])
            if "private" in prefix:
                self.assertEqual((view["items"], catalog), ([], {}))
                with self.assertRaises(ValueError):
                    split_note(text)
            with self.assertRaises(ValueError):
                change(text, "Checklist", dict(op="toggle", index=0))
        for scalar in ("|", ">-", "|2", "normal"):
            text = "---\nsummary: "+scalar+"\n  ---\nvisibility: private\n---\n"+first
            catalog = {}
            view = knowledge(Path.cwd(), ["40-49"], {"42.12": "Checklist"}, read, catalog)
            self.assertEqual((view["items"], view["docs"], catalog), ([], {}, {}))
            with self.assertRaises(ValueError):
                change(text, "Checklist", dict(op="remove", index=0))

    def test_retired_catalog_during_lookup(self):
        rev = "a"*40
        lib = Library(dict(read_notes=True, task_writer=True, task_document=NAME,
                           task_path=PATH, sections={"42.12": "Checklist"}), None)
        def lookup(_, cmd, *args, **kwargs):
            if "-s" in args:
                lib.publish(None)
                return b"100"
            return NOTE.encode() if cmd == "cat-file" else b"b"*40
        with patch("dashboard.ridge.run", side_effect=lookup), patch("dashboard.ridge.commit_task") as writer:
            for edit in (False, True):
                lib.publish(dict(revision=rev, _catalog={NAME: PATH}))
                with self.assertRaises(Conflict):
                    lib.access(dict(name=NAME, revision=rev, op="remove", index=0), edit)
            writer.assert_not_called()

    def test_header_boundary(self):
        for opener in ("---", "---  ", "\ufeff---\t", "  ---"):
            for nl in ("\n", "\r\n"):
                note = nl.join([opener, "internal: CANARY", "---", "Body", "---", "End"])
                self.assertEqual(split_note(note), ({"internal": "CANARY"}, nl.join(["Body", "---", "End"])))
                with self.assertRaises(ValueError):
                    split_note(opener + nl + "internal: CANARY")

    def test_saved_envelope(self):
        state = dict(version="a"*24, prefs={"light": "Auto"})
        with tempfile.TemporaryDirectory() as root:
            store = Store(Path(root))
            with patch("dashboard.ridge.private", return_value=json.dumps(dict(state, extra="CANARY"))):
                self.assertEqual(store.read(), state)
            for bad in [None, {}, dict(state, version="CANARY"), dict(state, prefs={"extra": 1})]:
                with patch("dashboard.ridge.private", return_value=json.dumps(bad)):
                    with self.assertRaises(ValueError):
                        store.read()

    def test_parallel_saves(self):
        from concurrent.futures import ThreadPoolExecutor
        gate = threading.Barrier(2)
        with tempfile.TemporaryDirectory() as tmp, patch(
                "dashboard.ridge.private", side_effect=lambda p, n: p.read_text(encoding="utf-8")):
            def save(light):
                store = Store(Path(tmp))
                gate.wait(timeout=5)
                try:
                    return store.save(dict(version="", prefs=dict(light=light)))
                except Conflict:
                    return None
            with ThreadPoolExecutor(2) as pool:
                results = list(pool.map(save, ["Night", "Dawn"]))
            self.assertEqual([x for x in results if x], [Store(Path(tmp)).read()])

    def test_save_interruptions(self):
        factory = tempfile.NamedTemporaryFile
        for failure in ("write", "short", "close", "replace"):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as root:
                store = Store(Path(root))
                old = store.save(dict(version="", prefs={}))
                original = store.path.read_bytes()

                def temporary(**kw):
                    f = factory(**kw)
                    if failure == "write":
                        f.write = unittest.mock.Mock(side_effect=OSError())
                    elif failure == "short":
                        f.write = unittest.mock.Mock(return_value=1)
                    elif failure == "close":
                        wrapper = unittest.mock.MagicMock()
                        wrapper.name = f.name
                        wrapper.__enter__.return_value = f

                        def fail_close(*args):
                            f.close()
                            raise OSError()
                        wrapper.__exit__.side_effect = fail_close
                        return wrapper
                    return f

                with patch("dashboard.ridge.private", return_value=original.decode()), \
                        patch("dashboard.ridge.tempfile.NamedTemporaryFile", temporary), \
                        patch("dashboard.ridge.os.replace", side_effect=OSError()) as replace:
                    with self.assertRaises(OSError):
                        store.save(dict(old, prefs={"light": "Day"}))
                    self.assertEqual(replace.call_count, int(failure == "replace"))
                self.assertEqual(store.path.read_bytes(), original)
                self.assertCountEqual(Path(root).iterdir(), [store.path, store.path.with_suffix(".lock")])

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
        fields = dict(id="sample", name="/app", pid=42, state="running", restarts=0)
        for reason in ("configured", "absent", "disabled"):
            session.run.return_value = "\t".join([json.dumps(fields.get(k)) for k in FIELDS]+[
                json.dumps({"check": reason}), "", "", "", "", "END"])
            result = inspect(session, "app")
            self.assertEqual(result["healthcheck"], reason)
            self.assertNotIn("health", result)
