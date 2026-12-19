import unittest
from unittest.mock import patch
from overlook import discover
from overlook.collectors.relationships import analyze, mount_unit
from overlook.core import Failure


def container(name, binds, pid=1):
    return dict(name=name, id=name, pid=pid, state="running" if pid else "exited",
                binds=binds, destinations=[b["target"] for b in binds])


def bind(source, target, readonly=False, propagation="rprivate"):
    return dict(source=source, target=target, readonly=readonly, propagation=propagation)


HOST = [dict(target="/store", device="0:2", type="nfs4", root="/", source="host:/store", readonly=False),
        dict(target="/mnt/view", device="0:3", type="fuse.reader", root="/", source="reader", readonly=True)]
VIEW = dict(HOST[1], target="/views/view")
ROWS = [container("reader", [bind("/store/media", "/source", True), bind("/mnt", "/views", False, "rshared")]),
        container("writer", [bind("/store/downloads", "/data")], 0),
        container("consumer", [bind("/mnt/view", "/media", True)]),
        container("sibling", [bind("/store-old", "/data")])]
UNITS = [dict(Id="worker.service", LoadState="loaded", Requires="store.mount", After="network.target store.mount"),
         dict(Id="other.service", LoadState="loaded", After="store\\x2dold.mount")]


class Relationships(unittest.TestCase):
    def test_components_and_evidence(self):
        edges, limited = analyze({"/store"}, ROWS, HOST, {"reader": [VIEW]}, UNITS)
        self.assertFalse(limited)
        self.assertEqual({(e["subject"], e["relation"]) for e in edges},
                         {("reader", "declared_bind"), ("writer", "declared_bind"),
                          ("consumer", "inferred_via_shared_view"), ("worker.service", "required_mount"),
                          ("worker.service", "ordering_mount")})
        writer = next(e for e in edges if e["subject"] == "writer")
        self.assertEqual(writer["state"], "exited")
        inferred = next(e for e in edges if e["relation"].startswith("inferred"))
        self.assertEqual((inferred["via"], inferred["view"]), ("reader", "/mnt/view"))
        self.assertEqual(mount_unit("/store-old/a"), "store\\x2dold-a.mount")

    def test_ambiguous_view_no_inference(self):
        edges, _ = analyze({"/store"}, ROWS, HOST + [dict(HOST[1], target="/mnt/other")],
                           {"reader": [VIEW]}, UNITS)
        self.assertFalse(any(e["relation"].startswith("inferred") for e in edges))

    def test_scope_and_partial_inventory(self):
        with patch("overlook.collectors.relationships.containers.inventory", return_value=(ROWS[:1], [])), \
             patch("overlook.collectors.relationships.mounts.host_table", return_value=HOST), \
             patch("overlook.collectors.relationships.native.unit_details", return_value=(UNITS[:1], [])), \
             patch("overlook.collectors.relationships.containers.namespaces", side_effect=PermissionError):
            result = discover(["relationships"], targets=["/store"], containers=["reader"], units=["worker.service"])
        data = result["results"]["relationships"]
        self.assertEqual(data["status"], "partial")
        self.assertEqual(data["data"][0]["containers"], "named")
        self.assertFalse(data["data"][0]["namespaces_complete"])
        self.assertTrue(any(r.get("subject") == "reader" for r in data["data"]))
        self.assertFalse(any(r.get("subject") == "writer" for r in data["data"]))

    def test_broad_and_denial(self):
        with patch("overlook.collectors.relationships.containers.inventory", return_value=(ROWS, [])), \
             patch("overlook.collectors.relationships.mounts.host_table", return_value=HOST), \
             patch("overlook.collectors.relationships.native.unit_details", side_effect=Failure("denied")), \
             patch("overlook.collectors.relationships.containers.namespaces", return_value=[]):
            result = discover(["relationships"], targets=["/store"])["results"]["relationships"]
        self.assertEqual(result["status"], "partial")
        self.assertEqual(result["data"][0]["containers"], "all_listed")
        self.assertFalse(result["data"][0]["systemd_complete"])
        self.assertTrue(any(r.get("subject") == "writer" for r in result["data"]))

    def test_missing_and_invalid_query(self):
        for paths in ([], ["/store/../other"], ["/store//media"]):
            with self.assertRaises(ValueError):
                discover(["relationships"], targets=paths)
