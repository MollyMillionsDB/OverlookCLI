"""Revision-checked local lists. No external task source or path input."""
import json
import re
import secrets

from .ridge import Conflict, Store, private


def title(value, limit):
    if not isinstance(value, str) or not value.strip() or len(value) > limit or not value.isprintable():
        raise ValueError()
    return value.strip()


def validate(state):
    if (not isinstance(state, dict) or set(state) != {"version", "lists"}
            or not isinstance(state["version"], str)
            or not re.fullmatch("[0-9a-f]{24}", state["version"])
            or not isinstance(state["lists"], list) or not 1 <= len(state["lists"]) <= 32):
        raise ValueError()
    ids = set()
    count = 0

    def unique(key):
        if not isinstance(key, str) or not re.fullmatch("[0-9a-f]{24}", key) or key in ids:
            raise ValueError()
        ids.add(key)

    for group in state["lists"]:
        if not isinstance(group, dict) or set(group) != {"id", "name", "items"} or not isinstance(group["items"], list):
            raise ValueError()
        unique(group["id"])
        title(group["name"], 64)
        count += len(group["items"])
        if count > 1000:
            raise ValueError()
        for row in group["items"]:
            if (not isinstance(row, dict) or set(row) != {"id", "title", "done", "archived"}
                    or type(row["done"]) is not bool or type(row["archived"]) is not bool):
                raise ValueError()
            unique(row["id"])
            title(row["title"], 180)
    return state


class Lists(Store):
    def __init__(self, root):
        super().__init__(root)
        self.path = root / "lists.json"

    def read(self):
        try:
            return validate(json.loads(private(self.path, 524288)))
        except FileNotFoundError:
            return dict(version="", lists=[dict(id="0"*24, name="Tasks", items=[])])

    def change(self, request):
        return self.save(request)

    def _replace(self, request):
        state = self.read()
        if request["version"] != state["version"]:
            raise Conflict()
        op = request["op"]
        fields = {"version", "op"}
        if op != "create":
            fields.add("list")
        if op in ("create", "rename", "add", "edit"):
            fields.add("title")
        if op not in ("create", "rename", "add"):
            fields.add("id")
        if set(request) != fields:
            raise ValueError()
        groups = state["lists"]
        if op == "create":
            groups.append(dict(id=secrets.token_hex(12), name=title(request["title"], 64), items=[]))
        else:
            group = next((g for g in groups if g["id"] == request["list"]), None)
            if group is None:
                raise Conflict()
            rows = group["items"]
            if op == "rename":
                group["name"] = title(request["title"], 64)
            elif op == "add":
                rows.append(dict(id=secrets.token_hex(12), title=title(request["title"], 180),
                                 done=False, archived=False))
            else:
                item = next((t for t in rows if t["id"] == request["id"]), None)
                if item is None:
                    raise Conflict()
                if op == "edit":
                    item["title"] = title(request["title"], 180)
                elif op in ("complete", "reopen"):
                    item["done"] = op == "complete"
                elif op in ("archive", "restore"):
                    item["archived"] = op == "archive"
                elif op == "delete":
                    rows.remove(item)
                else:
                    raise ValueError()
        state["version"] = secrets.token_hex(12)
        self.write(validate(state), 524288)
        return state
