from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

if sys.platform == "linux":
    from tools import deploy


@unittest.skipUnless(sys.platform == "linux", "Linux deployment")
class Deployment(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.prefix = self.root / "usr-local"
        self.command = self.prefix / "bin/overlook"

    def run_action(self, action="install"):
        deploy.deploy(action, self.prefix)

    def test_update_and_rollback(self):
        private = self.root / "profiles.d/example.json"
        private.parent.mkdir()
        private.write_text('{"version":1,"collectors":{"host":{}}}')
        self.run_action()
        first = self.command.readlink()
        self.run_action()
        second = self.command.readlink()
        self.assertNotEqual(first, second)
        self.run_action("rollback")
        self.assertEqual(self.command.readlink(), first)
        self.run_action("rollback")
        self.assertEqual(self.command.readlink(), second)
        (self.root / "overlook.py").write_text("raise RuntimeError")
        subprocess.run([self.command, "--profile-dir", private.parent, "-p", "example"],
                       check=True, cwd=self.root, env={"PYTHONPATH": str(self.root)})
        self.run_action("uninstall")
        self.assertFalse(self.command.is_symlink())
        self.assertTrue(private.exists())
        self.assertTrue(first.exists())

    def test_collision(self):
        self.command.parent.mkdir(parents=True)
        self.command.write_text("existing")
        for action in ("install", "uninstall"):
            with self.assertRaises(RuntimeError):
                self.run_action(action)
        self.assertEqual(self.command.read_text(), "existing")

    def test_bad_source(self):
        self.run_action()
        first = self.command.readlink()
        with self.assertRaises(FileNotFoundError):
            deploy.deploy("install", self.prefix, self.root)
        self.assertEqual(self.command.readlink(), first)
        with self.assertRaises(RuntimeError):
            self.run_action("rollback")

    def test_activation_failure(self):
        self.run_action()
        first = self.command.readlink()
        with patch.object(deploy, "verify", side_effect=[None, RuntimeError()]):
            with self.assertRaises(RuntimeError):
                self.run_action()
        self.assertEqual(self.command.readlink(), first)

    def test_untrusted_directory(self):
        self.prefix.symlink_to(self.root)
        with self.assertRaises(RuntimeError):
            self.run_action()
