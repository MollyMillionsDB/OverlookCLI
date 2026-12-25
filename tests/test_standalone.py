import json
import os
from pathlib import Path
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

from dashboard.live import State
from dashboard.lists import Lists
from dashboard.ridge import Conflict, RidgeStore, Store


class Standalone(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        if os.name == "nt":
            # The real permission check and server target Linux.
            for module in ("lists", "ridge"):
                mock = patch("dashboard."+module+".private", lambda p, limit: p.read_text(encoding="utf-8"))
                mock.start()
                self.addCleanup(mock.stop)

    def test_isolation(self):
        for config in ({}, dict(repository="PRIVATE", task_document="PRIVATE", task_writer=True,
                                read_notes=True, task_path="PRIVATE", project_priority=["11.12"])):
            with patch("dashboard.live.Library", side_effect=AssertionError), patch(
                    "dashboard.live.read_one", side_effect=AssertionError):
                state = State(dict(config, assembly=True), None)
                state.inventory_attempted = True
                self.assertFalse(state.refresh())
                self.assertEqual(state.config, {"assembly": True})
                sample = json.loads(state.export(100))
                self.assertNotIn("PRIVATE", str(sample))
                self.assertEqual(set(sample["sources"]), {"services"})

    def test_upgrade(self):
        old = Store(self.root)
        old.save(dict(version="", prefs=dict(pins=["10.11"], hidden=["projects"])))
        core = RidgeStore(self.root)
        request = core.read()
        self.assertEqual(request["prefs"], {"hidden": []})
        request["prefs"]["light"] = "Dawn"
        self.assertNotIn("pins", core.save(request)["prefs"])
        self.assertEqual(old.read()["prefs"], dict(pins=["10.11"], hidden=["projects"], light="Dawn"))

    def test_task_identity_restart_and_failure(self):
        db = Lists(self.root)
        group = db.read()["lists"][0]["id"]
        def change(op, **kw):
            return db.change(dict(version=db.read()["version"], list=group, op=op, **kw))
        first = change("add", title="Same")["lists"][0]["items"][0]
        other = change("add", title="Same")["lists"][0]["items"][1]["id"]
        change("edit", id=other, title="Changed")
        for op, done, archived in (("complete", True, False), ("archive", True, True),
                                    ("restore", True, False), ("reopen", False, False)):
            change(op, id=other)
            self.assertEqual(Lists(self.root).read()["lists"][0]["items"],
                             [first, dict(title="Changed", id=other, done=done, archived=archived)])
        change("delete", id=other)
        self.assertEqual(db.read()["lists"][0]["items"], [first])
        before = db.path.read_bytes()
        with patch("dashboard.ridge.os.replace", side_effect=OSError), self.assertRaises(OSError):
            change("add", title="interrupted")
        with self.assertRaises(ValueError):
            change("add", title="X"*181)
        self.assertEqual(db.path.read_bytes(), before)
        self.assertEqual({p.name for p in self.root.iterdir()}, {"lists.json", "lists.lock"})
        db.path.write_bytes(b"{")
        with self.assertRaises(ValueError):
            db.change(dict(version="", op="create", title="Another"))
        self.assertEqual(db.path.read_bytes(), b"{")

    def test_invalid_list_records(self):
        from dashboard.lists import validate
        key = "a"*24
        for record in [None, dict(id=1, name="Test", items=[]),
                       dict(id=key, name="Test", items=[None])]:
            with self.subTest(record=record), self.assertRaises(ValueError):
                validate(dict(version=key, lists=[record]))

    def test_layout_round_trip(self):
        db = RidgeStore(self.root)
        card = dict(id="tasks", kind="tasks", col=1, list="", limit=3)
        second = dict(card, id="other", list="a"*24)
        saved = db.save(dict(version="", prefs=dict(layout=[card, second])))
        self.assertEqual(RidgeStore(self.root).read()["prefs"]["layout"], [card, second])
        for bad in (card, dict(second, col=3), dict(second, kind="kb"),
                    dict(second, limit=True), dict(second, list="unknown")):
            with self.assertRaises(ValueError):
                db.save(dict(version=saved["version"], prefs=dict(layout=[card, bad])))
            self.assertEqual(db.read(), saved)

    def test_same_revision(self):
        for cls in (Lists, RidgeStore):
            def save(title):
                req = (dict(version="", op="create", title=title) if cls is Lists
                       else dict(version="", prefs={"light": title}))
                try:
                    cls(self.root).save(req)
                    return True
                except Conflict:
                    return False
            with ThreadPoolExecutor(2) as pool:
                self.assertEqual(sorted(pool.map(save, ["Day", "Night"])), [False, True])
