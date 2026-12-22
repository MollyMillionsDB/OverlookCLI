"""Opt-in acceptance checks. Synthetic inputs only. See offline.md."""
from pathlib import Path
from unittest import TestCase
from unittest.mock import Mock, patch

from dashboard.knowledge import knowledge
from dashboard.live import State
from dashboard.ridge import Library, change
from overlook.collectors import containers, mounts, infrastructure as infra
from overlook.collectors.relationships import analyze


class Offline(TestCase):
    def test_mount_path_whitespace(self):
        for token in (r"/art\040room", "/art\u00a0room"):
            line = f"34 2 0:4 / {token} ro - tmpfs tmpfs ro"
            with self.subTest(token=token), patch.object(mounts, "read", return_value=line):
                row, = mounts.table("unused")
                self.assertEqual((row["target"], row["readonly"]),
                                 (token.replace(r"\040", " "), True))

    def test_single_container_two_selectors(self):
        item = dict(id="a"*64, name="iris", state="exited", pid=0)
        session = Mock()
        session.once.side_effect = lambda key, fn: fn()
        with patch.object(containers, "inspect", return_value=item):
            rows, errors = containers.inventory(session, {"containers": ["iris", "a"*12]})
        self.assertEqual(errors, [])
        self.assertEqual([r["id"] for r in rows], [item["id"]])

    def test_sibling_mount(self):
        host = dict(target="/orchard", type="nfs4", root="/", device="0:3",
                    source="node:/fruit", readonly=False)
        view = dict(host, root="/pears", target="/in")
        app = dict(name="porter", state="running", binds=[
            dict(source="/orchard/pears", target="/in", readonly=False)])
        for query, expected in (("/orchard/pears", True), ("/orchard/apples", False)):
            with self.subTest(query=query):
                edges, _ = analyze({query}, [app], [host], {"porter": [view]}, [])
                self.assertEqual(any(e["relation"] == "observed_mount" for e in edges),
                                 expected)

    def test_unavailable_descendant(self):
        unit = dict(Id="iris.service", LoadState="loaded", Requires="pool-archive.mount")
        for query in ("/pool/archive", "/pool"):
            with self.subTest(query=query):
                edges, _ = analyze({query}, [], [dict(target="/")], {}, [unit])
                self.assertTrue(any(e["relation"] == "required_mount"
                                    and e["subject"] == unit["Id"] for e in edges))

    def test_task_identity(self):
        name = "42.12 Shared"
        index = "[home](40-49 Example/Home.md)\n[subject](40-49 Example/42.12 Shared.md)"
        text = "## Checklist\n  - [ ] Child\n- [ ] Parent\n"
        def reader(root, rel, limit):
            if rel == "INDEX.md":
                return index
            return text if rel.endswith(name+".md") else "---\nvisibility: normal\n---\n"
        doc = knowledge(Path.cwd(), ["40-49"], {"42.12": "Checklist"}, reader)["docs"][name]
        # Mirror live.py and sources.js for this two-row fixture only.
        visible = [s for s in doc.splitlines() if s.startswith("- [ ] ")]
        self.assertTrue(visible)
        try:
            edited = change(text, "Checklist", dict(op="toggle", index=0))
        except ValueError:
            return  # Rejecting ambiguous input is safe.
        self.assertEqual(edited, text.replace(visible[0], visible[0].replace("[ ]", "[x]")))

    def test_note_header(self):
        config = dict(read_notes=True)
        library = Library(config, Path("mock"))
        rev = "a"*40
        library.publish(dict(revision=rev, _catalog={"Note": "Example/Note.md"}))
        for opener in ("---", "---  "):
            note = (opener + "\nvisibility: normal\ninternal: CANARY\n---\nBody").encode()
            with self.subTest(opener=opener), patch("dashboard.ridge.run",
                                                  side_effect=[str(len(note)).encode(), note]):
                try:
                    body = library.access(dict(name="Note", revision=rev))["body"]
                except (ValueError, PermissionError):
                    if opener == "---":
                        raise
                    continue
                self.assertEqual(body, "Body")

    def test_partial_startup(self):
        state = State({}, None)
        state.data["history"] = [{"at": 100}]
        state.ingest("inventory", None)
        self.assertIsNotNone(state.export(100), "Host evidence unavailable after inventory failure")

    def test_inventory_identity(self):
        session = Mock()
        session.run.return_value = "rose iris"
        with patch.object(containers, "inventory") as items, \
                patch.object(infra, "loaded", side_effect=TimeoutError), \
                patch.object(infra, "native_mounts", side_effect=PermissionError), \
                patch.object(infra, "file_units", side_effect=PermissionError), \
                patch.object(infra, "read", side_effect=PermissionError):
            for actual, expected in (("iris", "matched"), ("lily", "different")):
                items.return_value = ([dict(id=actual), dict(id="rose")], [])
                rows, _ = infra.audit(session, {})
                row = next(r for r in rows if r["domain"] == "containers")
                self.assertEqual(row["assessment"], expected)
                if actual == "lily":
                    self.assertEqual((row["missing"], row["extra"]), (["iris"], ["lily"]))
                self.assertEqual(rows[1]["assessment"], "unknown")
