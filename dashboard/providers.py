"""Explicit dashboard sources only. No CLI networking, redirects or raw response output."""
import base64
import http.client
import json
import re
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit


def request(url, body=None, headers=None):
    target = urlsplit(url)
    if (target.scheme != "https" and not (target.scheme == "http" and target.hostname in ("127.0.0.1", "::1"))):
        raise ValueError()
    if not target.hostname or target.username is not None or target.fragment:
        raise ValueError()
    kind = http.client.HTTPSConnection if target.scheme == "https" else http.client.HTTPConnection
    conn = kind(target.hostname, target.port, timeout=5)
    try:
        path = (target.path or "/") + ("?"+target.query if target.query else "")
        conn.request("POST" if body else "GET", path, body=body, headers=headers or {})
        response = conn.getresponse()
        if response.status == 409 and body:
            token = response.getheader("X-Transmission-Session-Id")
            if not token or not re.fullmatch(r"[a-zA-Z0-9_-]{1,256}", token):
                raise ValueError()
            return token
        if response.status != 200:
            raise ValueError()
        raw = response.read(1048577)
        if len(raw) > 1048576:
            raise ValueError()
        return raw
    finally:
        conn.close()


def rpc(url, auth=None):
    fields = ["name", "percentDone", "rateDownload", "rateUpload", "uploadRatio", "status"]
    body = json.dumps(dict(method="torrent-get", arguments=dict(fields=fields+["error"])))
    headers = {"Content-Type": "application/json"}
    if auth:
        headers["Authorization"] = "Basic "+base64.b64encode(auth.encode()).decode()
    raw = request(url, body, headers)
    if isinstance(raw, str):
        headers["X-Transmission-Session-Id"] = raw
        raw = request(url, body, headers)
    if not isinstance(raw, bytes):
        raise ValueError()
    result = json.loads(raw)
    if result["result"] != "success":
        raise ValueError()
    rows = result["arguments"]["torrents"]
    if not isinstance(rows, list) or len(rows) > 4096:
        raise ValueError()
    clean = []
    for row in rows:
        if not isinstance(row["name"], str) or any(type(row[k]) not in (int, float) for k in fields[1:]):
            raise ValueError()
        clean.append({k: row[k] for k in fields})
        if type(row.get("error")) is int:
            clean[-1]["error"] = row["error"]
    return dict(result="success", arguments=dict(torrents=clean))


def headlines(url, private=False):
    xml = request(url).decode("utf-8-sig")
    if re.search(r"<!DOCTYPE|<!ENTITY|\x00", xml, re.I):
        raise ValueError()
    channel = ET.fromstring(xml).find("channel")
    if channel is None:
        raise ValueError()
    rows = []
    for item in channel.findall("item")[:100 if private else 30]:
        title = (item.findtext("title") or "").strip()[:180]
        link = item.findtext("comments") or ""
        if title and not re.search(r"https?://|passkey|magnet:", title, re.I):
            allowed = not private and re.fullmatch(r"https://news\.ycombinator\.com/item\?id=\d+", link)
            row = dict(title=title, url=link if allowed else None)
            category = (item.findtext("category") or "").strip()
            if private and re.fullmatch(r"[\w &./+-]{1,48}", category) and not re.search(r"\w{16,}|passkey", category, re.I):
                row["category"] = category
            if not private:
                from email.utils import parsedate_to_datetime
                from urllib.parse import urlsplit
                article = item.findtext("link") or ""
                for key, unit in (("score", "points?"), ("comments", "comments?")):
                    match = re.search(r"\b(\d{1,8})\s+" + unit + r"\b", item.findtext("description") or "", re.I)
                    if match:
                        row[key] = int(match[1])
                try:
                    parsed = urlsplit(article)
                    if (parsed.scheme in ("https", "http") and parsed.hostname and not parsed.username
                            and "\\" not in article and not re.search(r"\s", article)):
                        row.update(article=article, domain=parsed.hostname)
                    row["published"] = int(parsedate_to_datetime(item.findtext("pubDate") or "").timestamp())
                except (TypeError, ValueError, OverflowError):
                    pass
            rows.append(row)
    return rows
