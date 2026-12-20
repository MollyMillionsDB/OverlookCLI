import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from dashboard.knowledge import knowledge
from dashboard.providers import rpc, headlines, request
from dashboard.review import prompt_tracker, supplement, bounded, merge, services, read_report
from io import BytesIO


class ReviewTests(unittest.TestCase):
    @unittest.skipUnless(hasattr(__import__("signal"), "SIGALRM"), "Linux deadline")
    def test_safe_diagnostics(self):
        for exc, label in [(TimeoutError, "deadline exceeded"),
                           (FileNotFoundError, "vault or index missing"),
                           (PermissionError, "read permission denied")]:
            def fail():
                raise exc("CANARY")
            errors = {}
            self.assertIsNone(bounded(fail, 1, errors, "kb"))
            self.assertEqual(errors, {"kb": label})

    @unittest.skipUnless(hasattr(__import__("signal"), "SIGALRM"), "Linux deadline")
    def test_selected_task_section(self):
        with patch("dashboard.review.knowledge", return_value={"docs": {
                "List": "## Work\n- [ ] New\n- [x] Done\nCANARY"}}):
            sources = supplement(dict(vault="/example", areas=[], task_document="List"))
            self.assertEqual(sources["tasks"], "- [ ] New\n- [x] Done")

    def test_scopes_and_ancestor(self):
        scoped = dict(schema_version=1, observed_at="2026-01-01T10:00:00Z",
                      results={"mounts": dict(status="ok", data=[dict(target="/demo", present=False)])})
        broad = dict(scoped, results={"relationships": dict(status="partial", data=[
            dict(relation="required_path", query="/demo", path="/"),
            dict(relation="required_path", query="/demo", path="/demo")])})
        out = merge(scoped, broad)
        self.assertIs(out["mounts"][0]["present"], False)
        self.assertEqual(out["coverage"]["relationships"]["status"], "partial")
        self.assertEqual([x["relation"] for x in out["relationships"]], ["ancestor_reference", "required_path"])
        with self.assertRaises(ValueError):
            merge(scoped, dict(broad, observed_at="2026-01-02T10:00:00Z"))

    def test_interactive_tracker(self):
        config = dict(prompt_tracker=True)
        with patch("dashboard.review.getpass.getpass", return_value=""):
            prompt_tracker(config)
            self.assertNotIn("tracker", config)
        with patch("dashboard.review.getpass.getpass", return_value="https://example.invalid/feed?CANARY"):
            prompt_tracker(config)
        self.assertIn("tracker", config)
        with patch("dashboard.review.getpass.getpass") as ask:
            prompt_tracker(config)
            ask.assert_not_called()

    def test_input_limits(self):
        for raw in [b"", b"not-json", b" "*8388609]:
            with self.assertRaises(ValueError):
                read_report(BytesIO(raw))

    def test_rpc(self):
        data = dict(name="Public data", percentDone=1, rateDownload=0, rateUpload=1,
                    uploadRatio=2, status=6, secret="CANARY")
        reply = json.dumps(dict(result="success", arguments=dict(torrents=[data]))).encode()
        with patch("dashboard.providers.request", side_effect=["SESSION", reply]) as stub:
            result = rpc("https://example.invalid", "CANARY")
            self.assertNotIn("CANARY", json.dumps(result))
            self.assertEqual(stub.call_count, 2)
            self.assertEqual(json.loads(stub.call_args.args[1])["method"], "torrent-get")
            self.assertEqual(stub.call_args.args[2]["X-Transmission-Session-Id"], "SESSION")

    def test_xml_and_routes(self):
        sample = b"<rss><channel><item><title>A</title><link>CANARY</link><comments>https://news.ycombinator.com/item?id=9</comments></item></channel></rss>"
        with patch("dashboard.providers.request", return_value=sample):
            self.assertEqual(headlines("", True), [dict(title="A", url=None)])
            self.assertTrue(headlines("")[0]["url"].endswith("=9"))
        with patch("dashboard.providers.request", return_value=b"<!DOCTYPE rss><rss/>"):
            with self.assertRaises(ValueError):
                headlines("")
        for url in ["file:///etc", "https://user:pass@example.invalid", "http://example.invalid"]:
            with self.assertRaises(ValueError):
                request(url)
        with self.assertRaises(ValueError):
            services([["Demo", "Apps", "https://example.invalid/?key=CANARY", "demo"]])

    def test_home_inheritance(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            links = []
            def put(name, content):
                target = root/name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(content, encoding="utf-8")
                links.append("[entry]("+name.replace(" ", "%20")+")")
            normal = "---\nvisibility: normal\n---\n"
            put("60-69 Example/home.md", normal)
            put("60-69 Example/61 Items/home.md", normal)
            put("60-69 Example/61 Items/61.01 Public.md",
                "---\nstatus: in-progress\ntags:\n  - example\n---\n## Summary\nHello\n## Extra\nCANARY")
            put("60-69 Example/61 Items/61.02 CANARY.md", "---\nvisibility: private\n---")
            put("60-69 Example/62 Other/home.md", "---\nvisibility: private\n---")
            put("60-69 Example/62 Other/62.01 CANARY.md", normal)
            put("70-79 Outside/home.md", normal)
            put("70-79 Outside/71 Items/home.md", normal)
            put("70-79 Outside/71 Items/71.01 CANARY.md", normal)
            (root/"INDEX.md").write_text("\n".join(links))
            result = knowledge(root, ["60-69"], {"61.01": "Summary"})
            self.assertEqual(result["docs"], {"61.01 Public": "## Summary\nHello"})
            self.assertEqual(result["items"][0]["status"], "in-progress")
            self.assertNotIn("CANARY", json.dumps(result))
