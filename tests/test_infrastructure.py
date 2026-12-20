import json
import unittest
from unittest.mock import patch
from overlook.api import plan
from overlook.collectors import infrastructure as infra


class Fake:
    def __init__(self, outputs):
        self.outputs = outputs

    def once(self, key, fn):
        return fn()

    def run(self, *args):
        return self.outputs[args[0]]


class Infrastructure(unittest.TestCase):
    def test_local_fields(self):
        session = Fake({
            "lsblk": json.dumps({"blockdevices": [dict(type="disk", kname="vda", size=2048, ro=False, serial="CANARY")]}),
            "ss": "tcp LISTEN 0 128 [::]:8080 [::]:*\nudp UNCONN 0 0 127.0.0.1:42 0.0.0.0:*",
            "ip": json.dumps([dict(ifname="lab", operstate="UP", address="CANARY",
                                   addr_info=[dict(family="inet", local="192.0.2.9", prefixlen=24)])]),
            "docker": "batch\t0.00%\t2MiB / 256MiB"})
        self.assertEqual(infra.listeners(session, {})[0][0]["address"], "::")
        self.assertEqual(len(infra.listeners(session, {})[0]), 2)
        self.assertEqual(infra.usage(session, {})[0][0]["cpu"], "0.00%")
        self.assertNotIn("CANARY", str(infra.devices(session, {}))+str(infra.interfaces(session, {})))
        with self.assertRaises(ValueError):
            infra.listeners(Fake({"ss": "tcp broken"}), {})

    def test_unfamiliar_stack(self):
        stack = dict(name="loom", project="textile", networks=["floor", "edge"],
                     binds=[dict(source="/spool", target="/input", readonly=True)],
                     ports={"80/tcp": [dict(HostIp="127.0.0.1", HostPort="8900")], "53/udp": None})
        rows = list(infra.container_links(stack))
        self.assertEqual([r["kind"] for r in rows], ["project", "network", "network", "bind", "published"])
        self.assertEqual(rows[-1]["port"], 8900)
        self.assertEqual(list(infra.container_links(dict(name="unattached"))), [])

    def test_denial_preserves_native(self):
        with patch.object(infra.containers, "inventory", side_effect=PermissionError), \
             patch.object(infra.native, "unit_details", return_value=([dict(Id="loom.timer", Triggers="loom.service")], [])):
            rows, errors = infra.connections(Fake({}), {})
        self.assertEqual(errors[0]["reason"], "denied")
        self.assertEqual(rows[0]["kind"], "Triggers")

    def test_audit_same_count_mismatch(self):
        with patch.object(infra.containers, "inventory", return_value=([dict(id="new")], [])), \
             patch.object(infra, "loaded", side_effect=TimeoutError), \
             patch.object(infra, "read", side_effect=PermissionError):
            rows, errors = infra.audit(Fake({"docker": "old"}), {})
        self.assertEqual(rows[0]["assessment"], "different")
        self.assertEqual(rows[0]["missing"], ["old"])
        self.assertEqual(rows[1]["assessment"], "unknown")
        self.assertEqual(errors[0]["reason"], "timeout")
        with self.assertRaises(ValueError):
            plan(["audit", "docker"], containers=["selected"])
