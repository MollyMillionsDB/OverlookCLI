"""Opt-in projection of simple Nginx server declarations. No includes or probes."""
import json
import re
import shlex
import sys
from pathlib import Path
from .core import read, reason

NAME = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
HOST = re.compile(NAME+r"(?:\."+NAME+r")+")
BACKEND = re.compile(r"https?://([A-Za-z0-9_.-]+)(?::([0-9]{1,5}))?/?$")


def blocks(text, groups=None):
    lexer = shlex.shlex(text, posix=True, punctuation_chars="{};")
    lexer.whitespace_split = True
    stack, words, output = [], [], []
    for token in lexer:
        if not token or not set(token) <= set("{};"):
            words.append(token)
            continue
        for char in token:
            if char == "{":
                if not words or len(stack) >= 16:
                    raise ValueError()
                stack.append((words, []))
            elif char == ";":
                if stack and words:
                    stack[-1][1].append((words, None))
            else:
                if not stack or words:
                    raise ValueError()
                head, body = stack.pop()
                if stack:
                    stack[-1][1].append((head, body))
                elif groups is not None and len(head) == 2 and head[0] == "upstream":
                    groups.add(head[1].lower())
                elif head == ["server"]:
                    output.append(body)
            words = []
    if words or stack:
        raise ValueError()
    return output


def parse(text, groups=None):
    rows = []
    groups = set() if groups is None else groups
    for body in blocks(text, groups):
        names, listeners, roots = set(), set(), []
        for args, children in body:
            if args[0] == "server_name":
                names.update(s.lower() for s in args[1:] if HOST.fullmatch(s.lower()))
            if args[0] == "listen" and len(args) > 1:
                port = args[1].split(":")[-1]
                if port.isdecimal() and 0 < int(port) <= 65535:
                    listeners.add(("https" if "ssl" in args else "http", int(port)))
            if args in (["location", "/"], ["location", "=", "/"]):
                for directive, nested in children or []:
                    if directive[0] == "proxy_pass" and len(directive) == 2:
                        roots.append(BACKEND.fullmatch(directive[1]))
        if len(roots) != 1 or not roots[0]:
            continue
        for name in sorted(names):
            for scheme, port in sorted(listeners):
                suffix = "" if (scheme, port) in (("https", 443), ("http", 80)) else ":"+str(port)
                rows.append(dict(host=name, url=scheme+"://"+name+suffix,
                                 upstream=roots[0][1], evidence="configured"))
                if len(rows) > 256:
                    raise ValueError()
    mark_groups(rows, groups)
    return rows


def mark_groups(rows, groups):
    for row in rows:
        if row["upstream"].lower() in groups:
            row["named_group"] = True


def inventory(directory):
    root = Path(directory)
    if not root.is_absolute() or root.is_symlink() or not root.is_dir():
        raise ValueError()
    rows, errors, groups = [], [], set()
    for index, file in enumerate(root.iterdir()):
        if index >= 128 or len(rows) >= 512:
            errors.append("truncated")
            break
        if file.suffix != ".conf":
            continue
        try:
            if file.is_symlink() or not file.is_file():
                raise ValueError()
            rows.extend(parse(read(file, 65536), groups))
        except Exception as exc:
            errors.append(reason(exc))
    mark_groups(rows, groups)
    return dict(routes=rows[:512], status="partial" if errors or len(rows)>512 else "ok",
                limitations=["literal_root_proxy_only", "activation_unverified", "includes_not_expanded"],
                issues=sorted(set(errors)))


if __name__ == "__main__":
    try:
        report = inventory(sys.argv[1])
        print(json.dumps(report))
        sys.exit(int(report["status"] != "ok"))
    except (OSError, ValueError, IndexError):
        sys.exit("Cannot read the specified Nginx directory.")
