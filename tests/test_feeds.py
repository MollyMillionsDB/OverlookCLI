"""Synthetic publishers only."""
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from dashboard import feeds as f
from dashboard.ridge import Conflict, preferences

PUBLIC = dict(name="Garden", url="https://garden.example/feed", auth="public",
              username="", secret="", enabled=True, minutes=30)
PRIVATE = dict(PUBLIC, auth="basic", url="https://river.example/KEYMARK?token=CANARY",
               username="reader", secret="PASSWORD")
ATOM = b"""<feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>Fern</title><id>x</id><link href="https://fern.example/one"/></entry>
<entry><title>Fern</title><id>y</id><updated>2024-01-02T03:04:05Z</updated></entry>
<entry><title>Duplicate</title><id>y</id></entry>
<entry><title>Grass</title><link href="javascript:alert(1)"/><updated>2999-01-01T00:00:00Z</updated></entry>
<entry><title>CANARY</title></entry></feed>"""


class Feeds(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        if os.name == "nt":
            p = patch.object(f, "private", lambda path, limit: path.read_text(encoding="utf-8"))
            p.start()
            self.addCleanup(p.stop)
        self.db = f.Subscriptions(self.root)
        p = patch.object(f, "bounded", return_value=dict(status="Current", rows=[dict(title="Good")]))
        self.worker = p.start()
        self.addCleanup(p.stop)
        self.addCleanup(self.db.pool.shutdown)

    def call(self, op, key="", c=PUBLIC):
        return self.db.handle(dict(version=self.db.read()["version"], op=op, id=key, source=c))

    def test_formats(self):
        rows = f.parse(ATOM, PUBLIC)
        self.assertEqual([x["title"] for x in rows], ["Fern", "Fern", "Grass", "CANARY"])
        self.assertEqual(rows[1]["domain"], "fern.example")
        self.assertEqual(rows[2], dict(title="Grass"))
        private = json.dumps(f.parse(ATOM, PRIVATE))
        for value in ("https:", "CANARY", "KEYMARK", "article"):
            self.assertNotIn(value, private)
        self.assertEqual(f.parse(b"<rss><channel><item><title>Oak</title></item></channel></rss>", PUBLIC),
                         [dict(title="Oak")])
        self.assertEqual(f.parse(b"<feed/>", PUBLIC), [])
        for raw in (b"<html/>", b"<!DOCTYPE feed><feed/>", b"x"*(f.LIMIT+1), b"<feed", b"\0"):
            with self.assertRaises((ValueError, f.ET.ParseError)):
                f.parse(raw, PUBLIC)

    def test_echoed_credentials(self):
        for url, title in [("/abc12/rss", "abc12"), ("/?key=CANARY_KEY", "X"*231+"CANARY_KEY"),
                           ("/?SECRET", "SECRET"), ("/", "real password"), ("/", "real  password")]:
            raw = ("<feed><entry><title>"+title+"</title></entry></feed>").encode()
            self.assertEqual(f.parse(raw, dict(PRIVATE, url="https://garden.example"+url,
                                               secret="real  password")), [])

    def test_policy(self):
        for url in ("http://example.org", "https://127.0.0.1/", "https://a@b.example/",
                    "https://a.example:8080/", "https://a.local/", "https://a.example\\@foo"):
            with self.assertRaises(ValueError):
                f.endpoint(url)
        with patch.object(f.socket, "getaddrinfo", return_value=[(0,0,0,0,("10.0.0.1",443))]), \
                patch.object(f.socket, "create_connection") as connect:
            with self.assertRaises(ValueError):
                f.fetch(PRIVATE)
            connect.assert_not_called()

    def test_http(self):
        with patch.object(f.socket, "getaddrinfo", return_value=[(0,0,0,0,("8.8.8.8",443))]), \
                patch.object(f.socket, "create_connection") as connect, \
                patch.object(f.ssl, "create_default_context") as context, \
                patch.object(f.http.client, "HTTPSConnection") as https:
            conn = https.return_value
            r = conn.getresponse.return_value
            r.getheader.side_effect = lambda name, default="": {"Retry-After":"1200"}.get(name, default)
            for code, result in [(302,"Redirect blocked"),(304,"Unchanged"),(401,"Check credentials"),
                                 (429,"Rate limited"),(200,"Current")]:
                r.status = code
                r.read.return_value = ATOM
                out = f.fetch(PRIVATE, '"old"')
                self.assertEqual(out["status"], result)
                self.assertNotIn("CANARY", json.dumps(out))
                if code == 429:
                    self.assertEqual(out["wait"], 1200)
                self.assertTrue(conn.request.call_args.kwargs["headers"]["Authorization"].startswith("Basic "))
            self.assertEqual(conn.request.call_count, 5)
            self.assertEqual(connect.call_args.args[0], ("8.8.8.8",443))
            self.assertEqual(context.return_value.wrap_socket.call_args.kwargs["server_hostname"], "river.example")

    def test_lifecycle(self):
        ticket = self.call("test", c=PRIVATE)["ticket"]
        self.db.probes[ticket].result(timeout=2)
        self.assertEqual(self.db.handle(dict(op="result", ticket=ticket)), {"status":"Current","count":1})
        self.assertFalse(self.db.path.exists())
        c = dict(PRIVATE, enabled=False)
        out = self.call("save", c=c)
        key = out["sources"][0]["id"]
        self.db.tick()
        self.assertEqual(self.worker.call_count, 1)
        self.assertNotRegex(json.dumps(out), "PASSWORD|CANARY|KEYMARK|reader")
        with self.assertRaises(Conflict):
            self.db.handle(dict(version="", id=key, op="remove"))
        with self.assertRaises(ValueError):
            self.call("save", key, dict(c, url=PUBLIC["url"], secret=""))
        self.call("save", key, dict(c, name="New", url="", username="", secret="ROTATED"))
        restart = f.Subscriptions(self.root)
        self.addCleanup(restart.pool.shutdown)
        self.assertEqual(restart.read()["sources"][key], dict(c, name="New", secret="ROTATED"))
        self.call("save", key, dict(c, enabled=True, url="", username="", secret=""))
        self.db.pool.submit(lambda: None).result()
        self.call("remove", key)
        self.assertNotIn("ROTATED", self.db.path.read_text())
        self.assertEqual(self.db.handle({})["sources"], [])

    def test_isolation(self):
        class Inline:
            def submit(self, run):
                run()
        with patch.object(self.db, "pool", Inline()):
            a = self.call("save")["sources"][0]["id"]
            self.worker.return_value = dict(status="Timed out")
            stale = self.call("retry", a)["sources"][0]
            self.assertEqual(stale["rows"], [dict(title="Good")])
            self.assertGreater(stale["due"], stale["attempt"]+1800)
            self.worker.return_value = dict(status="Current", rows=[])
            b = self.call("save", c=PRIVATE)["sources"][1]
            self.assertEqual(b["rows"], [])
            self.assertEqual(self.call("retry", a)["sources"][0]["rows"], [])
            self.worker.return_value = dict(status="Rate limited", wait=7200)
            self.call("retry", a)
            n = self.worker.call_count
            self.call("retry", a)
            self.assertEqual(self.worker.call_count, n)
            self.call("save", a, dict(PUBLIC, enabled=False))
            self.assertNotIn(a, self.db.cache)

    def test_widget_boundary(self):
        w = dict(kind="subscription", id="a", list="b"*24, col=1, title="", include="", exclude="", limit=3)
        prefs = dict(layout=[w, dict(w,id="b",title="B",limit=8)])
        self.assertEqual(preferences(prefs), prefs)
        with self.assertRaises(ValueError):
            preferences(dict(layout=[dict(w,url="https://a.example/SECRET")]))
